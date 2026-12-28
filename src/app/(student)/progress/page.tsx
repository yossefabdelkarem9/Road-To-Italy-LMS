import { redirect } from 'next/navigation'
import { Accuracy, Scores, Weak } from '@/components/progress'
import { Page, Section } from '@/components/ui'
import { studentContext } from '@/lib/student'
import { studentScores, subjectAccuracy, weakTopics } from '@/modules/reports'

export const metadata = { title: 'مستواي' }
export default async function Progress() {
  const { user, enrollment, cohort } = await studentContext()
  if (!['open', 'ended'].includes(enrollment.access)) redirect('/waiting')
  const [acc, weak, scores] = await Promise.all([subjectAccuracy(user.id, cohort.id), weakTopics(user.id, cohort.id), studentScores(user.id, cohort.id)])
  return <Page title="مستواي" sub="محسوب من المحاولات الأولى، عشان يبين مستواك الحقيقي.">
    <div className="grid gap-4 md:grid-cols-2 [&>*]:min-w-0"><Section title="المواد"><Accuracy rows={acc} /></Section><Section title="محتاج تراجع" note="نقط جاوبت فيها أقل من 60% صح"><Weak rows={weak} link /></Section></div>
    <Section title="كل الدرجات"><Scores rows={scores} link /></Section>
  </Page>
}
