import { sql, tx } from '@/lib/db'
import { invalid, notFound } from '@/lib/errors'
import { audit } from './audit'
import { shortName } from './chat'

export type Rating = { subject_id: number; stars: number; n: number }
export const ratings = async () => new Map((await sql<Rating[]>`SELECT subject_id, round(avg(stars), 1)::float AS stars, count(*)::int AS n FROM reviews WHERE hidden_by IS NULL GROUP BY 1`).map((r) => [r.subject_id, r]))

export type Review = { id: number; name: string; stars: number; body: string | null; created_at: Date }
/** للزائر: اسم مختصر، والمخفي مش بيظهر */
export async function courseReviews(subjectId: number, limit = 6): Promise<Review[]> {
  const rows = await sql<Review[]>`SELECT r.id, u.full_name AS name, r.stars, r.body, r.created_at FROM reviews r JOIN users u ON u.id = r.student_id
    WHERE r.subject_id = ${subjectId} AND r.hidden_by IS NULL ORDER BY r.body IS NULL, r.id DESC LIMIT ${limit}`
  return rows.map((r) => ({ ...r, name: shortName(r.name) }))
}
export const myReview = async (studentId: number, subjectId: number) => (await sql<{ stars: number; body: string | null }[]>`SELECT stars, body FROM reviews WHERE student_id = ${studentId} AND subject_id = ${subjectId}`)[0]

/** بعد أول امتحان في الكورس، عشان التقييم يبقى من حد جربه */
export const canReview = async (studentId: number, subjectId: number) => (await sql`SELECT 1 FROM attempts a JOIN exams e ON e.id = a.exam_id LEFT JOIN lessons l ON l.id = e.lesson_id LEFT JOIN chapters c ON c.id = coalesce(e.chapter_id, l.chapter_id)
  WHERE a.student_id = ${studentId} AND a.finished_at IS NOT NULL AND coalesce(e.subject_id, c.subject_id) = ${subjectId} LIMIT 1`).length > 0

export async function saveReview(studentId: number, subjectId: number, stars: number, body: string | null) {
  if (!(await canReview(studentId, subjectId))) throw invalid('You can rate this course after your first exam in it.')
  // المخفي بيفضل مخفي حتى لو اتعدل
  await sql`INSERT INTO reviews (student_id, subject_id, stars, body) VALUES (${studentId}, ${subjectId}, ${stars}, ${body})
    ON CONFLICT (student_id, subject_id) DO UPDATE SET stars = excluded.stars, body = excluded.body, created_at = now()`
}

export const allReviews = () => sql<{ id: number; student_id: number; student: string; subject: string; stars: number; body: string | null; created_at: Date; hidden: boolean }[]>`
  SELECT r.id, u.id AS student_id, u.full_name AS student, s.name AS subject, r.stars, r.body, r.created_at, r.hidden_by IS NOT NULL AS hidden
  FROM reviews r JOIN users u ON u.id = r.student_id JOIN subjects s ON s.id = r.subject_id ORDER BY r.id DESC LIMIT 300`
export const setHidden = (id: number, on: boolean, by: number) => tx(async (t) => {
  const r = await t`UPDATE reviews SET hidden_by = ${on ? by : null} WHERE id = ${id}`
  if (!r.count) throw notFound()
  await audit(t, by, on ? 'review.hide' : 'review.show', 'reviews', id)
})
