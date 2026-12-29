import { sql } from '@/lib/db'
import type { User } from './auth'

export type Start = { label: string; note: string; href: string; done: boolean }[]
type Flags = Record<string, boolean>
const flags = async (q: ReturnType<typeof sql>) => (await q)[0] as unknown as Flags

/** أول خطوات كل دور. كلها محسوبة من البيانات. null = خلصت أو المستخدم قفلها */
export async function gettingStarted(user: User, cohortId: number): Promise<Start | null> {
  const [me] = await sql<{ hidden: boolean }[]>`SELECT guide_hidden_at IS NOT NULL AS hidden FROM users WHERE id = ${user.id}`
  if (me.hidden) return null
  let list: Start
  if (user.role === 'student') {
    const f = await flags(sql`SELECT EXISTS (SELECT 1 FROM attendance WHERE student_id = ${user.id}) OR EXISTS (SELECT 1 FROM playback_grants WHERE user_id = ${user.id}) AS class,
      EXISTS (SELECT 1 FROM attempts WHERE student_id = ${user.id} AND finished_at IS NOT NULL) AS quiz, EXISTS (SELECT 1 FROM lesson_progress p JOIN enrollments e ON e.id = p.enrollment_id WHERE e.student_id = ${user.id} AND p.studied_at IS NOT NULL) AS file,
      EXISTS (SELECT 1 FROM notes WHERE user_id = ${user.id}) OR EXISTS (SELECT 1 FROM qa_questions WHERE student_id = ${user.id}) AS note, EXISTS (SELECT 1 FROM tasks WHERE user_id = ${user.id}) AS task`)
    list = [
      { label: 'Attend a class or watch a recording', note: 'Upcoming classes are in your calendar', href: '/calendar', done: f.class },
      { label: 'Finish your first quick quiz', note: 'It opens on the lesson page when the class ends', href: '/subjects', done: f.quiz },
      { label: 'Study a lesson file', note: 'Marking it as studied opens the hard quiz', href: '/subjects', done: f.file },
      { label: 'Write a note or ask your teacher', note: 'Both are next to the video on every class page', href: '/subjects', done: f.note },
      { label: 'Add a task to your study plan', note: 'It sits next to your classes and deadlines', href: '/plan', done: f.task },
    ]
  } else if (user.role === 'teacher') {
    const f = await flags(sql`SELECT EXISTS (SELECT 1 FROM users WHERE id = ${user.id} AND headline IS NOT NULL AND bio IS NOT NULL) AS profile, EXISTS (SELECT 1 FROM class_sessions WHERE teacher_id = ${user.id} AND cohort_id = ${cohortId} AND status = 'ended') AS class,
      EXISTS (SELECT 1 FROM qa_replies WHERE author_id = ${user.id}) AS reply, EXISTS (SELECT 1 FROM announcements WHERE author_id = ${user.id}) AS news`)
    list = [
      { label: 'Write your profile', note: 'Students read it when they choose a teacher', href: '/teacher/profile', done: f.profile },
      { label: 'Teach your first class', note: 'See the time and open the class page', href: '/teacher/sessions', done: f.class },
      { label: 'Reply to a student question', note: 'Each question shows its reply deadline', href: '/teacher/questions', done: f.reply },
      { label: 'Post an announcement', note: 'It reaches every student in your course', href: '/teacher/announcements', done: f.news },
    ]
  } else {
    const f = await flags(sql`SELECT EXISTS (SELECT 1 FROM subject_teachers WHERE cohort_id = ${cohortId}) AS teachers, EXISTS (SELECT 1 FROM lessons) AS lessons, EXISTS (SELECT 1 FROM questions) AS questions,
      EXISTS (SELECT 1 FROM class_sessions WHERE cohort_id = ${cohortId}) AS classes, EXISTS (SELECT 1 FROM enrollments WHERE cohort_id = ${cohortId} AND status = 'active') AS students, EXISTS (SELECT 1 FROM contact WHERE whatsapp IS NOT NULL OR email IS NOT NULL) AS contact`)
    list = [
      { label: 'Add chapters and lessons', note: 'Everything else hangs on the curriculum', href: '/staff/curriculum', done: f.lessons },
      { label: 'Add teachers to their courses', note: 'A course without a teacher is hidden at sign-up', href: '/staff/team', done: f.teachers },
      { label: 'Upload questions', note: 'One Excel file, checked before it is saved', href: '/staff/questions/import', done: f.questions },
      { label: 'Schedule the first classes', note: 'With the YouTube live link', href: '/staff/sessions', done: f.classes },
      { label: 'Activate a student', note: 'Record the first payment and the account opens', href: '/staff/students?access=pending', done: f.students },
      { label: 'Add the team’s contact details', note: 'Visitors and students see a WhatsApp button', href: '/staff/settings?tab=contact', done: f.contact },
    ]
  }
  return list.every((x) => x.done) ? null : list
}
export const hideGuide = (userId: number) => sql`UPDATE users SET guide_hidden_at = now() WHERE id = ${userId}`
