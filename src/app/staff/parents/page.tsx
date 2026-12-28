import { prepareReportsAction } from '@/app/actions/staff'
import { ActionForm } from '@/components/action-form'
import { ParentMessage } from '@/components/parent-message'
import { Empty, Page, Tag } from '@/components/ui'
import { date } from '@/lib/format'
import { cohortContext } from '@/lib/staff'
import { parentReports } from '@/modules/reports'

export const metadata = { title: 'أولياء الأمور' }
export default async function Parents() {
  const { cohort } = await cohortContext('staff')
  const rows = await parentReports(cohort.id)
  return <Page title="رسايل أولياء الأمور" sub={rows[0] ? `أسبوع ${date(rows[0].week_start)} · اتبعت ${rows.filter((r) => r.sent_at).length} من ${rows.length}` : 'بتتجهز لوحدها كل جمعة الصبح.'} actions={<ActionForm action={prepareReportsAction} submit="جهز رسايل آخر 7 أيام" button="btn btn-line" />}>
    {rows.length === 0 ? <Empty>لسه مفيش رسايل.</Empty> : <ul className="grid gap-3">{rows.map((r) => <li key={r.id} className="card"><details><summary className="flex flex-wrap items-center justify-between gap-2"><span><b className="font-medium">{r.student}</b> <span className="text-soft">{r.parent_name}</span></span><Tag tone={r.sent_at ? 'green' : 'amber'}>{r.sent_at ? 'اتبعتت' : 'لسه'}</Tag></summary><div className="pt-4"><ParentMessage key={String(!!r.sent_at)} id={r.id} body={r.body} phone={r.parent_phone} sent={!!r.sent_at} /></div></details></li>)}</ul>}</Page>
}
