import { AnnouncementList } from '@/components/announcements'
import { Page } from '@/components/ui'
import { openStudent } from '@/lib/student'
import { announcements } from '@/modules/announcements'

export const metadata = { title: 'Announcements' }
export default async function Announcements() {
  const { cohort } = await openStudent()
  return <Page title="Announcements" sub="News from the team and your teachers."><AnnouncementList rows={await announcements(cohort.id)} /></Page>
}
