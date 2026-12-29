import { prepareReportsAction } from '@/app/actions/staff'
import { ActionForm } from '@/components/action-form'
import { ParentMessage } from '@/components/parent-message'
import { Empty, Page, Tag } from '@/components/ui'
import { date } from '@/lib/format'
import { cohortContext } from '@/lib/staff'
import { parentReports } from '@/modules/reports'

export const metadata = { title: 'Parents' }
export default async function Parents() {
  const { cohort } = await cohortContext('staff')
  const rows = await parentReports(cohort.id)
  return <Page title="Parent messages" sub={rows[0] ? `Week of ${date(rows[0].week_start)}, sent ${rows.filter((r) => r.sent_at).length} of ${rows.length}` : 'Prepared automatically every Friday morning.'} actions={<ActionForm action={prepareReportsAction} submit="Prepare messages for the last 7 days" button="btn btn-line" />}>
    {rows.length === 0 ? <Empty>No messages yet.</Empty> : <ul className="grid gap-3">{rows.map((r) => <li key={r.id} className="card"><details><summary className="flex flex-wrap items-center justify-between gap-2"><span><b className="font-medium">{r.student}</b> <span className="text-soft">{r.parent_name}</span></span><Tag tone={r.sent_at ? 'green' : 'amber'}>{r.sent_at ? 'Sent' : 'Not yet'}</Tag></summary><div className="pt-4"><ParentMessage key={String(!!r.sent_at)} id={r.id} body={r.body} phone={r.parent_phone} sent={!!r.sent_at} /></div></details></li>)}</ul>}</Page>
}
