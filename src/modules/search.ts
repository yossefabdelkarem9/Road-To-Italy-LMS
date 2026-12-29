import { sql } from '@/lib/db'
import { clock, dateTime } from '@/lib/format'
import type { User } from './auth'
import { currentCohort, openEnrollment } from './enrollment'

export type Hit = { title: string; sub: string; href: string }
export type Group = { name: string; items: Hit[] }
const LIMIT = 6

/** بحث حسب الدور. كل دور بيدور في اللي مسموحله يفتحه بس */
export async function search(user: User, typed: string): Promise<Group[]> {
  const q = typed.trim().slice(0, 80)
  if (q.length < 2) return []
  const like = `%${q.replace(/[\\%_]/g, '\\$&')}%`
  const cohortId = user.role === 'student' ? (await openEnrollment(user.id)).cohort_id : (await currentCohort()).id
  const lessons = (href: (id: number) => string) => sql<{ id: number; title: string; chapter: string; subject: string }[]>`
    SELECT l.id, l.title, c.title AS chapter, s.name AS subject FROM lessons l JOIN chapters c ON c.id = l.chapter_id JOIN subjects s ON s.id = c.subject_id
    WHERE (l.title ILIKE ${like} OR c.title ILIKE ${like} OR l.code ILIKE ${like}) ${user.role === 'teacher' ? sql`AND s.id IN (SELECT subject_id FROM subject_teachers WHERE teacher_id = ${user.id} AND cohort_id = ${cohortId})` : sql``}
    ORDER BY l.title ILIKE ${like} DESC, s.sort, c.sort, l.sort LIMIT ${LIMIT}`.then((r) => r.map((x) => ({ title: x.title, sub: `${x.subject}, ${x.chapter}`, href: href(x.id) })))
  const classes = () => sql<{ id: number; lesson: string; teacher: string; at: Date }[]>`
    SELECT cs.id, l.title AS lesson, u.full_name AS teacher, cs.scheduled_start AS at FROM class_sessions cs JOIN lessons l ON l.id = cs.lesson_id JOIN users u ON u.id = cs.teacher_id
    WHERE cs.cohort_id = ${cohortId} AND cs.status <> 'cancelled' AND (l.title ILIKE ${like} OR u.full_name ILIKE ${like}) ${user.role === 'teacher' ? sql`AND cs.subject_id IN (SELECT subject_id FROM subject_teachers WHERE teacher_id = ${user.id} AND cohort_id = ${cohortId})` : sql``}
    ORDER BY cs.scheduled_start DESC LIMIT ${LIMIT}`.then((r) => r.map((x) => ({ title: x.lesson, sub: `${x.teacher}, ${dateTime(x.at)}`, href: `${user.role === 'student' ? '' : `/${user.role}`}/sessions/${x.id}` })))

  let groups: [string, Promise<Hit[]>][]
  if (user.role === 'student') groups = [
    ['Courses', sql<{ code: string; name: string }[]>`SELECT code, name FROM subjects WHERE name ILIKE ${like} ORDER BY sort LIMIT ${LIMIT}`.then((r) => r.map((x) => ({ title: x.name, sub: 'Course', href: `/subjects/${x.code}` })))],
    ['Lessons', lessons((id) => `/lessons/${id}`)], ['Classes', classes()],
    ['Your notes', sql<{ lesson_id: number; session_id: number | null; body: string; lesson: string; at_seconds: number | null }[]>`SELECT n.lesson_id, n.session_id, n.body, l.title AS lesson, n.at_seconds FROM notes n JOIN lessons l ON l.id = n.lesson_id
      WHERE n.user_id = ${user.id} AND n.body ILIKE ${like} ORDER BY n.id DESC LIMIT ${LIMIT}`.then((r) => r.map((x) => ({ title: x.body.slice(0, 90), sub: x.at_seconds === null ? x.lesson : `${x.lesson}, ${clock(x.at_seconds)}`, href: x.session_id ? `/sessions/${x.session_id}` : `/lessons/${x.lesson_id}` })))],
  ]
  else if (user.role === 'teacher') groups = [
    ['Your students', sql<{ id: number; full_name: string }[]>`SELECT DISTINCT u.id, u.full_name FROM users u JOIN enrollments e ON e.student_id = u.id JOIN primary_teachers p ON p.enrollment_id = e.id AND p.ends_at IS NULL
      WHERE p.teacher_id = ${user.id} AND e.cohort_id = ${cohortId} AND e.status = 'active' AND u.full_name ILIKE ${like} ORDER BY u.full_name LIMIT ${LIMIT}`.then((r) => r.map((x) => ({ title: x.full_name, sub: 'Student', href: `/teacher/students/${x.id}` })))],
    ['Classes', classes()],
    ['Student questions', sql<{ id: number; body: string; student: string }[]>`SELECT q.id, q.body, u.full_name AS student FROM qa_questions q JOIN users u ON u.id = q.student_id WHERE q.assigned_teacher_id = ${user.id} AND q.body ILIKE ${like}
      AND NOT EXISTS (SELECT 1 FROM qa_hidden h WHERE h.question_id = q.id) ORDER BY q.id DESC LIMIT ${LIMIT}`.then((r) => r.map((x) => ({ title: x.body.slice(0, 90), sub: x.student, href: `/teacher/questions/${x.id}` })))],
  ]
  else groups = [
    // 010... بيتخزن +2010...
    ['Students', sql<{ id: number; full_name: string; phone: string }[]>`SELECT id, full_name, phone FROM users WHERE role = 'student' AND (full_name ILIKE ${like} OR phone LIKE ${like} OR email ILIKE ${like}) ORDER BY full_name LIMIT ${LIMIT}`.then((r) => r.map((x) => ({ title: x.full_name, sub: x.phone, href: `/staff/students/${x.id}` })))],
    ['Teachers and admins', sql<{ id: number; full_name: string; role: string }[]>`SELECT id, full_name, role FROM users WHERE role <> 'student' AND (full_name ILIKE ${like} OR email ILIKE ${like}) ORDER BY full_name LIMIT ${LIMIT}`.then((r) => r.map((x) => ({ title: x.full_name, sub: x.role === 'teacher' ? 'Teacher' : 'Admin', href: '/staff/team' })))],
    ['Classes', classes()], ['Lessons in the question bank', lessons((id) => `/staff/questions?lesson=${id}`)],
    ['Questions', sql<{ id: number; code: string; stem: string }[]>`SELECT id, code, stem FROM questions WHERE retired_at IS NULL AND (code ILIKE ${like} OR stem ILIKE ${like}) ORDER BY code ILIKE ${like} DESC, id LIMIT ${LIMIT}`.then((r) => r.map((x) => ({ title: x.code, sub: x.stem.slice(0, 90), href: `/staff/questions/${x.id}` })))],
    ['Exams', sql<{ id: number; title: string }[]>`SELECT id, title FROM exams WHERE cohort_id = ${cohortId} AND title ILIKE ${like} AND lesson_id IS NULL ORDER BY id DESC LIMIT ${LIMIT}`.then((r) => r.map((x) => ({ title: x.title, sub: 'Exam', href: `/staff/exams/${x.id}` })))],
  ]
  return (await Promise.all(groups.map(async ([name, items]) => ({ name, items: await items })))).filter((g) => g.items.length)
}
