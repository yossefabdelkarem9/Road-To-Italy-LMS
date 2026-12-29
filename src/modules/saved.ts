import { sql } from '@/lib/db'
import { notFound } from '@/lib/errors'

export const savedCodes = async (userId: number) => new Set((await sql<{ c: string }[]>`SELECT question_code AS c FROM saved_questions WHERE user_id = ${userId}`).map((r) => r.c))
/** سؤال ظهرله في امتحان خلصه بس */
export async function setSaved(userId: number, code: string, on: boolean) {
  if (!on) { await sql`DELETE FROM saved_questions WHERE user_id = ${userId} AND question_code = ${code}`; return }
  const r = await sql`INSERT INTO saved_questions (user_id, question_code) SELECT ${userId}, ${code} WHERE EXISTS (SELECT 1 FROM attempt_items i JOIN attempts a ON a.id = i.attempt_id JOIN questions q ON q.id = i.question_id
    WHERE a.student_id = ${userId} AND a.finished_at IS NOT NULL AND q.code = ${code}) ON CONFLICT DO NOTHING RETURNING 1`
  if (!r.count && !(await savedCodes(userId)).has(code)) throw notFound()
}
