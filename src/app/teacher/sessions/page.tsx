import { ClassList } from '@/components/class-list'
import { Page } from '@/components/ui'
import { cohortContext } from '@/lib/staff'
import { allSessions } from '@/modules/sessions'

export const metadata = { title: 'Classes' }
export default async function Sessions({ searchParams }: PageProps<'/teacher/sessions'>) {
  const { user, cohort } = await cohortContext('teacher')
  const rows = (await allSessions(cohort.id, user.id)).filter((s) => s.status !== 'cancelled')
  return <Page title="Classes" sub="Every class in your subjects, yours and your colleagues’"><ClassList rows={rows} base="/teacher/sessions" tab={(await searchParams).tab} /></Page>
}
