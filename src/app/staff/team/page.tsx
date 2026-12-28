import * as A from '@/app/actions/staff'
import { ActionForm } from '@/components/action-form'
import { Fold, Input, Page, Section, Select, Table, Tag } from '@/components/ui'
import { requireRole } from '@/lib/session'
import { currentCohort } from '@/modules/enrollment'
import { listMembers } from '@/modules/students'

export const metadata = { title: 'المدرسين والفريق' }
export default async function Team() {
  const user = await requireRole('staff')
  const rows = await listMembers((await currentCohort().catch(() => null))?.id ?? null)
  return <Page title="المدرسين والفريق">
    <div className="card"><Table head={['الاسم', 'الدور', 'الموبايل', '']} empty="">{rows.map((m) => <tr key={m.id}><td>{m.full_name} {m.disabled_at && <Tag tone="red">مقفول</Tag>}{!m.ready && <Tag tone="amber">لسه ماختارش كلمة سر</Tag>}</td><td>{m.role === 'teacher' ? `مدرس${m.subjects ? ` · ${m.subjects}` : ''}` : m.is_owner ? 'صاحب المنصة' : 'فريق'}</td><td><bdi dir="ltr" className="num">{m.phone}</bdi><br /><bdi className="text-soft">{m.email}</bdi></td><td>{(m.role === 'teacher' || user.is_owner || m.id === user.id) && <Fold title="إدارة"><div className="flex flex-wrap items-start gap-2"><ActionForm action={A.passwordLinkAction} submit="لينك كلمة السر" button="btn btn-line btn-sm" hidden={{ user: m.id }} />{user.is_owner && m.id !== user.id && <ActionForm action={A.disableAction} submit={m.disabled_at ? 'افتح الحساب' : 'اقفل الحساب'} button="btn btn-line btn-sm" hidden={{ user: m.id, on: m.disabled_at ? 0 : 1 }} confirm="متأكد؟" />}</div></Fold>}</td></tr>)}</Table></div>
    <Section title="حساب جديد" note="بعد ما تضيف مدرس، اربطه بمادته من صفحة المنهج."><ActionForm action={A.memberAction} submit="اعمل الحساب" className="grid gap-4 sm:grid-cols-2" reset><Select label="الدور" name="role"><option value="teacher">مدرس</option>{user.is_owner && <option value="staff">فريق</option>}</Select><Input label="الاسم" name="full_name" required /><Input label="الموبايل" name="phone" type="tel" dir="ltr" required /><Input label="الإيميل" hint="تنبيه الأسئلة بيوصل عليه" name="email" type="email" dir="ltr" /></ActionForm></Section></Page>
}
