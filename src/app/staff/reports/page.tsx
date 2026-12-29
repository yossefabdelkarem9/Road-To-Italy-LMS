import Form from 'next/form'
import Link from 'next/link'
import { ResponseStats } from '@/components/response-stats'
import { Download, Input, Page, Section, Table, tabOf, Tabs, Tag } from '@/components/ui'
import { date, dateTime, egp, percent } from '@/lib/format'
import { cohortContext } from '@/lib/staff'
import { responseStats } from '@/modules/qa'
import { attendanceReport, belowPass, latePayments, lateStudents } from '@/modules/reports'

export const metadata = { title: 'Reports' }
const S = ({ id, name }: { id: number; name: string }) => <Link className="link" href={`/staff/students/${id}`}>{name}</Link>
export default async function Reports({ searchParams }: PageProps<'/staff/reports'>) {
  const { cohort } = await cohortContext('staff')
  const sp = await searchParams
  const tab = tabOf(sp.tab, ['chapters', 'quizzes', 'attendance', 'payments', 'replies'])
  const q = typeof sp.q === 'string' ? sp.q.trim() : ''
  const has = (r: { full_name: string }) => r.full_name.toLowerCase().includes(q.toLowerCase())
  const [att, late, below, pay, qa] = await Promise.all([attendanceReport(cohort.id), lateStudents(cohort.id), belowPass(cohort.id), latePayments(cohort.id), responseStats(cohort.id)])
  const none = q ? 'No students match.' : 'Nobody.'
  return <Page title="Reports" sub="To see one student’s whole picture, use Student tracking." actions={tab !== 'replies' && <Download href={`/api/export/${tab}`} />}>
    <Tabs base="/staff/reports" now={tab} items={[{ key: 'chapters', label: 'Chapters under 70%', count: below.length }, { key: 'quizzes', label: 'Late quizzes', count: late.length }, { key: 'attendance', label: 'Attendance' }, { key: 'payments', label: 'Overdue payments', count: pay.length }, { key: 'replies', label: 'Teacher replies' }]} />
    {tab !== 'replies' && <Form action="/staff/reports" className="flex flex-wrap items-end gap-3"><input type="hidden" name="tab" value={tab} /><Input label="Student name" name="q" type="search" defaultValue={q} /><button className="btn btn-line">Filter</button></Form>}
    {tab === 'chapters' && <Section title="Under 70% in a chapter exam" note="First attempts, with negative marking. Students are never blocked from later lessons."><Table head={['Student', 'Chapter', 'First attempt', 'Second attempt']} empty={none}>{below.filter(has).map((r, i) => <tr key={i}><td><S id={r.student_id} name={r.full_name} /></td><td>{r.chapter}<br /><span className="text-soft">{r.subject}</span></td><td><Tag tone="red">{r.pct}%</Tag></td><td>{r.retry_pct === null ? '-' : <Tag tone={r.retry_pct >= 70 ? 'green' : 'red'}>{r.retry_pct}%</Tag>}</td></tr>)}</Table></Section>}
    {tab === 'quizzes' && <Section title="Behind on quizzes" note="More than 48 hours since their teacher’s class without submitting"><Table head={['Student', 'Lesson', 'Missing', 'Class was']} empty={q ? none : 'Nobody is behind.'}>{late.filter(has).map((r, i) => <tr key={i}><td><S id={r.student_id} name={r.full_name} /></td><td>{r.lesson}<br /><span className="text-soft">{r.subject}</span></td><td>{r.missing}</td><td className="whitespace-nowrap">{dateTime(r.since)}</td></tr>)}</Table></Section>}
    {tab === 'attendance' && <Section title="Attendance" note="Main teacher’s classes only. Lowest attendance first."><Table head={['Student', 'Attended live', 'Watched the recording instead', 'Rate']} empty={q ? none : 'Nothing yet.'}>{att.filter(has).map((r) => { const p = percent(r.attended, r.total); return <tr key={r.student_id}><td><S id={r.student_id} name={r.full_name} /></td><td className="num">{r.attended} out of {r.total}</td><td className="num">{r.watched}</td><td>{r.total ? <Tag tone={p >= 70 ? 'green' : 'red'}>{p}%</Tag> : '-'}</td></tr> })}</Table></Section>}
    {tab === 'payments' && <Section title="Overdue payments"><Table head={['Student', 'Remaining', 'Due', '']} empty={none}>{pay.filter(has).map((r, i) => <tr key={i}><td><S id={r.student_id} name={r.full_name} /></td><td className="num whitespace-nowrap">{egp(r.remaining)}</td><td className="whitespace-nowrap">{date(r.due_on)}</td><td>{r.blocked && <Tag tone="red">Account paused</Tag>}</td></tr>)}</Table></Section>}
    {tab === 'replies' && <Section title="Teacher replies to questions" note={`The target is ${cohort.qa_hours} hours, day and night`}><ResponseStats rows={qa} /></Section>}</Page>
}
