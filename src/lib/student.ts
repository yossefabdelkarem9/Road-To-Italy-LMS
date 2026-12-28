import { cache } from 'react'
import { redirect } from 'next/navigation'
import { getCohort, studentEnrollment } from '@/modules/enrollment'
import { requireRole } from './session'

export const studentContext = cache(async () => {
  const user = await requireRole('student')
  const enrollment = await studentEnrollment(user.id)
  return { user, enrollment, cohort: await getCohort(enrollment.cohort_id) }
})
/** للصفحات اللي محتاجة حساب مفتوح. غير كده بيروح لصفحة توضح السبب */
export async function openStudent() {
  const c = await studentContext()
  if (c.enrollment.access !== 'open') redirect('/waiting')
  return c
}
