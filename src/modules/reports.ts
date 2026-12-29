import { sql, tx } from '@/lib/db'
import { invalid, notFound } from '@/lib/errors'
import { percent, score } from '@/lib/format'
import { audit } from './audit'
import type { Cohort } from './enrollment'
import type { Kind } from './exams/catalog'

/** حدود المتابعة المكتوبة في المتطلبات */
export const PASS_PERCENT = 70
export const LATE_HOURS = 48

export type ScoreRow = { attempt_id: number; exam_id: number; kind: Kind; title: string; number: number; score: number; max: number; finished_at: Date; subject: string | null; subject_id: number | null }
export const studentScores = (studentId: number, cohortId: number, teacherId?: number) => sql<ScoreRow[]>`
  SELECT a.id AS attempt_id, e.id AS exam_id, e.kind, e.title, a.number, a.score_tenths AS score, a.max_tenths AS max, a.finished_at, s.name AS subject, s.id AS subject_id
  FROM attempts a JOIN exams e ON e.id = a.exam_id LEFT JOIN lessons l ON l.id = e.lesson_id LEFT JOIN chapters c ON c.id = coalesce(e.chapter_id, l.chapter_id) LEFT JOIN subjects s ON s.id = coalesce(e.subject_id, c.subject_id)
  WHERE a.student_id = ${studentId} AND e.cohort_id = ${cohortId} AND a.finished_at IS NOT NULL
    ${teacherId ? sql`AND s.id IN (SELECT subject_id FROM primary_teachers p JOIN enrollments en ON en.id = p.enrollment_id WHERE en.student_id = ${studentId} AND en.cohort_id = ${cohortId} AND p.teacher_id = ${teacherId} AND p.ends_at IS NULL)` : sql``}
  ORDER BY a.finished_at DESC, a.id DESC`

/** نقط الضعف: أقل من 60% صح في المحاولات الأولى، بعد 3 إجابات على الأقل */
export const weakTopics = (studentId: number, cohortId: number) => sql<{ subject: string; subject_id: number; lesson_id: number; lesson: string; topic: string; correct: number; total: number }[]>`
  SELECT s.name AS subject, s.id AS subject_id, l.id AS lesson_id, l.title AS lesson, t.name AS topic, count(*) FILTER (WHERE i.is_correct)::int AS correct, count(*)::int AS total
  FROM attempt_items i JOIN attempts a ON a.id = i.attempt_id JOIN exams e ON e.id = a.exam_id JOIN questions q ON q.id = i.question_id JOIN topics t ON t.id = q.topic_id
  JOIN lessons l ON l.id = q.lesson_id JOIN chapters c ON c.id = l.chapter_id JOIN subjects s ON s.id = c.subject_id
  WHERE a.student_id = ${studentId} AND e.cohort_id = ${cohortId} AND a.number = 1 AND a.finished_at IS NOT NULL
  GROUP BY s.id, l.id, t.id HAVING count(*) >= 3 AND count(*) FILTER (WHERE i.is_correct) < 0.6 * count(*)
  ORDER BY s.sort, count(*) FILTER (WHERE i.is_correct)::float / count(*), t.name`

export const subjectAccuracy = (studentId: number, cohortId: number) => sql<{ subject_id: number; subject: string; correct: number; total: number }[]>`
  SELECT s.id AS subject_id, s.name AS subject, count(*) FILTER (WHERE i.is_correct)::int AS correct, count(*)::int AS total
  FROM attempt_items i JOIN attempts a ON a.id = i.attempt_id JOIN exams e ON e.id = a.exam_id JOIN questions q ON q.id = i.question_id JOIN lessons l ON l.id = q.lesson_id JOIN chapters c ON c.id = l.chapter_id JOIN subjects s ON s.id = c.subject_id
  WHERE a.student_id = ${studentId} AND e.cohort_id = ${cohortId} AND a.number = 1 AND a.finished_at IS NOT NULL GROUP BY s.id ORDER BY s.sort`

// ===== المدرس =====

export const teacherStudents = (teacherId: number, cohortId: number) => sql<{ id: number; full_name: string; subjects: string; exams: number; avg: number | null }[]>`
  WITH mine AS (SELECT e.student_id, p.subject_id FROM primary_teachers p JOIN enrollments e ON e.id = p.enrollment_id WHERE p.teacher_id = ${teacherId} AND p.ends_at IS NULL AND e.cohort_id = ${cohortId} AND e.status = 'active'),
  scores AS (SELECT a.student_id, a.score_tenths, a.max_tenths FROM attempts a JOIN exams e ON e.id = a.exam_id LEFT JOIN lessons l ON l.id = e.lesson_id LEFT JOIN chapters c ON c.id = coalesce(e.chapter_id, l.chapter_id)
    JOIN mine m ON m.student_id = a.student_id AND m.subject_id = coalesce(e.subject_id, c.subject_id) WHERE a.number = 1 AND a.finished_at IS NOT NULL AND e.cohort_id = ${cohortId})
  SELECT u.id, u.full_name, (SELECT string_agg(s.name, ', ' ORDER BY s.sort) FROM mine m JOIN subjects s ON s.id = m.subject_id WHERE m.student_id = u.id) AS subjects,
    (SELECT count(*)::int FROM scores x WHERE x.student_id = u.id) AS exams, (SELECT greatest(0, round(100.0 * sum(score_tenths) / nullif(sum(max_tenths), 0)))::int FROM scores x WHERE x.student_id = u.id) AS avg
  FROM users u WHERE u.id IN (SELECT student_id FROM mine) ORDER BY u.full_name`

export async function assertTeacherOf(teacherId: number, studentId: number, cohortId: number) {
  const [u] = await sql<{ id: number; full_name: string }[]>`SELECT u.id, u.full_name FROM users u WHERE u.id = ${studentId} AND EXISTS (SELECT 1 FROM primary_teachers p JOIN enrollments e ON e.id = p.enrollment_id
    WHERE e.student_id = u.id AND e.cohort_id = ${cohortId} AND p.teacher_id = ${teacherId} AND p.ends_at IS NULL)`
  if (!u) throw notFound()
  return u
}

/** أكتر من نص طلبة المدرس غلطوا فيها أول مرة، و5 إجابات على الأقل */
export const hardQuestions = (teacherId: number, cohortId: number) => sql<{ id: number; stem: string; lesson: string; topic: string | null; total: number; wrong: number; options: { body: string; right: boolean; n: number }[] }[]>`
  WITH mine AS (SELECT e.student_id, p.subject_id FROM primary_teachers p JOIN enrollments e ON e.id = p.enrollment_id WHERE p.teacher_id = ${teacherId} AND p.ends_at IS NULL AND e.cohort_id = ${cohortId}),
  ans AS (SELECT i.question_id, i.chosen_option_id, i.is_correct FROM attempt_items i JOIN attempts a ON a.id = i.attempt_id JOIN exams e ON e.id = a.exam_id JOIN questions q ON q.id = i.question_id JOIN lessons l ON l.id = q.lesson_id JOIN chapters c ON c.id = l.chapter_id
    JOIN mine m ON m.student_id = a.student_id AND m.subject_id = c.subject_id WHERE a.number = 1 AND a.finished_at IS NOT NULL AND (e.kind <> 'full' OR now() > e.closes_at)),
  bad AS (SELECT question_id, count(*)::int AS total, count(*) FILTER (WHERE NOT is_correct)::int AS wrong FROM ans GROUP BY 1 HAVING count(*) >= 5 AND count(*) FILTER (WHERE NOT is_correct) > 0.5 * count(*))
  SELECT q.id, q.stem, l.title AS lesson, t.name AS topic, b.total, b.wrong,
    (SELECT json_agg(json_build_object('body', o.body, 'right', o.is_correct, 'n', (SELECT count(*) FROM ans WHERE ans.chosen_option_id = o.id)) ORDER BY o.position) FROM question_options o WHERE o.question_id = q.id) AS options
  FROM bad b JOIN questions q ON q.id = b.question_id JOIN lessons l ON l.id = q.lesson_id LEFT JOIN topics t ON t.id = q.topic_id ORDER BY b.wrong::float / b.total DESC, b.total DESC LIMIT 100`

// ===== الفريق =====

export const attendanceReport = (cohortId: number) => sql<{ student_id: number; full_name: string; attended: number; total: number; watched: number }[]>`
  WITH mine AS (SELECT e.student_id, cs.id, extract(epoch FROM cs.ended_at - cs.started_at) AS len FROM enrollments e JOIN primary_teachers p ON p.enrollment_id = e.id AND p.ends_at IS NULL
    JOIN class_sessions cs ON cs.cohort_id = e.cohort_id AND cs.subject_id = p.subject_id AND cs.teacher_id = p.teacher_id AND cs.status = 'ended' AND cs.ended_at > e.activated_at WHERE e.cohort_id = ${cohortId} AND e.status = 'active')
  SELECT u.id AS student_id, u.full_name, count(m.id)::int AS total, count(*) FILTER (WHERE a.present_seconds >= 0.5 * m.len)::int AS attended,
    count(*) FILTER (WHERE coalesce(a.present_seconds, 0) < 0.5 * m.len AND EXISTS (SELECT 1 FROM playback_grants g WHERE g.session_id = m.id AND g.user_id = u.id))::int AS watched
  FROM enrollments e JOIN users u ON u.id = e.student_id LEFT JOIN mine m ON m.student_id = u.id LEFT JOIN attendance a ON a.session_id = m.id AND a.student_id = u.id
  WHERE e.cohort_id = ${cohortId} AND e.status = 'active' GROUP BY u.id ORDER BY count(*) FILTER (WHERE a.present_seconds >= 0.5 * m.len)::float / nullif(count(m.id), 0) NULLS LAST, u.full_name`

/** متأخر = ماسلمش البسيط أو الصعب بعد 48 ساعة من حصة مدرسه الأساسي */
export const lateStudents = (cohortId: number) => sql<{ student_id: number; full_name: string; lesson: string; subject: string; missing: string; since: Date }[]>`
  SELECT u.id AS student_id, u.full_name, l.title AS lesson, s.name AS subject, cs.ended_at AS since, string_agg(CASE x.kind WHEN 'simple' THEN 'Quick quiz' ELSE 'Hard quiz' END, ' and ' ORDER BY x.kind) AS missing
  FROM enrollments e JOIN users u ON u.id = e.student_id JOIN primary_teachers p ON p.enrollment_id = e.id AND p.ends_at IS NULL
  JOIN class_sessions cs ON cs.cohort_id = e.cohort_id AND cs.subject_id = p.subject_id AND cs.teacher_id = p.teacher_id AND cs.status = 'ended' AND cs.ended_at < now() - ${LATE_HOURS} * interval '1 hour' AND cs.ended_at > e.activated_at
  JOIN lessons l ON l.id = cs.lesson_id JOIN subjects s ON s.id = cs.subject_id JOIN exams x ON x.lesson_id = l.id AND x.cohort_id = e.cohort_id AND x.kind IN ('simple', 'hard')
  WHERE e.cohort_id = ${cohortId} AND e.status = 'active' AND NOT EXISTS (SELECT 1 FROM attempts a WHERE a.exam_id = x.id AND a.student_id = u.id AND a.finished_at IS NOT NULL)
  GROUP BY u.id, l.id, s.id, cs.id ORDER BY cs.ended_at, u.full_name LIMIT 500`

export const belowPass = (cohortId: number) => sql<{ student_id: number; full_name: string; chapter: string; subject: string; pct: number; retry_pct: number | null }[]>`
  SELECT u.id AS student_id, u.full_name, c.title AS chapter, s.name AS subject, greatest(0, round(100.0 * a.score_tenths / a.max_tenths))::int AS pct,
    (SELECT greatest(0, round(100.0 * b.score_tenths / b.max_tenths))::int FROM attempts b WHERE b.exam_id = a.exam_id AND b.student_id = a.student_id AND b.number = 2 AND b.finished_at IS NOT NULL) AS retry_pct
  FROM attempts a JOIN exams e ON e.id = a.exam_id JOIN chapters c ON c.id = e.chapter_id JOIN subjects s ON s.id = c.subject_id JOIN users u ON u.id = a.student_id
  WHERE e.cohort_id = ${cohortId} AND e.kind = 'chapter' AND a.number = 1 AND a.finished_at IS NOT NULL AND 100 * a.score_tenths < ${PASS_PERCENT} * a.max_tenths ORDER BY pct, u.full_name`

export const latePayments = (cohortId: number) => sql<{ student_id: number; full_name: string; phone: string; due_on: string; remaining: number; blocked: boolean }[]>`
  SELECT u.id AS student_id, u.full_name, u.phone, i.due_on, (i.amount_piastres - coalesce(p.paid, 0))::bigint AS remaining, a.access = 'overdue' AS blocked
  FROM installments i JOIN enrollments e ON e.id = i.enrollment_id AND e.status = 'active' JOIN enrollment_access a ON a.enrollment_id = e.id JOIN users u ON u.id = e.student_id
  LEFT JOIN (SELECT installment_id, sum(amount_piastres) AS paid FROM payments GROUP BY 1) p ON p.installment_id = i.id
  WHERE e.cohort_id = ${cohortId} AND i.amount_piastres > coalesce(p.paid, 0) AND i.due_on < (now() AT TIME ZONE 'Africa/Cairo')::date ORDER BY i.due_on, u.full_name`

// ===== ولي الأمر =====

/** رسالة الأسبوع اللي فات (7 أيام) لكل طالب شغال. اللي اتعملت قبل كده مش بتتعمل تاني */
export async function prepareParentReports(cohort: Cohort) {
  const [w] = await sql<{ start: string; label: string }[]>`SELECT (d - 6)::date AS start, to_char(d - 6, 'DD/MM') || ' - ' || to_char(d, 'DD/MM') AS label FROM (SELECT (now() AT TIME ZONE 'Africa/Cairo')::date AS d) x`
  const since = sql`(${w.start}::timestamp AT TIME ZONE 'Africa/Cairo')`
  const rows = await sql<{ enrollment_id: number; student: string; parent: string | null; total: number; attended: number; due: number; done: number; pts: number | null; max: number | null; full: number | null; weak: string | null }[]>`
    SELECT e.id AS enrollment_id, u.full_name AS student, e.parent_name AS parent, m.total, m.attended, x.due, x.done, g.pts, g.max,
      (SELECT a.score_tenths FROM attempts a JOIN exams y ON y.id = a.exam_id WHERE a.student_id = u.id AND y.cohort_id = e.cohort_id AND y.kind = 'full' AND a.finished_at IS NOT NULL ORDER BY a.finished_at DESC LIMIT 1) AS full,
      (SELECT string_agg(t.title, ', ') FROM (SELECT c.title FROM attempts a JOIN exams y ON y.id = a.exam_id JOIN chapters c ON c.id = y.chapter_id
        WHERE a.student_id = u.id AND y.cohort_id = e.cohort_id AND a.number = 1 AND y.kind = 'chapter' AND a.finished_at >= ${since} AND 100 * a.score_tenths < ${PASS_PERCENT} * a.max_tenths ORDER BY a.score_tenths LIMIT 3) t) AS weak
    FROM enrollments e JOIN users u ON u.id = e.student_id
    CROSS JOIN LATERAL (SELECT count(*)::int AS total, count(*) FILTER (WHERE at.present_seconds >= 0.5 * extract(epoch FROM cs.ended_at - cs.started_at))::int AS attended
      FROM primary_teachers p JOIN class_sessions cs ON cs.cohort_id = e.cohort_id AND cs.subject_id = p.subject_id AND cs.teacher_id = p.teacher_id AND cs.status = 'ended' AND cs.ended_at >= ${since}
      LEFT JOIN attendance at ON at.session_id = cs.id AND at.student_id = u.id WHERE p.enrollment_id = e.id AND p.ends_at IS NULL) m
    CROSS JOIN LATERAL (SELECT count(DISTINCT y.id)::int AS due, count(DISTINCT y.id) FILTER (WHERE EXISTS (SELECT 1 FROM attempts a WHERE a.exam_id = y.id AND a.student_id = u.id AND a.finished_at IS NOT NULL))::int AS done
      FROM exams y JOIN class_sessions cs ON cs.lesson_id = y.lesson_id AND cs.cohort_id = y.cohort_id AND cs.status = 'ended' AND cs.ended_at >= ${since} WHERE y.cohort_id = e.cohort_id AND y.kind IN ('simple', 'hard')) x
    CROSS JOIN LATERAL (SELECT sum(a.score_tenths)::int AS pts, sum(a.max_tenths)::int AS max FROM attempts a JOIN exams y ON y.id = a.exam_id WHERE a.student_id = u.id AND y.cohort_id = e.cohort_id AND a.number = 1 AND a.finished_at >= ${since}) g
    WHERE e.cohort_id = ${cohort.id} AND e.status = 'active'`
  let n = 0
  for (const r of rows) {
    const body = [
      `السلام عليكم${r.parent ? ` أستاذ/ة ${r.parent}` : ''},`, `تقرير ${r.student} عن أسبوع ${w.label}:`,
      r.total ? `• الحضور: ${r.attended} من ${r.total}` : null, r.due ? `• امتحانات الدروس: خلص ${r.done} من ${r.due}` : null,
      r.max ? `• متوسط الدرجات: ${percent(r.pts!, r.max)}%` : null, r.full !== null ? `• آخر امتحان شامل: ${score(r.full)} من 90` : null,
      r.weak ? `• محتاج يراجع: ${r.weak}` : null, 'فريق كورس IMAT',
    ].filter(Boolean).join('\n')
    const res = await sql`INSERT INTO parent_reports (enrollment_id, week_start, body) VALUES (${r.enrollment_id}, ${w.start}, ${body}) ON CONFLICT DO NOTHING`
    n += res.count
  }
  return n
}

export const parentReports = (cohortId: number) => sql<{ id: number; week_start: string; body: string; sent_at: Date | null; student: string; student_id: number; parent_name: string | null; parent_phone: string | null }[]>`
  SELECT r.id, r.week_start, r.body, r.sent_at, u.full_name AS student, u.id AS student_id, e.parent_name, e.parent_phone FROM parent_reports r JOIN enrollments e ON e.id = r.enrollment_id JOIN users u ON u.id = e.student_id
  WHERE e.cohort_id = ${cohortId} AND r.week_start = (SELECT max(week_start) FROM parent_reports r2 JOIN enrollments e2 ON e2.id = r2.enrollment_id WHERE e2.cohort_id = ${cohortId}) ORDER BY r.sent_at IS NOT NULL, u.full_name`
export const setParentReport = (id: number, body: string, sent: boolean, by: number) =>
  sql`UPDATE parent_reports SET body = ${body}, sent_at = ${sent ? sql`now()` : null}, sent_by = ${sent ? by : null} WHERE id = ${id}`

// ===== حساب المدرسين =====

export type StatementRow = { rank: number; student: string; subject: string; paid_at: string; amount: number; installment: number; counts: boolean }
/** كل حركة دفع في الفترة، ومدرس الطالب الأساسي وقتها، وترتيبه في الدفع. نصيب المدرس مش محسوب لحد ما نص العقد يوصل */
export const statementRows = (cohortId: number, teacherId: number, from: string, to: string) => sql<StatementRow[]>`
  SELECT coalesce(k.rank, 0)::int AS rank, u.full_name AS student, s.name AS subject, to_char(p.paid_at AT TIME ZONE 'Africa/Cairo', 'YYYY-MM-DD') AS paid_at, p.amount_piastres AS amount, i.number AS installment,
    coalesce(k.rank >= c.share_starts_at_rank, false) AS counts
  FROM payments p JOIN installments i ON i.id = p.installment_id JOIN enrollments e ON e.id = p.enrollment_id JOIN cohorts c ON c.id = e.cohort_id JOIN users u ON u.id = e.student_id
  JOIN LATERAL (SELECT DISTINCT ON (subject_id) subject_id, teacher_id FROM primary_teachers t WHERE t.enrollment_id = e.id ORDER BY subject_id, (t.starts_at <= p.paid_at AND (t.ends_at IS NULL OR t.ends_at > p.paid_at)) DESC, t.starts_at) t ON t.teacher_id = ${teacherId}
  JOIN subjects s ON s.id = t.subject_id LEFT JOIN payment_ranks k ON k.enrollment_id = e.id
  WHERE e.cohort_id = ${cohortId} AND (p.paid_at AT TIME ZONE 'Africa/Cairo')::date BETWEEN ${from} AND ${to} ORDER BY k.rank, p.paid_at, s.sort`

export async function issueStatement(cohortId: number, teacherId: number, from: string, to: string, by: number) {
  if (!(from < to)) throw invalid('The end of the period must be after its start.')
  const rows = await statementRows(cohortId, teacherId, from, to)
  await tx(async (t) => {
    const [s] = await t<{ id: number }[]>`INSERT INTO teacher_statements (cohort_id, teacher_id, period_start, period_end, snapshot, issued_by) VALUES (${cohortId}, ${teacherId}, ${from}, ${to}, ${t.json(rows as never)}, ${by}) ON CONFLICT DO NOTHING RETURNING id`
    if (!s) throw invalid('A statement from the same date was already issued to this teacher.')
    await audit(t, by, 'statement.issue', 'teacher_statements', s.id)
  })
}
export const listStatements = (cohortId: number) => sql<{ id: number; teacher: string; period_start: string; period_end: string; issued_at: Date; rows: number }[]>`
  SELECT s.id, u.full_name AS teacher, s.period_start, s.period_end, s.issued_at, jsonb_array_length(s.snapshot) AS rows FROM teacher_statements s JOIN users u ON u.id = s.teacher_id WHERE s.cohort_id = ${cohortId} ORDER BY s.id DESC`
export const getStatement = async (id: number) => (await sql<{ teacher: string; period_start: string; period_end: string; snapshot: StatementRow[] }[]>`
  SELECT u.full_name AS teacher, s.period_start, s.period_end, s.snapshot FROM teacher_statements s JOIN users u ON u.id = s.teacher_id WHERE s.id = ${id}`)[0]
