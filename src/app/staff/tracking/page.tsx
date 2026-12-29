import { TrackingTable } from '@/components/tracking'
import { Download, Page } from '@/components/ui'
import { cohortContext } from '@/lib/staff'
import { tracking } from '@/modules/tracking'

export const metadata = { title: 'Student tracking' }
export default async function Tracking({ searchParams }: PageProps<'/staff/tracking'>) {
  const { cohort } = await cohortContext('staff')
  return <Page title="Student tracking" sub="Who is on track, who is slipping, and why." actions={<Download href="/api/export/tracking" />}><TrackingTable all={await tracking(cohort.id)} base="/staff/tracking" student="/staff/students" sp={await searchParams} /></Page>
}
