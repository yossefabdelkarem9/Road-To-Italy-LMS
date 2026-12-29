import { sql } from '@/lib/db'
import { renderText } from '@/lib/math'

/** أسئلة الطالب شاف إجاباتها خلاص، بنفس شروط الكشف في attemptResult. أي سؤال لسه مستخبي مايدخلش هنا */
const revealed = (studentId: number, cohortId: number) => sql`
  SELECT DISTINCT ON (i.question_id) i.question_id, i.is_correct, to_json(i.option_order) AS option_order, a.finished_at
  FROM attempt_items i JOIN attempts a ON a.id = i.attempt_id JOIN exams e ON e.id = a.exam_id
  JOIN LATERAL (SELECT count(*) AS n, bool_or(x.finished_at IS NULL) AS running, bool_or(x.declined_retry_at IS NOT NULL) AS declined,
      bool_or(x.number = 1 AND x.correct_count * 15 = x.max_tenths) AS perfect
    FROM attempts x WHERE x.exam_id = e.id AND x.student_id = a.student_id) t ON true
  WHERE a.student_id = ${studentId} AND e.cohort_id = ${cohortId} AND a.finished_at IS NOT NULL AND NOT t.running
    AND (t.n >= e.max_attempts OR t.declined OR t.perfect OR e.closes_at <= now())
    AND (e.kind <> 'full' OR e.closes_at + e.duration_seconds * interval '1 second' <= now())
  ORDER BY i.question_id, a.finished_at DESC`

export const practiceCounts = (studentId: number, cohortId: number) => sql<{ subject_id: number; code: string; name: string; section: string | null; total: number; wrong: number }[]>`
  SELECT s.id AS subject_id, s.code, s.name, s.section, count(r.question_id)::int AS total, (count(*) FILTER (WHERE r.question_id IS NOT NULL AND NOT r.is_correct))::int AS wrong
  FROM subjects s LEFT JOIN chapters c ON c.subject_id = s.id LEFT JOIN lessons l ON l.chapter_id = c.id LEFT JOIN questions q ON q.lesson_id = l.id
  LEFT JOIN (${revealed(studentId, cohortId)}) r ON r.question_id = q.id GROUP BY s.id ORDER BY s.sort`

/** المحفوظة اللي إجابتها بانت بس */
export const savedCount = async (studentId: number, cohortId: number) => (await sql<{ n: number }[]>`SELECT count(*)::int AS n FROM (${revealed(studentId, cohortId)}) r JOIN questions q ON q.id = r.question_id JOIN saved_questions v ON v.question_code = q.code AND v.user_id = ${studentId}`)[0].n

export type PracticeItem = { id: number; code: string; saved: boolean; html: string; image: string | null; topic: string | null; lesson: string; lesson_id: number; explanation: string; options: { id: number; html: string; right: boolean }[] }
export async function practiceSet(studentId: number, cohortId: number, f: { code?: string; only: 'wrong' | 'saved' | 'all' }): Promise<PracticeItem[]> {
  const rows = await sql<{ id: number; code: string; saved: boolean; stem: string; image_key: string | null; explanation: string; topic: string | null; lesson: string; lesson_id: number; option_order: number[]; options: Record<string, { b: string; c: boolean }> }[]>`
    SELECT q.id, q.code, EXISTS (SELECT 1 FROM saved_questions v WHERE v.user_id = ${studentId} AND v.question_code = q.code) AS saved, q.stem, q.image_key, q.explanation, tp.name AS topic, l.title AS lesson, l.id AS lesson_id, r.option_order,
      (SELECT json_object_agg(o.id, json_build_object('b', o.body, 'c', o.is_correct)) FROM question_options o WHERE o.question_id = q.id) AS options
    FROM (${revealed(studentId, cohortId)}) r JOIN questions q ON q.id = r.question_id JOIN lessons l ON l.id = q.lesson_id JOIN chapters c ON c.id = l.chapter_id JOIN subjects s ON s.id = c.subject_id LEFT JOIN topics tp ON tp.id = q.topic_id
    WHERE true ${f.only === 'wrong' ? sql`AND NOT r.is_correct` : f.only === 'saved' ? sql`AND EXISTS (SELECT 1 FROM saved_questions v WHERE v.user_id = ${studentId} AND v.question_code = q.code)` : sql``} ${f.code ? sql`AND s.code = ${f.code}` : sql``} ORDER BY random() LIMIT 10`
  return rows.map((r) => ({ id: r.id, code: r.code, saved: r.saved, html: renderText(r.stem), image: r.image_key, topic: r.topic, lesson: r.lesson, lesson_id: r.lesson_id, explanation: renderText(r.explanation),
    options: r.option_order.map((id) => ({ id, html: renderText(r.options[id].b), right: r.options[id].c })) }))
}
