import { AnnounceForm, AnnouncementList } from '@/components/announcements'
import { Page } from '@/components/ui'
import { cohortContext } from '@/lib/staff'
import { announcements } from '@/modules/announcements'
import { listSubjects } from '@/modules/curriculum'

export const metadata = { title: 'Announcements' }
export default async function Announcements() {
  const { cohort } = await cohortContext('staff')
  const [rows, subjects] = await Promise.all([announcements(cohort.id), listSubjects()])
  return <Page title="Announcements" sub="Students and teachers see these on their home page and in their notifications."><AnnounceForm subjects={subjects} everyone /><AnnouncementList rows={rows} manage={() => true} /></Page>
}
