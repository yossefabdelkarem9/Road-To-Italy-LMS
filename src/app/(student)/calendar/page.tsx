import { CalendarView } from '@/components/calendar-view'
import { openStudent } from '@/lib/student'

export const metadata = { title: 'Calendar' }
export default async function Calendar({ searchParams }: PageProps<'/calendar'>) {
  const { user, cohort } = await openStudent()
  return <CalendarView user={user} cohortId={cohort.id} m={(await searchParams).m} path="/calendar" />
}
