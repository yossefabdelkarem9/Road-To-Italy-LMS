import Link from 'next/link'
import { ResponseStats } from '@/components/response-stats'
import { Page, Section, Table, Tag } from '@/components/ui'
import { date, dateTime, egp, percent } from '@/lib/format'
import { cohortContext } from '@/lib/staff'
import { responseStats } from '@/modules/qa'
import { attendanceReport, belowPass, latePayments, lateStudents } from '@/modules/reports'

export const metadata = { title: 'Reports' }
const S = ({ id, name }: { id: number; name: string }) => <Link className="link" href={`/staff/students/${id}`}>{name}</Link>
export default async function Reports() {
  const { cohort } = await cohortContext('staff')
  const [att, late, below, pay, qa] = await Promise.all([attendanceReport(cohort.id), lateStudents(cohort.id), belowPass(cohort.id), latePayments(cohort.id), responseStats(cohort.id)])
  return <Page title="Reports">
    <Section title={`Under 70% in a chapter (${below.length})`} note="First attempts, with negative marking. Students are never blocked from later lessons."><Table head={['Student', 'Chapter', '1', '2']} empty="Nobody.">{below.map((r, i) => <tr key={i}><td><S id={r.student_id} name={r.full_name} /></td><td>{r.chapter}<br /><span className="text-soft">{r.subject}</span></td><td><Tag tone="red">{r.pct}%</Tag></td><td>{r.retry_pct === null ? '-' : <Tag tone={r.retry_pct >= 70 ? 'green' : 'red'}>{r.retry_pct}%</Tag>}</td></tr>)}</Table></Section>
    <Section title={`Behind on quizzes (${late.length})`} note="More than 48 hours since their teacher’s class without submitting"><Table head={['Student', 'Lesson', 'Missing', 'Class was']} empty="Nobody is behind.">{late.map((r, i) => <tr key={i}><td><S id={r.student_id} name={r.full_name} /></td><td>{r.lesson}<br /><span className="text-soft">{r.subject}</span></td><td>{r.missing}</td><td className="whitespace-nowrap">{dateTime(r.since)}</td></tr>)}</Table></Section>
    <Section title="Attendance" note="Main teacher’s classes only. Lowest attendance first."><Table head={['Student', 'Attended live', 'Watched the recording instead', 'Rate']} empty="Nothing yet.">{att.map((r) => { const p = percent(r.attended, r.total); return <tr key={r.student_id}><td><S id={r.student_id} name={r.full_name} /></td><td className="num">{r.attended} out of {r.total}</td><td className="num">{r.watched}</td><td>{r.total ? <Tag tone={p >= 70 ? 'green' : 'red'}>{p}%</Tag> : '-'}</td></tr> })}</Table></Section>
    <Section title={`Overdue payments (${pay.length})`}><Table head={['Student', 'Remaining', 'Date', '']} empty="Nobody.">{pay.map((r, i) => <tr key={i}><td><S id={r.student_id} name={r.full_name} /></td><td className="num whitespace-nowrap">{egp(r.remaining)}</td><td className="whitespace-nowrap">{date(r.due_on)}</td><td>{r.blocked && <Tag tone="red">Account paused</Tag>}</td></tr>)}</Table></Section>
    <Section title="Teacher replies to questions" note={`The target is ${cohort.qa_hours} hours, day and night`}><ResponseStats rows={qa} /></Section></Page>
}
