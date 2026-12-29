import * as A from '@/app/actions/staff'
import { ActionForm } from '@/components/action-form'
import { Fold, Input, Page, Section, Select, Table, Tag } from '@/components/ui'
import { requireRole } from '@/lib/session'
import { currentCohort } from '@/modules/enrollment'
import { listMembers } from '@/modules/students'

export const metadata = { title: 'Teachers and admins' }
export default async function Team() {
  const user = await requireRole('staff')
  const rows = await listMembers((await currentCohort().catch(() => null))?.id ?? null)
  return <Page title="Teachers and admins">
    <div className="card"><Table head={['Name', 'Role', 'Mobile number', '']} empty="">{rows.map((m) => <tr key={m.id}><td>{m.full_name} {m.disabled_at && <Tag tone="red">Closed</Tag>}{!m.ready && <Tag tone="amber">Has not chosen a password</Tag>}</td><td>{m.role === 'teacher' ? `Teacher${m.subjects ? `, ${m.subjects}` : ''}` : m.is_owner ? 'Platform owner' : 'Team'}</td><td><bdi className="num">{m.phone}</bdi><br /><bdi className="text-soft">{m.email}</bdi></td><td>{(m.role === 'teacher' || user.is_owner || m.id === user.id) && <Fold title="Manage"><div className="flex flex-wrap items-start gap-2"><ActionForm action={A.passwordLinkAction} submit="Password link" button="btn btn-line btn-sm" hidden={{ user: m.id }} />{user.is_owner && m.id !== user.id && <ActionForm action={A.disableAction} submit={m.disabled_at ? 'Open account' : 'Close account'} button="btn btn-line btn-sm" hidden={{ user: m.id, on: m.disabled_at ? 0 : 1 }} confirm="Are you sure?" />}</div></Fold>}</td></tr>)}</Table></div>
    <Section title="New account" note="After you add a teacher, assign them to their subject from Curriculum."><ActionForm action={A.memberAction} submit="Create account" className="grid gap-4 sm:grid-cols-2" reset><Select label="Role" name="role"><option value="teacher">Teacher</option>{user.is_owner && <option value="staff">Team</option>}</Select><Input label="Name" name="full_name" required /><Input label="Mobile number" name="phone" type="tel" required /><Input label="Email" hint="Used to log in, and question alerts go to it" name="email" type="email" /></ActionForm></Section></Page>
}
