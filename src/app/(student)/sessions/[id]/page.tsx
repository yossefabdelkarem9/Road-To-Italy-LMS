import Link from 'next/link'
import { CourseOutline, OtherLessons } from '@/components/course-player'
import { StepDots } from '@/components/line'
import { Notes } from '@/components/notes'
import { SessionView } from '@/components/session-view'
import { Tag } from '@/components/ui'
import { dateTime } from '@/lib/format'
import { or404 } from '@/lib/page'
import { openStudent } from '@/lib/student'
import { lessonStates, steps } from '@/modules/exams/journey'
import { notes } from '@/modules/notes'
import { visibleSession } from '@/modules/sessions'

export default async function SessionPage({ params }: PageProps<'/sessions/[id]'>) {
  const { user, cohort } = await openStudent()
  const s = await or404(visibleSession(Number((await params).id) || 0, user))
  const [lessons, mine] = await Promise.all([lessonStates(user.id, cohort.id, { subjectId: s.subject_id }), notes(user.id, s.lesson_id)])
  const at = lessons.findIndex((l) => l.id === s.lesson_id), me = lessons[at], line = steps(me)
  const chapter = [...new Set(lessons.map((l) => l.chapter_id))].indexOf(me.chapter_id) + 1
  const live = s.status === 'live'
  return (
    <SessionView s={s} user={user} content={<CourseOutline lessons={lessons} me={me} />}
      notes={<Notes notes={mine} lessonId={s.lesson_id} sessionId={s.id} startedAt={live ? s.started_at?.getTime() : null} />}>
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0"><p className="text-sm text-soft"><Link className="text-soft hover:text-azure" href={`/subjects/${s.subject_code}`}>{s.subject}</Link>, chapter {chapter}: {me.chapter}</p>
          <h1 className="mt-1">{s.lesson}</h1><p className="mt-1 flex flex-wrap items-center gap-2 text-soft">{live && <Tag tone="red">Live now</Tag>}With {s.teacher}, {dateTime(s.started_at ?? s.scheduled_start)}</p></div>
      </header>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3 rounded-lg border border-line bg-surface p-4"><div className="grid flex-1 gap-2"><p className="font-medium">Your lesson steps</p><StepDots states={line.map((x) => x.state)} /></div><Link className="btn btn-line" href={`/lessons/${s.lesson_id}`}>Go to the lesson</Link></div>
      <OtherLessons prev={lessons[at - 1]} next={lessons[at + 1]} />
    </SessionView>
  )
}
