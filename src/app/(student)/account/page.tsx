import Link from 'next/link'
import { changeTeacherAction } from '@/app/actions/student'
import { AccountForms } from '@/components/account-forms'
import { ActionForm } from '@/components/action-form'
import { Empty, Fold, Page, Section, Select, tabOf, Tabs, Tag } from '@/components/ui'
import { date, dateTime, egp } from '@/lib/format'
import { studentContext } from '@/lib/student'
import { listDevices } from '@/modules/auth'
import { canChangeTeacher, primaryTeachers, subjectOptions } from '@/modules/enrollment'
import { installmentsOf } from '@/modules/students'

export const metadata = { title: 'My account' }
export default async function Account({ searchParams }: PageProps<'/account'>) {
  const { user, enrollment: e, cohort } = await studentContext()
  const [inst, teachers, options, devices, window] = await Promise.all([installmentsOf(e.id), primaryTeachers(e.id), subjectOptions(cohort.id), listDevices(user.id), canChangeTeacher(e.id)])
  const tab = tabOf((await searchParams).tab, ['payments', 'teachers', 'devices', 'security'])
  return (
    <Page title="My account" sub={<>{user.full_name}, <bdi className="num">{user.phone}</bdi></>}>
      <Tabs base="/account" now={tab} items={[{ key: 'payments', label: 'Payments' }, { key: 'teachers', label: 'Teachers' }, { key: 'devices', label: 'Devices' }, { key: 'security', label: 'Email and password' }]} />
      {tab === 'payments' && <Section title="Payments" note={`Your subscription runs until IMAT exam day, ${date(cohort.ends_on)}`}>
        {inst.length === 0 ? <Empty>They appear once your account is activated.</Empty> : <ul className="divide-y divide-line">{inst.map((i) => <li key={i.id} className="flex flex-wrap items-center justify-between gap-2 py-3"><span><b className="font-medium">Payment {i.number}</b> <span className="num">{egp(i.amount_piastres)}</span><br /><span className="text-sm text-soft">Due {date(i.due_on)}</span></span>{i.paid >= i.amount_piastres ? <Tag tone="green">Paid</Tag> : <Tag tone={i.late ? 'red' : 'amber'}>Remaining {egp(i.amount_piastres - i.paid)}</Tag>}</li>)}</ul>}
        <p className="text-sm text-soft">Pay by bank transfer or InstaPay, then send the receipt to the team. <Link className="link" href="/support">Contact support</Link></p>
      </Section>}
      {tab === 'teachers' && <Section title="Your teachers" note={window.ok && e.access === 'open' ? `You can switch the teacher of each course once, until ${date(window.until)}` : 'If you need to switch a teacher, contact the team.'}>
        <ul className="divide-y divide-line">{teachers.map((t) => { const others = options.find((o) => o.id === t.subject_id)?.teachers.filter((x) => x.id !== t.teacher_id) ?? []
          return <li key={t.subject_id} className="grid gap-2 py-3"><span><b className="font-medium">{t.name}</b> <span className="text-soft">{t.teacher}</span></span>
            {window.ok && e.access === 'open' && others.length > 0 && t.self_changes === 0 && <Fold title="Switch teacher"><ActionForm action={changeTeacherAction} submit="Switch" button="btn btn-line" hidden={{ subject: t.subject_id }} confirm="You can only switch once. Are you sure?"><Select label="New teacher" name="teacher">{others.map((o) => <option key={o.id} value={o.id}>{o.full_name}</option>)}</Select></ActionForm></Fold>}</li> })}</ul>
      </Section>}
      {tab === 'devices' && <Section title="Devices" note="Your account works on two devices only, and each browser counts as one. If you changed your phone, ask the team to remove the old one.">
        <ul className="grid gap-2">{devices.map((d) => <li key={d.id} className="flex flex-wrap justify-between gap-2"><span>{d.label} {d.id === user.device_id && <Tag tone="green">This device</Tag>}</span><span className="text-sm text-soft">Last login {dateTime(d.last_seen_at)}</span></li>)}</ul>
      </Section>}
      {tab === 'security' && <AccountForms email={user.email} />}
    </Page>
  )
}
