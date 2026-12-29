import * as A from '@/app/actions/staff'
import { AccessTag } from '@/components/access-tag'
import { ActionForm } from '@/components/action-form'
import Link from 'next/link'
import { StatusTag } from '@/components/ticket'
import { ScoreTrend, Snapshot, Timeline } from '@/components/tracking'
import { Accuracy, Scores, Weak } from '@/components/progress'
import { Fold, Input, Page, Section, Select, Table, tabOf, Tabs, Tag } from '@/components/ui'
import { cairoInput, date, dateTime, egp } from '@/lib/format'
import { or404 } from '@/lib/page'
import { requireRole } from '@/lib/session'
import { listDevices } from '@/modules/auth'
import { isMuted } from '@/modules/chat'
import { getCohort, primaryTeachers, studentEnrollment, subjectOptions } from '@/modules/enrollment'
import { KIND_NAME, type Kind } from '@/modules/exams/catalog'
import { studentScores, subjectAccuracy, weakTopics } from '@/modules/reports'
import { scoreTrend, timeline, tracking } from '@/modules/tracking'
import { ticketsOf } from '@/modules/support'
import { getStudent, installmentsOf, paymentsOf, studentAttempts } from '@/modules/students'

const METHOD: Record<string, string> = { instapay: 'InstaPay', bank_transfer: 'Bank transfer', other: 'Other' }
const PayFields = ({ now }: { now: string }) => <><Select label="Method" name="method">{Object.entries(METHOD).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select><Input label="Transfer time" hint="From the receipt, because it sets the payment order" name="paid_at" type="datetime-local" defaultValue={now} required /><Input label="Transaction number (optional)" name="reference" maxLength={100} /></>

export default async function StudentPage({ params, searchParams }: PageProps<'/staff/students/[id]'>) {
  await requireRole('staff')
  const s = await or404(getStudent(Number((await params).id) || 0))
  const e = await studentEnrollment(s.id)
  const cohort = await getCohort(e.cohort_id)
  const [inst, pays, teachers, options, devices, scores, acc, weak, attempts, muted, [t], trend, moments, tickets] = await Promise.all([installmentsOf(e.id), paymentsOf(e.id), primaryTeachers(e.id), subjectOptions(cohort.id), listDevices(s.id), studentScores(s.id, cohort.id), subjectAccuracy(s.id, cohort.id), weakTopics(s.id, cohort.id), studentAttempts(s.id, cohort.id), isMuted(cohort.id, s.id), tracking(cohort.id, { studentId: s.id }), scoreTrend(s.id, cohort.id), timeline(s.id, cohort.id), ticketsOf(s.id)])
  const tab = tabOf((await searchParams).tab, e.access === 'pending' ? ['account', 'payments'] : ['overview', 'scores', 'activity', 'payments', 'account'])
  const base = `/staff/students/${s.id}`
  const now = cairoInput(new Date())
  const price = cohort.price_piastres ? (e.is_renewal ? cohort.price_piastres / 2 : cohort.price_piastres) / 100 : undefined
  return (
    <Page title={s.full_name} sub={<><bdi className="num">{s.phone}</bdi>, {cohort.name}, parent: {e.parent_name} <bdi className="num">{e.parent_phone}</bdi></>} back={{ href: '/staff/students', label: 'Students' }} actions={<AccessTag a={e.access} />}>
      {e.access === 'pending' && <Section title="Activate account" note={e.is_renewal ? 'Renewal, so the suggested price is half.' : 'Record the first payment and the account opens immediately.'}>
        <ActionForm action={A.activateAction} submit="Activate account" hidden={{ enrollment: e.id }} className="grid gap-4 sm:grid-cols-2"><Input label="Full subscription price (EGP)" name="total" inputMode="decimal" defaultValue={price} required /><Input label="Paid now (EGP)" hint="At least half of the price" name="paid" inputMode="decimal" defaultValue={price && Math.ceil(price * 50) / 100} required /><PayFields now={now} /><Input label="Second payment date" name="second_due_on" type="date" defaultValue={cohort.second_due_on} required /></ActionForm></Section>}
      {e.access !== 'pending' && <>{t && <Snapshot t={t} />}
        <Tabs base={base} now={tab} items={[{ key: 'overview', label: 'Overview' }, { key: 'scores', label: 'Scores' }, { key: 'activity', label: 'Activity' }, { key: 'payments', label: 'Payments', count: inst.filter((i) => i.late && i.paid < i.amount_piastres).length, alert: true }, { key: 'account', label: 'Account' }]} /></>}
      {tab === 'overview' && <><Section title="Average each week" note="First attempts, with negative marking"><ScoreTrend rows={trend} /></Section>
        <div className="grid items-start gap-4 lg:grid-cols-2 [&>*]:min-w-0"><Section title="Level"><Accuracy rows={acc} /></Section><Section title="Weak topics"><Weak rows={weak} /></Section></div></>}
      {tab === 'scores' && <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_24rem] [&>*]:min-w-0"><Section title="Scores"><Scores rows={scores} /></Section>
        <Section title="Latest attempts" note="If a student lost their connection, reopen the attempt with extra time.">{attempts.length === 0 ? <p className="text-soft">None yet.</p> : <ul className="grid gap-2">{attempts.slice(0, 6).map((a) => <li key={a.id}><p className="flex flex-wrap items-center gap-2"><span>{a.title}</span><span className="text-sm text-soft">{KIND_NAME[a.kind as Kind]}, {a.number}, {dateTime(a.started_at)}</span>{a.status === 'in_progress' && <Tag tone="red">Running</Tag>}</p><Fold title="Extend or reopen"><ActionForm action={A.extendAttemptAction} submit="Extend" button="btn btn-line btn-sm" hidden={{ attempt: a.id }}><Input label="Extra minutes" name="minutes" type="number" min={1} max={180} required /><Input label="Reason" name="reason" required /></ActionForm></Fold></li>)}</ul>}</Section></div>}
      {tab === 'activity' && <Section title="Recent activity" note="Exams, classes, recordings, files and questions. Notes are private to the student."><Timeline rows={moments} /></Section>}
      {tab === 'payments' && (inst.length > 0 ? <Section title="Payments">
        <ul className="grid gap-3">{inst.map((i) => { const left = i.amount_piastres - i.paid; return <li key={i.id} className="grid gap-2 rounded-lg border border-line p-3"><p className="flex flex-wrap items-center gap-3"><b className="font-medium">Payment {i.number}</b><span className="num">{egp(i.amount_piastres)}</span><span className="text-soft">Due {date(i.due_on)}</span>{left <= 0 ? <Tag tone="green">Paid</Tag> : <Tag tone={i.late ? 'red' : 'amber'}>Remaining {egp(left)}</Tag>}</p>
          {left > 0 && <div className="flex flex-wrap gap-x-6"><Fold title="Record payment"><ActionForm action={A.paymentAction} submit="Record payment" hidden={{ installment: i.id }} className="grid gap-4 sm:grid-cols-2"><Input label="Amount (EGP)" name="amount" inputMode="decimal" defaultValue={left / 100} required /><PayFields now={now} /></ActionForm></Fold><Fold title="Change due date"><ActionForm action={A.dueDateAction} submit="Save" hidden={{ installment: i.id }}><Input label="New due date" name="due_on" type="date" defaultValue={i.due_on} required /></ActionForm></Fold></div>}</li> })}</ul>
        <Fold title={`All transactions (${pays.length})`}><Table head={['Amount', 'Payment', 'Method', 'Transfer time', 'Record', '']} empty="">{pays.map((p) => <tr key={p.id}><td className="num whitespace-nowrap">{egp(p.amount_piastres)}</td><td>{p.number}</td><td>{METHOD[p.method]} {p.reference && <bdi className="text-soft">{p.reference}</bdi>}</td><td className="whitespace-nowrap">{dateTime(p.paid_at)}</td><td>{p.by}</td><td>{p.reversed ? <Tag>Reversed</Tag> : !p.reverses_id && <ActionForm action={A.reversePaymentAction} submit="Reverse" button="btn btn-line btn-sm" hidden={{ payment: p.id }} confirm="A reversing entry will be recorded. If that payment is overdue the account may pause. Are you sure?" />}</td></tr>)}</Table></Fold></Section> : <p className="text-soft">Payments appear after activation.</p>)}
      {tab === 'account' && <div className="grid items-start gap-4 lg:grid-cols-2 [&>*]:min-w-0">
        <Section title="Devices" note="Two devices at most. Remove the old one so they can log in again.">{devices.length === 0 ? <p className="text-soft">Never logged in.</p> : <ul className="grid gap-3">{devices.map((d) => <li key={d.id} className="flex flex-wrap items-center justify-between gap-2"><span>{d.label}<br /><span className="text-sm text-soft">Last login {dateTime(d.last_seen_at)}</span></span><ActionForm action={A.revokeDeviceAction} submit="Remove device" button="btn btn-line btn-sm" hidden={{ device: d.id }} confirm={`${d.label} will be logged out immediately. Are you sure?`} /></li>)}</ul>}</Section>
        <Section title="Teachers">{teachers.map((t) => { const others = options.find((o) => o.id === t.subject_id)?.teachers.filter((x) => x.id !== t.teacher_id) ?? []; return <div key={t.subject_id}><p><b className="font-medium">{t.name}</b> {t.teacher}</p>{others.length > 0 && <Fold title="Switch"><ActionForm action={A.staffTeacherAction} submit="Switch" button="btn btn-line btn-sm" hidden={{ enrollment: e.id, subject: t.subject_id }}><Select label="New teacher" name="teacher">{others.map((o) => <option key={o.id} value={o.id}>{o.full_name}</option>)}</Select></ActionForm></Fold>}</div> })}</Section>
        <Section title="Account"><ActionForm action={A.passwordLinkAction} submit="Create a new password link" button="btn btn-line" hidden={{ user: s.id }} />
          {muted && <div className="grid gap-2 rounded-md bg-sand p-3"><p>This student cannot write in class chats.</p><ActionForm action={A.unmuteAction} submit="Allow writing again" button="btn btn-line btn-sm" hidden={{ user: s.id, cohort: cohort.id }} /></div>}
          {e.access !== 'pending' && e.access !== 'cancelled' && <ActionForm action={A.blockAction} submit={e.access === 'blocked' ? 'Open account' : 'Suspend account'} button={`btn ${e.access === 'blocked' ? '' : 'btn-line'}`} hidden={{ enrollment: e.id, on: e.access === 'blocked' ? 0 : 1 }} />}
          {e.access !== 'cancelled' && <Fold title="Cancel subscription"><ActionForm action={A.cancelEnrollmentAction} submit="Cancel subscription permanently" button="btn btn-red" hidden={{ enrollment: e.id }} confirm="Cancelling is permanent. Are you sure?" /></Fold>}</Section>
        {tickets.length > 0 && <Section title="Support requests"><ul className="-my-3 divide-y divide-line">{tickets.map((k) => <li key={k.id} className="flex flex-wrap items-center justify-between gap-2 py-3"><Link className="link" href={`/staff/support/${k.id}`} dir="auto">{k.subject}</Link><StatusTag s={k.status} staff /></li>)}</ul></Section>}
      </div>}
    </Page>
  )
}
