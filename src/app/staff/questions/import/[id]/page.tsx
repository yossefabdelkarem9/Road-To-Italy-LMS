import Link from 'next/link'
import { notFound } from 'next/navigation'
import { commitImportAction } from '@/app/actions/staff'
import { ActionForm } from '@/components/action-form'
import { Page, Section, Table } from '@/components/ui'
import { dateTime } from '@/lib/format'
import { requireRole } from '@/lib/session'
import { getImport } from '@/modules/bank'

export default async function ImportReport({ params }: PageProps<'/staff/questions/import/[id]'>) {
  await requireRole('staff')
  const i = await getImport(Number((await params).id) || 0)
  if (!i) notFound()
  const r = i.report
  return <Page back={{ href: '/staff/questions/import', label: 'Upload questions' }} title={r.errors.length ? 'The file has errors' : i.committed_at ? 'File approved' : 'The file is valid'} sub={<><bdi>{i.file_name}</bdi>, {dateTime(i.committed_at ?? i.created_at)}</>}>
    {r.errors.length > 0 ? <Section title={`${r.errors.length} errors`} note="Nothing was saved. Fix them in Excel and upload it again."><Table head={['Row', 'Column', 'Problem']} empty="">{r.errors.map((e, k) => <tr key={k}><td className="num">{e.row}</td><td className="text-end">{e.column}</td><td>{e.message}</td></tr>)}</Table><Link className="btn w-fit" href="/staff/questions/import">Upload the corrected file</Link></Section>
      : <Section title={`${r.total} questions`}><p className="num">{r.added} new, {r.changed} changed, {r.same} unchanged</p>{!i.committed_at ? <ActionForm action={commitImportAction} submit="Approve questions" hidden={{ id: i.id }} /> : <Link className="link" href="/staff/questions">Question bank</Link>}<Table head={['Lesson', 'Easy', 'Hard', 'For full mocks']} empty="">{r.lessons.map((l) => <tr key={l.code}><td className="text-end">{l.code}</td><td className="num">{l.easy}</td><td className="num">{l.hard}</td><td className="num">{l.full}</td></tr>)}</Table></Section>}</Page>
}
