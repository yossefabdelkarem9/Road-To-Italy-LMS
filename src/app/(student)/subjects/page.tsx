import { CourseTile } from '@/components/course-tile'
import { Page } from '@/components/ui'
import { courseProgress } from '@/lib/progress'
import { openStudent } from '@/lib/student'
import { listSubjects } from '@/modules/curriculum'
import { primaryTeachers } from '@/modules/enrollment'
import { lessonStates } from '@/modules/exams/journey'

export const metadata = { title: 'My courses' }
export default async function Subjects() {
  const { user, enrollment, cohort } = await openStudent()
  const [teachers, lessons, subjects] = await Promise.all([primaryTeachers(enrollment.id), lessonStates(user.id, cohort.id), listSubjects()])
  return <Page title="My courses" sub={`Every course in the ${cohort.name}.`}>
    <ul className="courses">{teachers.map((t) => <CourseTile key={t.subject_id} code={t.code} name={t.name} teacher={t.teacher} section={subjects.find((s) => s.id === t.subject_id)?.section ?? null} p={courseProgress(lessons.filter((l) => l.subject_id === t.subject_id))} />)}</ul>
  </Page>
}
