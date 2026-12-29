import { BarList, Stats } from '@/components/bars'
import { ColumnChart } from '@/components/charts'
import { StartGuide } from '@/components/start-guide'
import { Page, Section } from '@/components/ui'
import { count, date, egp, percent } from '@/lib/format'
import { cohortContext } from '@/lib/staff'
import { classAttendance, courseAverages, dailyActive, totals, weeklyRevenue } from '@/modules/analytics'
import { gettingStarted } from '@/modules/onboarding'
import { overdueQuestions } from '@/modules/qa'
import { ticketCounts } from '@/modules/support'
import { tracking } from '@/modules/tracking'

export const metadata = { title: 'Dashboard' }
const short = (d: string) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })
const plus = (d: string, n: number) => new Date(Date.parse(d) + n * 86400_000).toISOString().slice(0, 10)
export default async function Staff() {
  const { user, cohort } = await cohortContext('staff')
  const [t, active, money, courses, att, late, start, tickets, track] = await Promise.all([totals(cohort.id), dailyActive(cohort.id), weeklyRevenue(cohort.id), courseAverages(cohort.id), classAttendance(cohort.id), overdueQuestions(), gettingStarted(user, cohort.id), ticketCounts(), tracking(cohort.id)])
  const seen = att.reduce((n, a) => n + a.attended, 0), all = att.reduce((n, a) => n + a.total, 0)
  return <Page title="Dashboard" sub={cohort.name}>
    <StartGuide items={start} />
    <Stats items={[
      { label: 'Active students', value: t.active, note: `${track.filter((r) => r.level === 'risk').length} need help, ${t.week_active} studied this week`, href: '/staff/tracking' },
      { label: 'Collected', value: egp(t.collected), note: t.due ? `${percent(t.collected, t.due)}% of ${egp(t.due)}` : undefined },
      { label: 'Live attendance', value: all ? `${percent(seen, all)}%` : '-', note: att.length ? `Last ${att.length} classes` : undefined, href: '/staff/reports' },
      { label: 'Average score', value: t.average === null ? '-' : `${t.average}%`, note: 'First attempts, all exams', href: '/staff/reports' },
    ]} />
    {(t.pending > 0 || late.length > 0 || tickets.open > 0) && <p className="rounded-md bg-sand px-4 py-3 text-ochre">{[t.pending > 0 && `${count(t.pending, 'student is', 'students are')} waiting for activation`, late.length > 0 && `${count(late.length, 'question is', 'questions are')} past the reply time`, tickets.open > 0 && `${count(tickets.open, 'support request is', 'support requests are')} open`].filter(Boolean).join(', ')}. <a className="font-medium underline" href="/staff/actions">See what needs action</a></p>}
    <div className="grid items-start gap-4 lg:grid-cols-2 [&>*]:min-w-0">
      <Section title="Students studying each day" note="Last 30 days: exams, classes, recordings, notes and questions"><ColumnChart unit="count" head="Students" label={`Students studying each day over the last 30 days. Today: ${active.at(-1)?.n ?? 0}.`} data={active.map((d) => ({ short: short(d.d), full: date(d.d), value: d.n }))} /></Section>
      <Section title="Payments received each week" note="Last 8 weeks"><ColumnChart unit="egp" head="Received" label={`Payments received each week over the last 8 weeks. This week: ${egp(money.at(-1)?.amount ?? 0)}.`} data={money.map((w) => ({ short: short(w.d), full: `${short(w.d)} to ${short(plus(w.d, 6))}`, value: w.amount }))} /></Section>
      <Section title="Average score by course" note="First attempts, with negative marking"><BarList empty="Scores appear after the first exam." rows={courses.map((c) => ({ key: c.label, label: c.label, value: c.value, note: c.note }))} /></Section>
      <Section title="Attendance by class" note="Main teacher’s students who stayed for at least half of the class"><BarList empty="Nothing yet." rows={att.map((a) => ({ key: a.id, label: a.lesson, note: `${a.teacher}, ${a.attended} of ${a.total}`, value: percent(a.attended, a.total), href: `/staff/sessions/${a.id}` }))} /></Section>
    </div></Page>
}
