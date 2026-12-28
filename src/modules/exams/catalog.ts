import { sql, tx, type Sql } from '@/lib/db'
import { invalid, notFound } from '@/lib/errors'
import { audit } from '../audit'

export type Kind = 'simple' | 'hard' | 'cumulative' | 'daily_review' | 'chapter' | 'subject' | 'full'
export type Exam = {
  id: number; cohort_id: number; kind: Kind; lesson_id: number | null; chapter_id: number | null; subject_id: number | null
  title: string; opens_at: Date | null; closes_at: Date | null; question_count: number; duration_seconds: number
  max_attempts: number; published_at: Date | null
}
export const KIND_AR: Record<Kind, string> = {
  simple: 'الامتحان البسيط', hard: 'الامتحان الصعب', cumulative: 'التراكمي', daily_review: 'مراجعة اليوم',
  chapter: 'امتحان الشابتر', subject: 'امتحان المادة', full: 'الشامل',
}
/** توزيع الشامل بترتيب IMAT */
export const FULL_SECTIONS = [
  { section: 'reading', name: 'قراءة ومعلومات', count: 4 }, { section: 'logic', name: 'منطق', count: 5 },
  { section: 'biology', name: 'أحياء', count: 23 }, { section: 'chemistry', name: 'كيميا', count: 15 },
  { section: 'physics_math', name: 'فيزيا ورياضة', count: 13 },
] as const

export const getExam = async (id: number, db: Sql = sql) => (await db<Exam[]>`SELECT * FROM exams WHERE id = ${id}`)[0] as Exam | undefined

/** بتتنادى أول ما حصة تخلص. بترجع true لو دي أول حصة تخلص للدرس */
export async function ensureLessonExams(t: Sql, cohortId: number, lessonId: number) {
  const rows = await t`INSERT INTO exams (cohort_id, kind, lesson_id, title, question_count, duration_seconds, max_attempts)
    SELECT ${cohortId}, r.kind, l.id, l.title, r.question_count, r.duration_seconds, r.max_attempts
    FROM exam_rules r, lessons l WHERE l.id = ${lessonId} AND r.kind IN ('simple', 'hard', 'cumulative') ON CONFLICT DO NOTHING RETURNING id`
  // امتحان الشابتر بيتعمل لما كل دروسه تتشرح
  await t`INSERT INTO exams (cohort_id, kind, chapter_id, title, question_count, duration_seconds, max_attempts)
    SELECT ${cohortId}, r.kind, c.id, c.title, r.question_count, r.duration_seconds, r.max_attempts
    FROM exam_rules r, chapters c WHERE r.kind = 'chapter' AND c.id = (SELECT chapter_id FROM lessons WHERE id = ${lessonId})
      AND NOT EXISTS (SELECT 1 FROM lessons l WHERE l.chapter_id = c.id AND NOT EXISTS (
        SELECT 1 FROM class_sessions s WHERE s.lesson_id = l.id AND s.cohort_id = ${cohortId} AND s.status = 'ended'))
    ON CONFLICT DO NOTHING`
  return rows.length > 0
}

/** مراجعة اليوم لكل دفعة شغالة، من 12 بالليل لـ12 بالليل بتوقيت القاهرة */
export const ensureDailyReview = () => sql`
  INSERT INTO exams (cohort_id, kind, title, opens_at, closes_at, question_count, duration_seconds, max_attempts)
  SELECT c.id, r.kind, 'مراجعة ' || to_char(d.today, 'YYYY-MM-DD'), d.today::timestamp AT TIME ZONE 'Africa/Cairo', (d.today + 1)::timestamp AT TIME ZONE 'Africa/Cairo',
    r.question_count, r.duration_seconds, r.max_attempts
  FROM cohorts c, exam_rules r, (SELECT (now() AT TIME ZONE 'Africa/Cairo')::date AS today) d
  WHERE r.kind = 'daily_review' AND d.today BETWEEN c.starts_on AND c.ends_on ON CONFLICT DO NOTHING`

export async function scheduleExam(i: { cohort_id: number; kind: 'subject' | 'full'; subject_id: number | null; title: string; opens_at: Date; closes_at: Date }, by: number) {
  if (i.closes_at <= i.opens_at) throw invalid('ميعاد القفل لازم يكون بعد ميعاد الفتح.')
  if (i.kind === 'subject' && !i.subject_id) throw invalid('اختار المادة.')
  return tx(async (t) => {
    const [e] = await t<{ id: number }[]>`INSERT INTO exams (cohort_id, kind, subject_id, title, opens_at, closes_at, question_count, duration_seconds, max_attempts, published_at)
      SELECT ${i.cohort_id}, kind, ${i.kind === 'subject' ? i.subject_id : null}, ${i.title}, ${i.opens_at}, ${i.closes_at}, question_count, duration_seconds, max_attempts,
        ${i.kind === 'full' ? null : t`now()`} FROM exam_rules WHERE kind = ${i.kind} ON CONFLICT DO NOTHING RETURNING id`
    if (!e) throw invalid('فيه امتحان من نفس النوع في نفس الميعاد.')
    await audit(t, by, 'exam.schedule', 'exams', e.id, { kind: i.kind })
    return e.id
  })
}

export type FullShortage = { name: string; need: number; have: number }[]

/** بيولد نموذج جديد من الأسئلة المحجوزة اللي مادخلتش أي شامل قبل كده */
export async function generateFull(examId: number, by: number): Promise<FullShortage> {
  return tx(async (t) => {
    const e = await draftFull(t, examId)
    // القفل بيمنع نموذجين يتولدوا مع بعض وياخدوا نفس السؤال
    await t`SELECT pg_advisory_xact_lock(7002)`
    await t`DELETE FROM full_exam_questions WHERE exam_id = ${e.id}`
    const shortage: FullShortage = []
    const picked: number[] = []
    for (const s of FULL_SECTIONS) {
      const rows = await t<{ id: number }[]>`
        SELECT q.id FROM questions q JOIN lessons l ON l.id = q.lesson_id JOIN chapters c ON c.id = l.chapter_id JOIN subjects sb ON sb.id = c.subject_id
        WHERE q.pool = 'full_exam' AND q.retired_at IS NULL AND sb.section = ${s.section}
          AND NOT EXISTS (SELECT 1 FROM full_exam_questions f JOIN questions o ON o.id = f.question_id WHERE o.code = q.code)
        ORDER BY random() LIMIT ${s.count}`
      if (rows.length < s.count) shortage.push({ name: s.name, need: s.count, have: rows.length })
      picked.push(...rows.map((r) => r.id))
    }
    if (shortage.length) return shortage
    for (const [i, q] of picked.entries()) await t`INSERT INTO full_exam_questions VALUES (${e.id}, ${q}, ${i + 1})`
    await audit(t, by, 'exam.generate', 'exams', e.id)
    return []
  })
}

async function draftFull(t: Sql, examId: number) {
  const [e] = await t<Exam[]>`SELECT * FROM exams WHERE id = ${examId} AND kind = 'full' FOR UPDATE`
  if (!e) throw notFound()
  if (e.published_at) throw invalid('الشامل ده اتنشر خلاص.')
  return e
}

export const publishFull = (examId: number, by: number) => tx(async (t) => {
  const e = await draftFull(t, examId)
  const rows = await t<{ section: string; n: number }[]>`SELECT s.section, count(*)::int AS n FROM full_exam_questions f JOIN questions q ON q.id = f.question_id
    JOIN lessons l ON l.id = q.lesson_id JOIN chapters c ON c.id = l.chapter_id JOIN subjects s ON s.id = c.subject_id WHERE f.exam_id = ${e.id} GROUP BY 1`
  for (const s of FULL_SECTIONS)
    if ((rows.find((r) => r.section === s.section)?.n ?? 0) !== s.count) throw invalid(`توزيع ${s.name} مش مظبوط. ولّد النموذج من جديد.`)
  await t`UPDATE exams SET published_at = now() WHERE id = ${e.id}`
  await audit(t, by, 'exam.publish', 'exams', e.id)
})

export const deleteScheduled = (examId: number, by: number) => tx(async (t) => {
  const [used] = await t`SELECT 1 FROM attempts WHERE exam_id = ${examId} LIMIT 1`
  if (used) throw invalid('فيه طلبة بدأوا الامتحان ده، مينفعش يتمسح.')
  await t`DELETE FROM full_exam_questions WHERE exam_id = ${examId}`
  const [r] = await t`DELETE FROM exams WHERE id = ${examId} AND kind IN ('subject', 'full') RETURNING id`
  if (!r) throw notFound()
  await audit(t, by, 'exam.delete', 'exams', examId)
})
