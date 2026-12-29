import { TrackingTable } from '@/components/tracking'
import { Download, Page } from '@/components/ui'
import { cohortContext } from '@/lib/staff'
import { tracking } from '@/modules/tracking'

export const metadata = { title: 'My students' }
export default async function Students({ searchParams }: PageProps<'/teacher/students'>) {
  const { user, cohort } = await cohortContext('teacher')
  return <Page title="My students" sub="Students who chose you as their main teacher. Classes, quizzes and averages are from your courses only." actions={<Download href="/api/export/tracking" />}><TrackingTable all={await tracking(cohort.id, { teacherId: user.id })} base="/teacher/students" student="/teacher/students" sp={await searchParams} /></Page>
}
