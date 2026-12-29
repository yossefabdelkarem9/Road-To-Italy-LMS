import { redirect } from 'next/navigation'
import { Accuracy, Scores, Weak } from '@/components/progress'
import { Page, Section } from '@/components/ui'
import { studentContext } from '@/lib/student'
import { studentScores, subjectAccuracy, weakTopics } from '@/modules/reports'

export const metadata = { title: 'Progress' }
export default async function Progress() {
  const { user, enrollment, cohort } = await studentContext()
  if (!['open', 'ended'].includes(enrollment.access)) redirect('/waiting')
  const [acc, weak, scores] = await Promise.all([subjectAccuracy(user.id, cohort.id), weakTopics(user.id, cohort.id), studentScores(user.id, cohort.id)])
  return <Page title="Progress" sub="Based on first attempts, so it shows your real level.">
    <div className="grid gap-4 md:grid-cols-2 [&>*]:min-w-0"><Section title="Courses"><Accuracy rows={acc} /></Section><Section title="Needs review" note="Topics where you scored under 60%"><Weak rows={weak} link /></Section></div>
    <Section title="All scores"><Scores rows={scores} link /></Section>
  </Page>
}
