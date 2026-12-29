import { sql, tx } from '@/lib/db'
import { invalid, notFound } from '@/lib/errors'
import { audit } from './audit'
import type { User } from './auth'
import { notify } from './notifications'

export type Announcement = { id: number; title: string; body: string; pinned: boolean; created_at: Date; author_id: number; author: string; subject: string | null }

/** الطالب بيشوف كل إعلانات الدفعة، لأن الاشتراك فيه كل المواد. المدرس بيشوف العام ومواده */
export const announcements = (cohortId: number, o: { teacherId?: number; limit?: number } = {}) => sql<Announcement[]>`
  SELECT a.id, a.title, a.body, a.pinned, a.created_at, a.author_id, u.full_name AS author, s.name AS subject
  FROM announcements a JOIN users u ON u.id = a.author_id LEFT JOIN subjects s ON s.id = a.subject_id
  WHERE a.cohort_id = ${cohortId} AND a.removed_at IS NULL
    ${o.teacherId ? sql`AND (a.subject_id IS NULL OR a.author_id = ${o.teacherId} OR EXISTS (SELECT 1 FROM subject_teachers t WHERE t.subject_id = a.subject_id AND t.cohort_id = a.cohort_id AND t.teacher_id = ${o.teacherId}))` : sql``}
  ORDER BY a.pinned DESC, a.id DESC LIMIT ${o.limit ?? 100}`

export const teacherSubjects = (teacherId: number, cohortId: number) => sql<{ id: number; name: string }[]>`
  SELECT s.id, s.name FROM subjects s JOIN subject_teachers t ON t.subject_id = s.id WHERE t.teacher_id = ${teacherId} AND t.cohort_id = ${cohortId} ORDER BY s.sort`

export const publish = (i: { cohort_id: number; subject_id: number | null; title: string; body: string; pinned: boolean }, by: User) => tx(async (t) => {
  if (by.role === 'teacher') {
    const [own] = i.subject_id ? await t`SELECT 1 FROM subject_teachers WHERE subject_id = ${i.subject_id} AND cohort_id = ${i.cohort_id} AND teacher_id = ${by.id}` : []
    if (!own) throw invalid('Choose one of your own courses.')
  } else if (by.role !== 'staff') throw notFound()
  const [a] = await t<{ id: number }[]>`INSERT INTO announcements ${t({ ...i, author_id: by.id })} RETURNING id`
  const to = await t<{ id: number; role: string }[]>`SELECT u.id, u.role FROM users u WHERE u.disabled_at IS NULL AND u.id <> ${by.id} AND (EXISTS (SELECT 1 FROM enrollments e WHERE e.student_id = u.id AND e.cohort_id = ${i.cohort_id} AND e.status = 'active')
    OR EXISTS (SELECT 1 FROM subject_teachers s WHERE s.teacher_id = u.id AND s.cohort_id = ${i.cohort_id} ${i.subject_id ? sql`AND s.subject_id = ${i.subject_id}` : sql``}))`
  for (const [role, href] of [['student', '/announcements'], ['teacher', '/teacher/announcements']])
    await notify(to.filter((u) => u.role === role).map((u) => u.id), 'announcement', `announcement:${a.id}`, { title: i.title, body: i.body.slice(0, 200), href }, t)
  await audit(t, by.id, 'announcement.publish', 'announcements', a.id)
  return a.id
})

/** المدرس بيعدل اللي كتبه بس */
const own = (by: User) => by.role === 'staff' ? sql`` : sql`AND author_id = ${by.id}`
export async function setPinned(id: number, on: boolean, by: User) {
  const r = await sql`UPDATE announcements SET pinned = ${on} WHERE id = ${id} AND removed_at IS NULL ${own(by)}`
  if (!r.count) throw notFound()
}
export const remove = (id: number, by: User) => tx(async (t) => {
  const r = await t`UPDATE announcements SET removed_at = now() WHERE id = ${id} AND removed_at IS NULL ${own(by)}`
  if (!r.count) throw notFound()
  await t`DELETE FROM notifications WHERE dedupe_key = ${`announcement:${id}`} AND read_at IS NULL`
  await audit(t, by.id, 'announcement.remove', 'announcements', id)
})
