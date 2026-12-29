import { sql, tx } from '@/lib/db'
import { invalid, notFound } from '@/lib/errors'
import { audit } from './audit'
import { ensureChapterExams } from './exams/catalog'

export type Subject = { id: number; code: string; name: string; section: string | null; sort: number; summary: string | null; outcomes: string | null }
export const listSubjects = () => sql<Subject[]>`SELECT * FROM subjects ORDER BY sort, id`

export type Tree = { id: number; code: string; title: string; sort: number; checkpoint: boolean; lessons: { id: number; code: string; title: string; sort: number; files: number }[] }[]
export const curriculumTree = (subjectId: number, cohortId: number) => sql<Tree>`
  SELECT c.id, c.code, c.title, c.sort, c.checkpoint, coalesce((
    SELECT json_agg(json_build_object('id', l.id, 'code', l.code, 'title', l.title, 'sort', l.sort,
      'files', (SELECT count(*) FROM study_files f WHERE f.lesson_id = l.id AND f.cohort_id = ${cohortId} AND f.removed_at IS NULL)) ORDER BY l.sort, l.id)
    FROM lessons l WHERE l.chapter_id = c.id), '[]') AS lessons
  FROM chapters c WHERE c.subject_id = ${subjectId} ORDER BY c.sort, c.id`

const CODE = /^[A-Z0-9]+(-[A-Z0-9]+)*$/
function cleanCode(code: string) {
  const c = code.trim().toUpperCase()
  if (!CODE.test(c)) throw invalid('Use English letters, numbers and dashes for the code, like BIO-01.')
  return c
}
/** تعارض UNIQUE ← رسالة مفهومة */
async function unique<T>(p: Promise<T>): Promise<T> {
  return p.catch((e) => { throw e?.code === '23505' ? invalid('This code is already used.') : e })
}

export const saveSubject = (i: { id?: number; code: string; name: string; section: string | null; summary?: string | null; outcomes?: string | null }, by: number) => tx(async (t) => {
  const code = cleanCode(i.code)
  const [r] = await unique(i.id
    ? t`UPDATE subjects SET code = ${code}, name = ${i.name}, section = ${i.section}::exam_section, summary = ${i.summary ?? null}, outcomes = ${i.outcomes ?? null} WHERE id = ${i.id} RETURNING id`
    : t`INSERT INTO subjects (code, name, section, summary, outcomes, sort) VALUES (${code}, ${i.name}, ${i.section}::exam_section, ${i.summary ?? null}, ${i.outcomes ?? null}, (SELECT coalesce(max(sort), 0) + 1 FROM subjects)) RETURNING id`)
  if (!r) throw notFound()
  await audit(t, by, 'subject.save', 'subjects', r.id)
})

export const saveChapter = (i: { id?: number; subject_id: number; code: string; title: string }) => unique((async () => {
  const code = cleanCode(i.code)
  if (i.id) await sql`UPDATE chapters SET code = ${code}, title = ${i.title} WHERE id = ${i.id}`
  else await sql`INSERT INTO chapters (subject_id, code, title, sort) VALUES (${i.subject_id}, ${code}, ${i.title},
    (SELECT coalesce(max(sort), 0) + 1 FROM chapters WHERE subject_id = ${i.subject_id}))`
})())

/** يحط أو يشيل الامتحان التراكمي بعد الشابتر. لو حد دخله خلاص، الامتحان بيفضل */
export const setCheckpoint = (chapterId: number, on: boolean, cohortId: number, by: number) => tx(async (t) => {
  const [c] = await t`UPDATE chapters SET checkpoint = ${on} WHERE id = ${chapterId} RETURNING id`
  if (!c) throw notFound()
  if (on) await ensureChapterExams(t, cohortId)
  else await t`DELETE FROM exams e WHERE e.kind = 'checkpoint' AND e.chapter_id = ${chapterId} AND NOT EXISTS (SELECT 1 FROM attempts a WHERE a.exam_id = e.id)`
  await audit(t, by, on ? 'checkpoint.add' : 'checkpoint.remove', 'chapters', chapterId)
})

export const saveLesson = (i: { id?: number; chapter_id: number; code: string; title: string }) => unique((async () => {
  const code = cleanCode(i.code)
  if (i.id) await sql`UPDATE lessons SET code = ${code}, title = ${i.title} WHERE id = ${i.id}`
  else await sql`INSERT INTO lessons (chapter_id, code, title, sort) VALUES (${i.chapter_id}, ${code}, ${i.title},
    (SELECT coalesce(max(sort), 0) + 1 FROM lessons WHERE chapter_id = ${i.chapter_id}))`
})())

export async function setSubjectTeacher(cohortId: number, subjectId: number, teacherId: number, on: boolean, by: number) {
  await tx(async (t) => {
    const [u] = await t`SELECT 1 FROM users WHERE id = ${teacherId} AND role = 'teacher'`
    if (!u) throw notFound()
    if (on) await t`INSERT INTO subject_teachers VALUES (${cohortId}, ${subjectId}, ${teacherId}) ON CONFLICT DO NOTHING`
    else {
      const [used] = await t`SELECT 1 FROM primary_teachers p JOIN enrollments e ON e.id = p.enrollment_id
        WHERE e.cohort_id = ${cohortId} AND p.subject_id = ${subjectId} AND p.teacher_id = ${teacherId} AND p.ends_at IS NULL
        UNION ALL SELECT 1 FROM class_sessions WHERE cohort_id = ${cohortId} AND subject_id = ${subjectId} AND teacher_id = ${teacherId} LIMIT 1`
      if (used) throw invalid('This teacher has students or classes in this subject. Move them first.')
      await t`DELETE FROM subject_teachers WHERE cohort_id = ${cohortId} AND subject_id = ${subjectId} AND teacher_id = ${teacherId}`
    }
    await audit(t, by, on ? 'subject.teacher.add' : 'subject.teacher.remove', 'subjects', subjectId, { teacher: teacherId })
  })
}

export const lessonFiles = (lessonId: number, cohortId: number) => sql<{ id: number; title: string; uploaded_at: Date }[]>`
  SELECT id, title, uploaded_at FROM study_files WHERE lesson_id = ${lessonId} AND cohort_id = ${cohortId} AND removed_at IS NULL ORDER BY id`

export const addFile = (i: { cohort_id: number; lesson_id: number; title: string; key: string }, by: number) =>
  sql`INSERT INTO study_files (cohort_id, lesson_id, title, storage_key, uploaded_by) VALUES (${i.cohort_id}, ${i.lesson_id}, ${i.title}, ${i.key}, ${by})`

export const removeFile = (id: number) => sql`UPDATE study_files SET removed_at = now() WHERE id = ${id}`
