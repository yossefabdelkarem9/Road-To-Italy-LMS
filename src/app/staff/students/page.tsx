import Form from 'next/form'
import Link from 'next/link'
import { renewAction } from '@/app/actions/staff'
import { ACCESS_AR, AccessTag } from '@/components/access-tag'
import { ActionForm } from '@/components/action-form'
import { Download, Fold, Input, Page, Select, Table, Tag } from '@/components/ui'
import { cohortContext } from '@/lib/staff'
import { formerStudents, listStudents } from '@/modules/students'

export const metadata = { title: 'Students' }
export default async function Students({ searchParams }: PageProps<'/staff/students'>) {
  const { cohort } = await cohortContext('staff')
  const sp = await searchParams
  const q = typeof sp.q === 'string' ? sp.q.trim() : ''
  const access = typeof sp.access === 'string' && sp.access in ACCESS_AR ? sp.access : ''
  const [rows, former] = await Promise.all([listStudents(cohort.id, { q, access }), formerStudents(cohort.id)])
  return <Page title="Students" sub={`${cohort.name}, ${rows.length} students`} actions={<Download href="/api/export/students" />}>
    <Form action="/staff/students" className="flex flex-wrap items-end gap-3"><Input label="Name, number or email" name="q" type="search" defaultValue={q} /><Select label="Status" name="access" defaultValue={access}><option value="">All</option>{Object.entries(ACCESS_AR).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select><button className="btn btn-line">Search</button></Form>
    <div className="card"><Table head={['Student', 'Mobile number', 'Status', 'Devices']} empty="No students match. Students sign themselves up from the sign-up page.">{rows.map((s) => <tr key={s.id}><td><Link className="link" href={`/staff/students/${s.id}`}>{s.full_name}</Link> {s.is_renewal && <Tag>Renewal</Tag>}</td><td className="num"><bdi>{s.phone}</bdi></td><td><AccessTag a={s.access} /></td><td className="num">{s.devices} of 2</td></tr>)}</Table></div>
    {former.length > 0 && <Fold title={`Students of past intakes (${former.length})`}><div className="card"><Table head={['Student', 'Payment', '']} empty="">{former.map((s) => <tr key={s.id}><td>{s.full_name} <bdi className="num text-soft">{s.phone}</bdi></td><td>{s.cohort}</td><td><ActionForm action={renewAction} submit="Renew at half price" button="btn btn-line btn-sm" hidden={{ student: s.id }} /></td></tr>)}</Table></div></Fold>}
  </Page>
}
