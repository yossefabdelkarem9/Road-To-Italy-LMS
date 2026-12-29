import { CalendarView } from '@/components/calendar-view'
import { cohortContext } from '@/lib/staff'

export const metadata = { title: 'Calendar' }
export default async function Calendar({ searchParams }: PageProps<'/teacher/calendar'>) {
  const { user, cohort } = await cohortContext('teacher')
  return <CalendarView user={user} cohortId={cohort.id} m={(await searchParams).m} path="/teacher/calendar" />
}
