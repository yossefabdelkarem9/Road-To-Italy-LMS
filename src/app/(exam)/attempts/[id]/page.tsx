import { redirect } from 'next/navigation'
import { ExamRunner } from '@/components/exam-runner'
import { or404 } from '@/lib/page'
import { requireRole } from '@/lib/session'
import { attemptForRunner } from '@/modules/exams/attempts'

export const metadata = { title: 'امتحان' }
/** من غير شرط الحساب المفتوح: اللي بدأ امتحان بيكمله حتى لو حسابه وقف في النص */
export default async function AttemptPage({ params }: PageProps<'/attempts/[id]'>) {
  const user = await requireRole('student')
  const id = Number((await params).id) || 0
  const a = await or404(attemptForRunner(user.id, id))
  if (!a) redirect(`/attempts/${id}/result`)
  return <ExamRunner attempt={a} />
}
