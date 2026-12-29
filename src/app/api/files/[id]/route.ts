import { api } from '@/lib/api'
import { sql } from '@/lib/db'
import { AppError, notFound } from '@/lib/errors'
import { load } from '@/lib/storage'
import { openEnrollment } from '@/modules/enrollment'
import { markFileOpened } from '@/modules/exams/attempts'
import { lessonStates } from '@/modules/exams/journey'

/** ملف المذاكرة. الطالب بيعدي على شروط الفتح كل مرة، وأول فتح بيتسجل */
export const GET = api(async (user, id) => {
  const [f] = await sql<{ title: string; storage_key: string; lesson_id: number; cohort_id: number }[]>`SELECT * FROM study_files WHERE id = ${id} AND removed_at IS NULL`
  if (!f) throw notFound()
  if (user.role === 'student') {
    const e = await openEnrollment(user.id)
    if (e.cohort_id !== f.cohort_id) throw notFound()
    const [l] = await lessonStates(user.id, e.cohort_id, { lessonId: f.lesson_id })
    if (l.simple.finished === 0) throw new AppError('locked', 'The file opens after the quick quiz.')
    await markFileOpened(e.id, f.lesson_id)
  }
  const data = await load(f.storage_key)
  if (!data) throw notFound()
  return new Response(new Uint8Array(data), {
    headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': `inline; filename*=UTF-8''${encodeURIComponent(f.title)}.pdf`, 'Cache-Control': 'private, no-store' },
  })
})
