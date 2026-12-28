import Form from 'next/form'
import Link from 'next/link'
import { renewAction } from '@/app/actions/staff'
import { ACCESS_AR, AccessTag } from '@/components/access-tag'
import { ActionForm } from '@/components/action-form'
import { Fold, Input, Page, Select, Table, Tag } from '@/components/ui'
import { cohortContext } from '@/lib/staff'
import { formerStudents, listStudents } from '@/modules/students'

export const metadata = { title: 'الطلبة' }
export default async function Students({ searchParams }: PageProps<'/staff/students'>) {
  const { cohort } = await cohortContext('staff')
  const sp = await searchParams
  const q = typeof sp.q === 'string' ? sp.q.trim() : ''
  const access = typeof sp.access === 'string' && sp.access in ACCESS_AR ? sp.access : ''
  const [rows, former] = await Promise.all([listStudents(cohort.id, { q, access }), formerStudents(cohort.id)])
  return <Page title="الطلبة" sub={`${cohort.name} · ${rows.length} طالب`}>
    <Form action="/staff/students" className="flex flex-wrap items-end gap-3"><Input label="اسم أو رقم" name="q" type="search" defaultValue={q} /><Select label="الحالة" name="access" defaultValue={access}><option value="">الكل</option>{Object.entries(ACCESS_AR).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select><button className="btn btn-line">دور</button></Form>
    <div className="card"><Table head={['الطالب', 'الموبايل', 'الحالة', 'الأجهزة']} empty="مفيش طلبة بالمواصفات دي. الطالب بيسجل نفسه من صفحة التسجيل.">{rows.map((s) => <tr key={s.id}><td><Link className="link" href={`/staff/students/${s.id}`}>{s.full_name}</Link> {s.is_renewal && <Tag>تجديد</Tag>}</td><td className="num"><bdi dir="ltr">{s.phone}</bdi></td><td><AccessTag a={s.access} /></td><td className="num">{s.devices} من 2</td></tr>)}</Table></div>
    {former.length > 0 && <Fold title={`طلبة الدفعات اللي فاتت (${former.length})`}><div className="card"><Table head={['الطالب', 'الدفعة', '']} empty="">{former.map((s) => <tr key={s.id}><td>{s.full_name} <bdi dir="ltr" className="num text-soft">{s.phone}</bdi></td><td>{s.cohort}</td><td><ActionForm action={renewAction} submit="جدد بنص التمن" button="btn btn-line btn-sm" hidden={{ student: s.id }} /></td></tr>)}</Table></div></Fold>}
  </Page>
}
