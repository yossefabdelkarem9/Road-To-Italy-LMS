import Link from 'next/link'
import { redirect } from 'next/navigation'
import { Accuracy, Scores, Weak } from '@/components/progress'
import { GoalForm, Heatmap, WeekGoal } from '@/components/study'
import { Estimate, ScoreTrend } from '@/components/tracking'
import { Page, Section, tabOf, Tabs } from '@/components/ui'
import { studentContext } from '@/lib/student'
import { study } from '@/modules/activity'
import { myCertificates } from '@/modules/certificates'
import { studentScores, subjectAccuracy, weakTopics } from '@/modules/reports'
import { imatEstimate, scoreTrend } from '@/modules/tracking'

export const metadata = { title: 'Progress' }
export default async function Progress({ searchParams }: PageProps<'/progress'>) {
  const { user, enrollment, cohort } = await studentContext()
  if (!['open', 'ended'].includes(enrollment.access)) redirect('/waiting')
  const tab = tabOf((await searchParams).tab, ['overview', 'study', 'scores'])
  const [acc, weak, scores, st, certs, trend, est] = await Promise.all([subjectAccuracy(user.id, cohort.id), weakTopics(user.id, cohort.id), studentScores(user.id, cohort.id), study(user.id), myCertificates(user.id, cohort.id), scoreTrend(user.id, cohort.id), imatEstimate(user.id, cohort.id)])
  return <Page title="Progress" sub="Based on first attempts, so it shows your real level.">
    <Tabs base="/progress" now={tab} items={[{ key: 'overview', label: 'Overview' }, { key: 'study', label: 'Study days' }, { key: 'scores', label: 'All scores' }]} />
    {tab === 'overview' && <><div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_24rem] [&>*]:min-w-0"><div className="grid gap-4 [&>*]:min-w-0"><Section title="Average each week" note="First attempts, with negative marking"><ScoreTrend rows={trend} /></Section><Section title="Courses"><Accuracy rows={acc} /></Section></div><Section title="Estimated IMAT score"><Estimate e={est} /></Section></div>
      <Section title="Needs review" note="Topics where you scored under 60%"><Weak rows={weak} link /></Section>
      {certs.length > 0 && <Section title="Certificates"><ul className="divide-y divide-line">{certs.map((c) => <li key={c.code} className="flex flex-wrap items-center justify-between gap-3 py-3"><b className="font-medium">{c.course}</b><Link className="link" href={`/certificates/${c.code}`}>Open certificate</Link></li>)}</ul></Section>}</>}
    {tab === 'study' && <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_21rem]"><Section title="Study days" note="A day counts when you finish an exam, attend a class, watch a recording, study a file, ask a question or write a note."><Heatmap s={st} /></Section><div className="grid content-start gap-4"><WeekGoal s={st} /><div className="rounded-lg border border-line bg-surface p-5"><GoalForm goal={st.goal} /></div></div></div>}
    {tab === 'scores' && <Section title="All scores"><Scores rows={scores} link /></Section>}
  </Page>
}
