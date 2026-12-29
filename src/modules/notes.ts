import { sql } from '@/lib/db'
import { invalid, notFound } from '@/lib/errors'

export type Note = { id: number; lesson_id: number; session_id: number | null; at_seconds: number | null; body: string; created_at: Date; lesson: string; subject: string; subject_code: string }

/** ملاحظات الطالب نفسه بس. مفيش حد تاني بيشوفها */
export const notes = (userId: number, lessonId?: number) => sql<Note[]>`
  SELECT n.id, n.lesson_id, n.session_id, n.at_seconds, n.body, n.created_at, l.title AS lesson, s.name AS subject, s.code AS subject_code
  FROM notes n JOIN lessons l ON l.id = n.lesson_id JOIN chapters c ON c.id = l.chapter_id JOIN subjects s ON s.id = c.subject_id
  WHERE n.user_id = ${userId} ${lessonId ? sql`AND n.lesson_id = ${lessonId}` : sql``}
  ORDER BY ${lessonId ? sql`n.at_seconds NULLS LAST, n.id` : sql`s.sort, c.sort, l.sort, l.id, n.at_seconds NULLS LAST, n.id`}`

/** «12:30» أو «1:02:30» ← ثواني */
export function seconds(v: string | null) {
  if (!v) return null
  if (!/^\d{1,3}(:[0-5]?\d){1,2}$/.test(v)) throw invalid('Write the time like 12:30.')
  return v.split(':').reduce((n, x) => n * 60 + Number(x), 0)
}

export async function saveNote(userId: number, i: { id: number | null; lesson: number; session: number | null; at: number | null; body: string }) {
  if (i.id) {
    const [r] = await sql`UPDATE notes SET body = ${i.body}, at_seconds = ${i.at}, updated_at = now() WHERE id = ${i.id} AND user_id = ${userId} RETURNING id`
    if (!r) throw notFound()
    return
  }
  const [r] = await sql`INSERT INTO notes (user_id, lesson_id, session_id, at_seconds, body)
    SELECT ${userId}, l.id, (SELECT cs.id FROM class_sessions cs WHERE cs.id = ${i.session} AND cs.lesson_id = l.id), ${i.at}, ${i.body} FROM lessons l WHERE l.id = ${i.lesson}
      AND (SELECT count(*) FROM notes WHERE user_id = ${userId}) < 2000 RETURNING id`
  if (!r) throw invalid('The note could not be saved.')
}
export const deleteNote = (userId: number, id: number) => sql`DELETE FROM notes WHERE id = ${id} AND user_id = ${userId}`
