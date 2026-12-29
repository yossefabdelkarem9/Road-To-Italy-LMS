import { sql, tx } from '@/lib/db'
import { invalid, notFound } from '@/lib/errors'
import { audit } from './audit'
import type { User } from './auth'
import { notify, notifyStaff } from './notifications'
import { visibleSession } from './sessions'

export type Reply = { id: number; author_id: number; author: string; role: string; body: string; image_key: string | null; replied_at: string; hidden: boolean }
export type Question = {
  id: number; session_id: number; student_id: number; student: string; assigned_teacher_id: number; teacher: string; lesson: string; subject: string
  body: string; image_key: string | null; asked_at: Date; due_at: Date; first_reply_at: Date | null; is_late: boolean; hidden: boolean; replies: Reply[]
}
const SELECT = () => sql`SELECT q.*, st.full_name AS student, tc.full_name AS teacher, l.title AS lesson, s.name AS subject, r.first_reply_at, r.is_late,
    EXISTS (SELECT 1 FROM qa_hidden h WHERE h.question_id = q.id) AS hidden,
    coalesce((SELECT json_agg(json_build_object('id', a.id, 'author_id', a.author_id, 'author', u.full_name, 'role', u.role, 'body', a.body, 'image_key', a.image_key, 'replied_at', a.replied_at,
      'hidden', EXISTS (SELECT 1 FROM qa_hidden h WHERE h.reply_id = a.id)) ORDER BY a.id) FROM qa_replies a JOIN users u ON u.id = a.author_id WHERE a.question_id = q.id), '[]') AS replies
  FROM qa_questions q JOIN users st ON st.id = q.student_id JOIN users tc ON tc.id = q.assigned_teacher_id JOIN class_sessions cs ON cs.id = q.session_id
  JOIN lessons l ON l.id = cs.lesson_id JOIN subjects s ON s.id = cs.subject_id JOIN qa_response_times r ON r.question_id = q.id`

/** تحت الحصة. الطالب مش بيوصله اسم زميله ولا المخفي */
export async function sessionQuestions(sessionId: number, viewer: User) {
  const rows = await sql<Question[]>`${SELECT()} WHERE q.session_id = ${sessionId} ORDER BY q.id DESC`
  if (viewer.role !== 'student') return rows
  return rows.filter((q) => !q.hidden).map((q) => ({ ...q, student: q.student_id === viewer.id ? 'Your question' : 'A student', student_id: q.student_id === viewer.id ? viewer.id : 0, replies: q.replies.filter((r) => !r.hidden) }))
}

export const teacherQuestions = (teacherId: number, open: boolean) => sql<Question[]>`${SELECT()} WHERE q.assigned_teacher_id = ${teacherId}
  AND r.first_reply_at IS ${open ? sql`NULL` : sql`NOT NULL`} AND NOT EXISTS (SELECT 1 FROM qa_hidden h WHERE h.question_id = q.id) ORDER BY ${open ? sql`q.due_at` : sql`q.id DESC`} LIMIT 100`
export const overdueQuestions = () => sql<Question[]>`${SELECT()} WHERE r.first_reply_at IS NULL AND q.due_at < now() AND NOT EXISTS (SELECT 1 FROM qa_hidden h WHERE h.question_id = q.id) ORDER BY q.due_at`

export async function ask(sessionId: number, user: User, body: string, imageKey: string | null) {
  const s = await visibleSession(sessionId, user)
  if (body.length < 3 && !imageKey) throw invalid('Write your question.')
  if (body.length > 4000) throw invalid('The question is too long.')
  await tx(async (t) => {
    const [{ n }] = await t<{ n: number }[]>`SELECT count(*)::int AS n FROM qa_questions WHERE student_id = ${user.id} AND asked_at > now() - interval '1 hour'`
    if (n >= 20) throw invalid('Too many questions in one hour. Wait a little.')
    const [p] = await t<{ teacher_id: number }[]>`SELECT p.teacher_id FROM primary_teachers p JOIN enrollments e ON e.id = p.enrollment_id
      WHERE e.student_id = ${user.id} AND e.cohort_id = ${s.cohort_id} AND p.subject_id = ${s.subject_id} AND p.ends_at IS NULL`
    const teacher = p?.teacher_id ?? s.teacher_id
    const [q] = await t<{ id: number }[]>`INSERT INTO qa_questions (session_id, student_id, assigned_teacher_id, body, image_key, due_at)
      VALUES (${sessionId}, ${user.id}, ${teacher}, ${body}, ${imageKey}, now() + (SELECT qa_hours FROM cohorts WHERE id = ${s.cohort_id}) * interval '1 hour') RETURNING id`
    await notify([teacher], 'qa_new', `qa-${q.id}`, { title: `New question on “${s.lesson}”`, body: body.slice(0, 300), href: `/teacher/questions/${q.id}` }, t)
  })
}

export async function getQuestionFor(id: number, user: User) {
  const [q] = await sql<Question[]>`${SELECT()} WHERE q.id = ${id}`
  if (!q || (user.role === 'teacher' && q.assigned_teacher_id !== user.id) || user.role === 'student') throw notFound()
  return q
}

/** المدرس يرد على أسئلته بس. رد الفريق بيظهر للطلبة ومش بيوقف ساعة المدرس */
export async function reply(questionId: number, user: User, body: string, imageKey: string | null) {
  const q = await getQuestionFor(questionId, user)
  if (body.length < 1 && !imageKey) throw invalid('Write a reply.')
  if (body.length > 8000) throw invalid('The reply is too long.')
  await tx(async (t) => {
    const [r] = await t<{ id: number }[]>`INSERT INTO qa_replies (question_id, author_id, body, image_key) VALUES (${questionId}, ${user.id}, ${body}, ${imageKey}) RETURNING id`
    await notify([q.student_id], 'qa_reply', `reply-${r.id}`, { title: `You have a reply to your question in “${q.lesson}”`, href: `/sessions/${q.session_id}#q${q.id}` }, t)
  })
}

export const hide = (target: { question?: number; reply?: number }, reason: string, by: number) => tx(async (t) => {
  if (!reason) throw invalid('Write a reason for hiding it.')
  await t`INSERT INTO qa_hidden (question_id, reply_id, hidden_by, reason) VALUES (${target.question ?? null}, ${target.reply ?? null}, ${by}, ${reason}) ON CONFLICT DO NOTHING`
  await audit(t, by, 'qa.hide', target.question ? 'qa_questions' : 'qa_replies', target.question ?? target.reply ?? null, { reason })
})

export async function alertOverdue() {
  for (const q of await overdueQuestions())
    await notifyStaff('qa_overdue', `overdue-qa-${q.id}`, { title: `A question passed its reply time: ${q.teacher}`, body: q.body.slice(0, 300), href: `/staff/sessions/${q.session_id}#q${q.id}` })
}

export const responseStats = (cohortId: number, teacherId?: number) => sql<{ teacher_id: number; teacher: string; total: number; answered: number; late: number; avg_minutes: number | null }[]>`
  SELECT u.id AS teacher_id, u.full_name AS teacher, count(*)::int AS total, count(r.first_reply_at)::int AS answered, count(*) FILTER (WHERE r.is_late)::int AS late,
    round(extract(epoch FROM avg(r.response_time)) / 60)::int AS avg_minutes
  FROM qa_response_times r JOIN qa_questions q ON q.id = r.question_id JOIN class_sessions cs ON cs.id = q.session_id JOIN users u ON u.id = r.assigned_teacher_id
  WHERE cs.cohort_id = ${cohortId} ${teacherId ? sql`AND u.id = ${teacherId}` : sql``} AND NOT EXISTS (SELECT 1 FROM qa_hidden h WHERE h.question_id = q.id) GROUP BY u.id ORDER BY late DESC, u.full_name`
