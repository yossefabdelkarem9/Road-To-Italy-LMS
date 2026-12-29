import { AnnounceForm, AnnouncementList } from '@/components/announcements'
import { Page } from '@/components/ui'
import { cohortContext } from '@/lib/staff'
import { announcements, teacherSubjects } from '@/modules/announcements'

export const metadata = { title: 'Announcements' }
export default async function Announcements() {
  const { user, cohort } = await cohortContext('teacher')
  const [rows, subjects] = await Promise.all([announcements(cohort.id, { teacherId: user.id }), teacherSubjects(user.id, cohort.id)])
  return <Page title="Announcements" sub="Write to every student in one of your courses. You also see news from the team here.">
    {subjects.length > 0 && <AnnounceForm subjects={subjects} everyone={false} />}<AnnouncementList rows={rows} manage={(a) => a.author_id === user.id} /></Page>
}
