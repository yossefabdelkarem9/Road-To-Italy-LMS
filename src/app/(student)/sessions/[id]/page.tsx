import Link from 'next/link'
import { CoursePlayer } from '@/components/course-player'
import { SessionView } from '@/components/session-view'
import { or404 } from '@/lib/page'
import { openStudent } from '@/lib/student'
import { visibleSession } from '@/modules/sessions'

export default async function SessionPage({ params }: PageProps<'/sessions/[id]'>) {
  const { user, cohort } = await openStudent()
  const s = await or404(visibleSession(Number((await params).id) || 0, user))
  return <CoursePlayer lesson={{ id: s.lesson_id, subject_id: s.subject_id }} studentId={user.id} cohortId={cohort.id}>
    <SessionView s={s} user={user} header={<header className="flex flex-wrap items-end justify-between gap-3"><div><h1>{s.lesson}</h1><p className="text-soft">With {s.teacher}</p></div><Link className="btn btn-line" href={`/lessons/${s.lesson_id}`}>Lesson steps</Link></header>} />
  </CoursePlayer>
}
