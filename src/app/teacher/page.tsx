import Link from 'next/link'
import { BarList, Stats } from '@/components/bars'
import { StartGuide } from '@/components/start-guide'
import { Empty, Page, Section, Tag } from '@/components/ui'
import { dateTime, day, percent } from '@/lib/format'
import { cohortContext } from '@/lib/staff'
import { classAttendance, lessonAverages } from '@/modules/analytics'
import { announcements } from '@/modules/announcements'
import { gettingStarted } from '@/modules/onboarding'
import { responseStats, teacherQuestions } from '@/modules/qa'
import { teacherStudents } from '@/modules/reports'
import { upcoming } from '@/modules/sessions'

export const metadata = { title: 'Dashboard' }
export default async function Teacher() {
  const { user, cohort } = await cohortContext('teacher')
  const [open, next, students, lessons, att, stats, news, start] = await Promise.all([teacherQuestions(user.id, true), upcoming(cohort.id, { teacherId: user.id, limit: 4 }), teacherStudents(user.id, cohort.id), lessonAverages(cohort.id, user.id), classAttendance(cohort.id, user.id), responseStats(cohort.id, user.id), announcements(cohort.id, { teacherId: user.id, limit: 3 }), gettingStarted(user, cohort.id)])
  const seen = att.reduce((n, a) => n + a.attended, 0), all = att.reduce((n, a) => n + a.total, 0)
  const need = students.filter((s) => s.avg !== null && s.avg < 70).sort((a, b) => a.avg! - b.avg!)
  const live = next.find((s) => s.status === 'live')
  return <Page title={`Hello, ${user.full_name}`} sub={cohort.name}>
    {live && <Link href={`/teacher/sessions/${live.id}`} className="flex flex-wrap items-center justify-between gap-4 rounded-lg bg-rosso p-5 text-white no-underline hover:bg-rosso-deep"><span><b className="font-display text-lg font-semibold">{live.lesson}</b><br />Your class is live now</span><span className="rounded-md bg-white px-4 py-2 font-medium text-[#a32a21]">Open the class</span></Link>}
    <StartGuide items={start} />
    <Stats items={[
      { label: 'Questions to answer', value: open.length, note: open[0] ? `Next deadline ${dateTime(new Date(open[0].due_at))}` : 'All answered', href: '/teacher/questions' },
      { label: 'My students', value: students.length, note: need.length ? `${need.length} under 70%` : undefined, href: '/teacher/students' },
      { label: 'Live attendance', value: all ? `${percent(seen, all)}%` : '-', note: att.length ? `Last ${att.length} classes` : 'No classes yet' },
      { label: 'Average first reply', value: stats[0]?.avg_minutes == null ? '-' : stats[0].avg_minutes < 60 ? `${stats[0].avg_minutes} min` : `${Math.round(stats[0].avg_minutes / 60)} h`, note: `Target ${cohort.qa_hours} h`, href: '/teacher/response-times' },
    ]} />
    <div className="grid items-start gap-4 lg:grid-cols-2 [&>*]:min-w-0">
      <div className="grid gap-4 [&>*]:min-w-0">
      <Section title="Upcoming classes">{next.length === 0 ? <Empty>No classes scheduled yet.</Empty> : <ul className="-my-3 divide-y divide-line">{next.map((s) => <li key={s.id} className="py-3"><Link className="font-medium text-ink hover:text-azure" href={`/teacher/sessions/${s.id}`}>{s.lesson}</Link><br /><span className="text-sm text-soft">{s.status === 'live' ? 'Live now' : `${day(s.scheduled_start)}, ${dateTime(s.scheduled_start).split(', ').at(-1)}`}</span></li>)}</ul>}</Section>
      <Section title="Scores by lesson" note="Your students’ first attempts at the lesson quizzes"><BarList empty="Scores appear after your first class." rows={lessons.map((l) => ({ key: l.label, label: l.label, value: l.value, note: l.note }))} /></Section>
      {news.length > 0 && <Section title="Announcements"><ul className="-my-3 divide-y divide-line">{news.map((a) => <li key={a.id} className="py-3"><b className="font-medium" dir="auto">{a.title}</b><p className="line-clamp-2 text-sm text-soft" dir="auto">{a.body}</p></li>)}</ul></Section>}
      </div>
      <div className="grid gap-4 [&>*]:min-w-0">
      <Section title="Students who need you" note="Average under 70% in your courses">{need.length === 0 ? <Empty>Nobody is under 70% right now.</Empty> : <ul className="-my-3 divide-y divide-line">{need.slice(0, 6).map((s) => <li key={s.id} className="flex items-center justify-between gap-3 py-3"><Link className="font-medium text-ink hover:text-azure" href={`/teacher/students/${s.id}`}>{s.full_name}</Link><Tag tone="red">{s.avg}%</Tag></li>)}</ul>}</Section>
      <Section title="Attendance by class" note="Students who stayed for at least half of the class"><BarList empty="Nothing yet." rows={att.map((a) => ({ key: a.id, label: a.lesson, note: `${a.attended} of ${a.total}`, value: percent(a.attended, a.total), href: `/teacher/sessions/${a.id}` }))} /></Section>
      </div>
    </div></Page>
}
