import { ClassList } from '@/components/class-list'
import { SessionForm } from '@/components/session-form'
import { Fold, Page } from '@/components/ui'
import { cohortContext } from '@/lib/staff'
import { allSessions } from '@/modules/sessions'

export const metadata = { title: 'Classes' }
export default async function Sessions({ searchParams }: PageProps<'/staff/sessions'>) {
  const { cohort } = await cohortContext('staff')
  const rows = await allSessions(cohort.id)
  return <Page title="Classes" sub="Open a class to start it, end it, or add its recording."><div className="card"><Fold title="Add class" open={rows.length === 0}><SessionForm cohortId={cohort.id} /></Fold></div><ClassList rows={rows} base="/staff/sessions" tab={(await searchParams).tab} /></Page>
}
