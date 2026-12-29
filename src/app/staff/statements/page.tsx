import Form from 'next/form'
import { statementAction } from '@/app/actions/staff'
import { ActionForm } from '@/components/action-form'
import { Input, Page, Section, Select, Table, Tag } from '@/components/ui'
import { cairoDay, date, dateTime, egp } from '@/lib/format'
import { cohortContext } from '@/lib/staff'
import { listStatements, statementRows } from '@/modules/reports'
import { listMembers } from '@/modules/students'

export const metadata = { title: 'Teacher statements' }
const DAY = /^\d{4}-\d\d-\d\d$/
export default async function Statements({ searchParams }: PageProps<'/staff/statements'>) {
  const { cohort } = await cohortContext('staff')
  const sp = await searchParams
  const teachers = (await listMembers(cohort.id)).filter((m) => m.role === 'teacher')
  const teacher = teachers.find((t) => t.id === Number(sp.teacher)) ?? teachers[0]
  const today = cairoDay()
  const valid = (v: unknown) => typeof v === 'string' && DAY.test(v) && !Number.isNaN(Date.parse(v))
  const from = valid(sp.from) ? (sp.from as string) : cairoDay(new Date(Date.now() - 90 * 86400_000))
  const to = valid(sp.to) ? (sp.to as string) : today
  const [rows, issued] = await Promise.all([teacher ? statementRows(cohort.id, teacher.id, from, to) : [], listStatements(cohort.id)])
  return <Page title="Teacher statements" sub={`The share starts at student number ${cohort.share_starts_at_rank} by payment order. The platform shows the basis; the teacher’s share is calculated from the contract.`}>
    {teacher ? <Section title="Statement"><Form action="/staff/statements" className="flex flex-wrap items-end gap-3"><Select label="Teacher" name="teacher" defaultValue={teacher.id}>{teachers.map((t) => <option key={t.id} value={t.id}>{t.full_name}</option>)}</Select><Input label="Out of" name="from" type="date" defaultValue={from} /><Input label="End date" name="to" type="date" defaultValue={to} /><button className="btn btn-line">Show</button></Form>
      <Table head={['Rank', 'Student', 'Subject', 'Date', 'Amount', 'Rate']} empty="No payments in this period.">{rows.map((r, i) => <tr key={i}><td className="num">{r.rank || '-'}</td><td>{r.student}</td><td>{r.subject}</td><td className="whitespace-nowrap">{date(r.paid_at)}</td><td className="num whitespace-nowrap">{egp(r.amount)}</td><td>{r.counts ? <Tag tone="green">Counted</Tag> : <Tag>No</Tag>}</td></tr>)}</Table>
      {rows.length > 0 && <ActionForm action={statementAction} submit="Issue and save statement" hidden={{ teacher: teacher.id, from, to }} confirm="The statement is saved as a fixed copy that cannot be edited. Are you sure?" />}</Section> : <p>Add teachers first.</p>}
    <Section title="Issued statements"><Table head={['Teacher', 'Period', 'Issued', '']} empty="None yet.">{issued.map((s) => <tr key={s.id}><td>{s.teacher}</td><td className="whitespace-nowrap">{date(s.period_start)} - {date(s.period_end)}</td><td className="whitespace-nowrap">{dateTime(s.issued_at)}</td><td><a className="link" href={`/api/staff/statements/${s.id}`}>Download Excel</a></td></tr>)}</Table></Section></Page>
}
