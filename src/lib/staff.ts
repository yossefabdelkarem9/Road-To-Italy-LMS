import { redirect } from 'next/navigation'
import { currentCohort } from '@/modules/enrollment'
import { requireRole } from './session'

/** صفحات الفريق والمدرس كلها على الدفعة الحالية. لو مفيش، الفريق بيعملها من الإعدادات */
export async function cohortContext(role: 'teacher' | 'staff') {
  const user = await requireRole(role)
  const cohort = await currentCohort().catch(() => null)
  if (!cohort) redirect(role === 'staff' ? '/staff/settings' : '/notifications')
  return { user, cohort }
}
