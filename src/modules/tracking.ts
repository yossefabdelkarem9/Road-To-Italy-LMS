import { sql } from '@/lib/db'
import { count, percent } from '@/lib/format'
import { activity } from './activity'
import { FULL_SECTIONS, type Kind } from './exams/catalog'
import { LATE_HOURS, PASS_PERCENT } from './reports'

export type Level = 'risk' | 'watch' | 'ok'
export const LEVELS: Record<Level, string> = { risk: 'Needs help', watch: 'Keep an eye on', ok: 'On track' }
export type Raw = { id: number; full_name: string; last_at: Date | null; joined: Date; days: number; attended: number; classes: number; watched: number; quizzes: number; quizzes_done: number; late: number; exams: number; avg: number | null; recent: number | null; before: number | null }
export type Tracked = Raw & { level: Level; reasons: string[]; trend: number | null }

const DAY = 86400_000
/** ليه الطالب محتاج متابعة. كل سبب مكتوب بالأرقام عشان الفريق يعرف يكلمه في إيه */
export function assess(r: Raw, now = Date.now()): Tracked {
  const reasons: string[] = []
  const idle = Math.floor((now - (r.last_at ?? r.joined).getTime()) / DAY)
  if (idle >= 7) reasons.push(r.last_at ? `No activity for ${count(idle, 'day', 'days')}` : 'Has not started yet')
  if (r.late > 0) reasons.push(`${count(r.late, 'quiz', 'quizzes')} overdue`)
  if (r.classes >= 3 && percent(r.attended + r.watched, r.classes) < 60) reasons.push(`Missed ${r.classes - r.attended - r.watched} of ${r.classes} classes`)
  if (r.avg !== null && r.exams >= 3 && r.avg < PASS_PERCENT) reasons.push(`Average ${r.avg}%`)
  const trend = r.recent === null || r.before === null ? null : r.recent - r.before
  if (trend !== null && trend <= -10) reasons.push(`Scores down ${-trend} points in two weeks`)
  const serious = idle >= 7 || (r.late >= 4 && r.late * 2 >= r.quizzes) || (r.avg !== null && r.exams >= 3 && r.avg < 50) || reasons.length >= 3
  return { ...r, trend, reasons, level: serious ? 'risk' : reasons.length ? 'watch' : 'ok' }
}

/** صف لكل طالب. مع مدرس: طلبته ومواده هو بس */
export async function tracking(cohortId: number, f: { teacherId?: number; studentId?: number } = {}): Promise<Tracked[]> {
  const t = f.teacherId
  const pct = (when: ReturnType<typeof sql>) => sql`CASE WHEN count(*) FILTER (WHERE ${when}) > 0 THEN greatest(0, round(100.0 * sum(score_tenths) FILTER (WHERE ${when}) / sum(max_tenths) FILTER (WHERE ${when})))::int END`
  const rows = await sql<Raw[]>`
    WITH st AS (SELECT e.id AS enrollment_id, e.student_id, e.activated_at, u.full_name FROM enrollments e JOIN users u ON u.id = e.student_id
      WHERE e.cohort_id = ${cohortId} AND e.status = 'active' ${f.studentId ? sql`AND e.student_id = ${f.studentId}` : sql``}
        ${t ? sql`AND EXISTS (SELECT 1 FROM primary_teachers p WHERE p.enrollment_id = e.id AND p.teacher_id = ${t} AND p.ends_at IS NULL)` : sql``}),
    pt AS (SELECT st.student_id, st.activated_at, p.subject_id, p.teacher_id FROM st JOIN primary_teachers p ON p.enrollment_id = st.enrollment_id AND p.ends_at IS NULL ${t ? sql`AND p.teacher_id = ${t}` : sql``}),
    cls AS (SELECT pt.student_id, cs.id, cs.lesson_id, cs.ended_at, a.present_seconds >= 0.5 * extract(epoch FROM cs.ended_at - cs.started_at) AS here,
        EXISTS (SELECT 1 FROM playback_grants g WHERE g.session_id = cs.id AND g.user_id = pt.student_id) AS seen
      FROM pt JOIN class_sessions cs ON cs.cohort_id = ${cohortId} AND cs.subject_id = pt.subject_id AND cs.teacher_id = pt.teacher_id AND cs.status = 'ended' AND cs.ended_at > pt.activated_at
      LEFT JOIN attendance a ON a.session_id = cs.id AND a.student_id = pt.student_id),
    ca AS (SELECT student_id, count(*)::int AS classes, count(*) FILTER (WHERE here)::int AS attended, count(*) FILTER (WHERE here IS NOT TRUE AND seen)::int AS watched FROM cls GROUP BY 1),
    qz AS (SELECT l.student_id, count(*)::int AS quizzes, count(*) FILTER (WHERE done)::int AS quizzes_done, count(*) FILTER (WHERE NOT done AND l.at < now() - ${LATE_HOURS} * interval '1 hour')::int AS late
      FROM (SELECT student_id, lesson_id, min(ended_at) AS at FROM cls GROUP BY 1, 2) l JOIN exams x ON x.lesson_id = l.lesson_id AND x.cohort_id = ${cohortId} AND x.kind IN ('simple', 'hard')
      CROSS JOIN LATERAL (SELECT EXISTS (SELECT 1 FROM attempts a WHERE a.exam_id = x.id AND a.student_id = l.student_id AND a.finished_at IS NOT NULL) AS done) d GROUP BY 1),
    sc AS (SELECT a.student_id, a.score_tenths, a.max_tenths, a.finished_at FROM st JOIN attempts a ON a.student_id = st.student_id AND a.number = 1 AND a.finished_at IS NOT NULL JOIN exams e ON e.id = a.exam_id AND e.cohort_id = ${cohortId}
      LEFT JOIN lessons l ON l.id = e.lesson_id LEFT JOIN chapters c ON c.id = coalesce(e.chapter_id, l.chapter_id)
      ${t ? sql`WHERE EXISTS (SELECT 1 FROM pt WHERE pt.student_id = a.student_id AND pt.subject_id = coalesce(e.subject_id, c.subject_id))` : sql``}),
    sa AS (SELECT student_id, count(*)::int AS exams, ${pct(sql`true`)} AS avg,
        ${pct(sql`finished_at > now() - interval '14 days'`)} AS recent, ${pct(sql`finished_at <= now() - interval '14 days'`)} AS before FROM sc GROUP BY 1),
    ac AS (SELECT user_id, max(at) AS last_at, count(DISTINCT (at AT TIME ZONE 'Africa/Cairo')::date) FILTER (WHERE at > now() - interval '14 days')::int AS days FROM ${activity()} x WHERE user_id IN (SELECT student_id FROM st) GROUP BY 1)
    SELECT st.student_id AS id, st.full_name, st.activated_at AS joined, ac.last_at, coalesce(ac.days, 0) AS days, coalesce(classes, 0) AS classes, coalesce(attended, 0) AS attended, coalesce(watched, 0) AS watched,
      coalesce(quizzes, 0) AS quizzes, coalesce(quizzes_done, 0) AS quizzes_done, coalesce(late, 0) AS late, coalesce(exams, 0) AS exams, sa.avg, sa.recent, sa.before
    FROM st LEFT JOIN ca USING (student_id) LEFT JOIN qz USING (student_id) LEFT JOIN sa USING (student_id) LEFT JOIN ac ON ac.user_id = st.student_id ORDER BY st.full_name`
  return rows.map((r) => assess(r))
}

export const SORTS = { level: 'Who needs help first', name: 'Name', last: 'Longest inactive', attendance: 'Lowest attendance', average: 'Lowest average' } as const
export type Sort = keyof typeof SORTS
const RANK: Record<Level, number> = { risk: 0, watch: 1, ok: 2 }
export function sortTracked(rows: Tracked[], by: Sort) {
  const n = (v: number | null) => v ?? 999
  const key: Record<Sort, (r: Tracked) => number> = { name: () => 0, level: (r) => RANK[r.level] * 100 - r.reasons.length, last: (r) => r.last_at?.getTime() ?? 0, attendance: (r) => (r.classes ? r.attended / r.classes : 999), average: (r) => n(r.avg) }
  return rows.toSorted((a, b) => key[by](a) - key[by](b) || a.full_name.localeCompare(b.full_name))
}

/** متوسط المحاولات الأولى كل أسبوع، والأسبوع من السبت */
export const scoreTrend = (studentId: number, cohortId: number, teacherId?: number) => sql<{ d: string; value: number; exams: number }[]>`
  SELECT (d - ((extract(dow FROM d)::int + 1) % 7))::date AS d, greatest(0, round(100.0 * sum(s) / sum(m)))::int AS value, count(*)::int AS exams FROM (
    SELECT (a.finished_at AT TIME ZONE 'Africa/Cairo')::date AS d, a.score_tenths AS s, a.max_tenths AS m FROM attempts a JOIN exams e ON e.id = a.exam_id LEFT JOIN lessons l ON l.id = e.lesson_id LEFT JOIN chapters c ON c.id = coalesce(e.chapter_id, l.chapter_id)
    WHERE a.student_id = ${studentId} AND e.cohort_id = ${cohortId} AND a.number = 1 AND a.finished_at IS NOT NULL
      ${teacherId ? sql`AND coalesce(e.subject_id, c.subject_id) IN (SELECT p.subject_id FROM primary_teachers p JOIN enrollments en ON en.id = p.enrollment_id WHERE en.student_id = ${studentId} AND en.cohort_id = ${cohortId} AND p.teacher_id = ${teacherId} AND p.ends_at IS NULL)` : sql``}
  ) x GROUP BY 1 ORDER BY 1`

// ===== الدرجة المتوقعة في IMAT =====

export const MIN_ANSWERS = 20
export const IMAT_PACE = 100
export type SectionStat = { section: string; correct: number; wrong: number; total: number }
/** نفس حساب IMAT: الصح 1.5 والغلط -0.4 والفاضي صفر. المجموع بيظهر لما كل قسم يبقى فيه إجابات كفاية */
export function estimate(rows: SectionStat[]) {
  const parts = FULL_SECTIONS.map((s) => {
    const r = rows.find((x) => x.section === s.section) ?? { correct: 0, wrong: 0, total: 0 }
    const ready = r.total >= MIN_ANSWERS
    return { name: s.name, answers: r.total, ready, max: s.count * 1.5, points: ready ? Math.round(10 * s.count * (1.5 * r.correct - 0.4 * r.wrong) / r.total) / 10 : null }
  })
  const ready = parts.every((p) => p.ready)
  return { parts, total: ready ? Math.round(10 * parts.reduce((n, p) => n + p.points!, 0)) / 10 : null }
}
export async function imatEstimate(studentId: number, cohortId: number) {
  const base = () => sql`FROM attempts a JOIN exams e ON e.id = a.exam_id WHERE a.student_id = ${studentId} AND e.cohort_id = ${cohortId} AND a.number = 1 AND a.finished_at IS NOT NULL`
  const [rows, [p]] = await Promise.all([
    sql<SectionStat[]>`SELECT s.section, count(*) FILTER (WHERE i.is_correct)::int AS correct, count(*) FILTER (WHERE i.chosen_option_id IS NOT NULL AND NOT i.is_correct)::int AS wrong, count(*)::int AS total
      FROM attempt_items i JOIN questions q ON q.id = i.question_id JOIN lessons l ON l.id = q.lesson_id JOIN chapters c ON c.id = l.chapter_id JOIN subjects s ON s.id = c.subject_id
      WHERE s.section IS NOT NULL AND i.attempt_id IN (SELECT a.id ${base()}) GROUP BY 1`,
    sql<{ pace: number | null }[]>`SELECT round(sum(extract(epoch FROM a.finished_at - a.started_at)) / nullif(sum((SELECT count(*) FROM attempt_items i WHERE i.attempt_id = a.id)), 0))::int AS pace ${base()}`,
  ])
  return { ...estimate(rows), pace: p.pace }
}

// ===== سجل الطالب =====

export type Moment = { kind: 'exam' | 'class' | 'recording' | 'file' | 'question'; at: Date; title: string; subject: string | null; exam: Kind | null; score: number | null; max: number | null }
/** اللي عمله الطالب بالترتيب. الملاحظات خاصة بيه فمش هنا */
export const timeline = (studentId: number, cohortId: number, o: { teacherId?: number; limit?: number } = {}) => sql<Moment[]>`
  SELECT x.kind, x.at, x.title, s.name AS subject, x.exam, x.score, x.max FROM (
    SELECT 'exam' AS kind, a.finished_at AS at, e.title, coalesce(e.subject_id, c.subject_id) AS subject_id, e.kind::text AS exam, a.score_tenths AS score, a.max_tenths AS max
      FROM attempts a JOIN exams e ON e.id = a.exam_id LEFT JOIN lessons l ON l.id = e.lesson_id LEFT JOIN chapters c ON c.id = coalesce(e.chapter_id, l.chapter_id) WHERE a.student_id = ${studentId} AND e.cohort_id = ${cohortId} AND a.finished_at IS NOT NULL
    UNION ALL SELECT 'class', t.first_seen_at, l.title, cs.subject_id, NULL, NULL, NULL FROM attendance t JOIN class_sessions cs ON cs.id = t.session_id JOIN lessons l ON l.id = cs.lesson_id WHERE t.student_id = ${studentId} AND cs.cohort_id = ${cohortId}
    UNION ALL SELECT 'recording', min(g.granted_at), l.title, cs.subject_id, NULL, NULL, NULL FROM playback_grants g JOIN class_sessions cs ON cs.id = g.session_id JOIN lessons l ON l.id = cs.lesson_id
      WHERE g.user_id = ${studentId} AND cs.cohort_id = ${cohortId} GROUP BY cs.id, l.id, (g.granted_at AT TIME ZONE 'Africa/Cairo')::date
    UNION ALL SELECT 'file', p.studied_at, l.title, c.subject_id, NULL, NULL, NULL FROM lesson_progress p JOIN enrollments e ON e.id = p.enrollment_id JOIN lessons l ON l.id = p.lesson_id JOIN chapters c ON c.id = l.chapter_id
      WHERE e.student_id = ${studentId} AND e.cohort_id = ${cohortId} AND p.studied_at IS NOT NULL
    UNION ALL SELECT 'question', q.asked_at, l.title, cs.subject_id, NULL, NULL, NULL FROM qa_questions q JOIN class_sessions cs ON cs.id = q.session_id JOIN lessons l ON l.id = cs.lesson_id WHERE q.student_id = ${studentId} AND cs.cohort_id = ${cohortId}
  ) x LEFT JOIN subjects s ON s.id = x.subject_id
  ${o.teacherId ? sql`WHERE x.subject_id IN (SELECT p.subject_id FROM primary_teachers p JOIN enrollments en ON en.id = p.enrollment_id WHERE en.student_id = ${studentId} AND en.cohort_id = ${cohortId} AND p.teacher_id = ${o.teacherId} AND p.ends_at IS NULL)` : sql``}
  ORDER BY x.at DESC LIMIT ${o.limit ?? 40}`

// ===== نتايج امتحان =====

export const examResults = async (examId: number, cohortId: number) => {
  const [rows, missing] = await Promise.all([
    sql<{ id: number; student_id: number; student: string; number: number; status: string; score: number | null; max: number | null; started_at: Date; finished_at: Date | null }[]>`
      SELECT a.id, u.id AS student_id, u.full_name AS student, a.number, a.status, a.score_tenths AS score, a.max_tenths AS max, a.started_at, a.finished_at FROM attempts a JOIN users u ON u.id = a.student_id
      WHERE a.exam_id = ${examId} ORDER BY a.status = 'in_progress' DESC, a.score_tenths DESC NULLS LAST`,
    sql<{ id: number; full_name: string }[]>`SELECT u.id, u.full_name FROM enrollments e JOIN users u ON u.id = e.student_id WHERE e.cohort_id = ${cohortId} AND e.status = 'active'
      AND NOT EXISTS (SELECT 1 FROM attempts a WHERE a.exam_id = ${examId} AND a.student_id = u.id) ORDER BY u.full_name`,
  ])
  const first = rows.filter((r) => r.number === 1 && r.score !== null).map((r) => percent(r.score!, r.max!))
  return { rows, missing, first, average: first.length ? Math.round(first.reduce((a, b) => a + b, 0) / first.length) : null, passed: first.filter((p) => p >= PASS_PERCENT).length }
}
/** عدد الطلبة في كل عشرة في المية */
export const spread = (scores: number[]) => Array.from({ length: 10 }, (_, i) => ({ from: i * 10, to: i === 9 ? 100 : i * 10 + 9, n: scores.filter((p) => Math.min(9, Math.floor(p / 10)) === i).length }))
