import { sql } from '@/lib/db'
import type { User } from '@/modules/auth'
import { ensureLessonExams } from '@/modules/exams/catalog'
import { markFileOpened, markStudied, startAttempt, submitAttempt } from '@/modules/exams/attempts'

let n = 0
const uid = () => ++n + (process.pid % 1000) * 1000
const phone = () => '+2010' + String(uid()).padStart(8, '0')

export async function user(role: 'student' | 'teacher' | 'staff'): Promise<User> {
  const [u] = await sql<User[]>`INSERT INTO users (role, full_name, phone) VALUES (${role}, ${role + ' ' + uid()}, ${phone()}) RETURNING *`
  const [d] = await sql`INSERT INTO devices (user_id, token_hash, label) VALUES (${u.id}, ${Buffer.from(String(uid()))}, 'test') RETURNING id`
  return { ...u, device_id: d.id }
}

/** دفعة فيها مادة، ومدرسين، وشابتر، و3 دروس */
export async function world(opts: { easy?: number; hard?: number; section?: string } = {}) {
  await sql`UPDATE cohorts SET is_current = false`
  const today = sql`(now() AT TIME ZONE 'Africa/Cairo')::date`
  const [cohort] = await sql`INSERT INTO cohorts (name, starts_on, ends_on, second_due_on, is_current, price_piastres) VALUES ('t', ${today} - 30, ${today} + 100, ${today} + 14, true, 1000000) RETURNING *`
  const staff = await user('staff')
  const [t1, t2] = [await user('teacher'), await user('teacher')]
  const code = 'S' + uid()
  const [subject] = await sql`INSERT INTO subjects (code, name, section, sort) VALUES (${code}, 'Biology', ${opts.section ?? 'biology'}, 1) RETURNING *`
  await sql`INSERT INTO subject_teachers VALUES (${cohort.id}, ${subject.id}, ${t1.id}), (${cohort.id}, ${subject.id}, ${t2.id})`
  const [chapter] = await sql`INSERT INTO chapters (subject_id, code, title, sort) VALUES (${subject.id}, ${code + '-01'}, 'chapter', 1) RETURNING *`
  const lessons: { id: number; code: string }[] = []
  for (let i = 1; i <= 3; i++) {
    const [l] = await sql<{ id: number; code: string }[]>`INSERT INTO lessons (chapter_id, code, title, sort) VALUES (${chapter.id}, ${`${code}-01-0${i}`}, ${'lessons ' + i}, ${i}) RETURNING *`
    lessons.push(l)
    await questions(l.id, 'easy', opts.easy ?? 15)
    await questions(l.id, 'hard', opts.hard ?? 30)
  }
  return { cohort: cohort as unknown as import('@/modules/enrollment').Cohort, staff, t1, t2, subject, chapter, lessons }
}

/** الاختيار الأول هو الصح دايمًا، ونصه right */
export async function questions(lessonId: number, level: 'easy' | 'hard', count: number, pool = 'practice') {
  await sql.begin(async (t) => {
    for (let i = 0; i < count; i++) {
      const [tp] = pool === 'practice' ? await t`INSERT INTO topics (lesson_id, name) VALUES (${lessonId}, ${'topic ' + (i % 3)}) ON CONFLICT (lesson_id, name) DO UPDATE SET name = excluded.name RETURNING id` : [{ id: null }]
      const [q] = await t`INSERT INTO questions (code, lesson_id, topic_id, level, pool, source, stem, explanation) VALUES (${'Q' + uid()}, ${lessonId}, ${tp.id}, ${level}, ${pool}, 'SECRET_SOURCE', 'stem', 'SECRET_EXPLANATION') RETURNING id`
      await t`INSERT INTO question_options (question_id, position, body, is_correct) SELECT ${q.id}, i, CASE i WHEN 1 THEN 'right' ELSE 'wrong ' || i END, i = 1 FROM generate_series(1, 5) i`
    }
  })
}

export type World = Awaited<ReturnType<typeof world>>

export async function student(w: World, teacher = w.t1) {
  const s = await user('student')
  const [e] = await sql`INSERT INTO enrollments (student_id, cohort_id, status, activated_at) VALUES (${s.id}, ${w.cohort.id}, 'active', now() - interval '20 days') RETURNING id`
  await sql`INSERT INTO primary_teachers (enrollment_id, subject_id, teacher_id, created_by, starts_at) VALUES (${e.id}, ${w.subject.id}, ${teacher.id}, ${s.id}, now() - interval '20 days')`
  return { ...s, enrollment: e.id as number }
}

/** حصة خلصت، وامتحاناتها اتفتحت */
export async function taught(w: World, lesson = 0, teacher = w.t1, hoursAgo = 1) {
  const [s] = await sql<{ id: number }[]>`INSERT INTO class_sessions (cohort_id, subject_id, lesson_id, teacher_id, status, scheduled_start, scheduled_end, started_at, ended_at)
    VALUES (${w.cohort.id}, ${w.subject.id}, ${w.lessons[lesson].id}, ${teacher.id}, 'ended', now(), now() + interval '2 hours', now() - ${hoursAgo + 2} * interval '1 hour', now() - ${hoursAgo} * interval '1 hour') RETURNING id`
  await sql.begin((t) => ensureLessonExams(t, w.cohort.id, w.lessons[lesson].id))
  return s.id
}

export const examId = async (w: World, kind: string, lesson = 0) => (await sql`SELECT id FROM exams WHERE cohort_id = ${w.cohort.id} AND kind = ${kind} AND (lesson_id = ${w.lessons[lesson].id} OR lesson_id IS NULL)`)[0].id as number

/** بيجاوب: أول right صح، وبعدهم wrong غلط، والباقي فاضي. وبيسلم */
export async function solve(studentId: number, exam: number, right: number, wrong = 0) {
  const id = await startAttempt(studentId, exam)
  await sql`UPDATE attempt_items i SET client_seq = 1, chosen_option_id = (SELECT o.id FROM question_options o WHERE o.question_id = i.question_id AND o.position = CASE WHEN i.position <= ${right} THEN 1 ELSE 2 END)
    WHERE attempt_id = ${id} AND position <= ${right + wrong}`
  await submitAttempt(studentId, id)
  return (await sql`SELECT * FROM attempts WHERE id = ${id}`)[0] as unknown as import('@/modules/exams/attempts').Attempt
}

export async function study(s: { id: number; enrollment: number }, lessonId: number) {
  await markFileOpened(s.enrollment, lessonId)
  await markStudied(s.id, lessonId)
}
