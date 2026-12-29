import { sql } from '@/lib/db'

export type Course = {
  id: number; code: string; name_ar: string; section: string | null; summary: string | null; outcomes: string | null
  teachers: { id: number; name: string }[]
  chapters: { id: number; title: string; lessons: { id: number; title: string }[] }[]
}
/** اللي الزائر بيشوفه قبل التسجيل: من غير مواعيد ولا ملفات ولا أسئلة */
export const courses = (cohortId: number, code?: string) => sql<Course[]>`
  SELECT s.id, s.code, s.name_ar, s.section, s.summary, s.outcomes,
    coalesce((SELECT json_agg(json_build_object('id', u.id, 'name', u.full_name) ORDER BY u.id) FROM subject_teachers t JOIN users u ON u.id = t.teacher_id
      WHERE t.subject_id = s.id AND t.cohort_id = ${cohortId} AND u.disabled_at IS NULL), '[]') AS teachers,
    coalesce((SELECT json_agg(json_build_object('id', c.id, 'title', c.title, 'lessons', coalesce((SELECT json_agg(json_build_object('id', l.id, 'title', l.title) ORDER BY l.sort, l.id) FROM lessons l WHERE l.chapter_id = c.id), '[]')) ORDER BY c.sort, c.id)
      FROM chapters c WHERE c.subject_id = s.id), '[]') AS chapters
  FROM subjects s WHERE true ${code ? sql`AND s.code = ${code}` : sql``} ORDER BY s.sort, s.id`

export const lessonCount = (c: Course) => c.chapters.reduce((n, x) => n + x.lessons.length, 0)
