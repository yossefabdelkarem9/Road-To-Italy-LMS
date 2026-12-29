import Link from 'next/link'
import { notFound } from 'next/navigation'
import { studiedAction } from '@/app/actions/student'
import { ActionForm } from '@/components/action-form'
import { CoursePlayer } from '@/components/course-player'
import { Icon, type IconName } from '@/components/icon'
import { Line, StepDots, Station } from '@/components/line'
import { StartExam } from '@/components/start-exam'
import { Score, Tag } from '@/components/ui'
import { count, dateTime, duration } from '@/lib/format'
import { STEP_NAME } from '@/lib/progress'
import { openStudent } from '@/lib/student'
import { sql } from '@/lib/db'
import { lessonFiles } from '@/modules/curriculum'
import type { Exam } from '@/modules/exams/catalog'
import { lessonStates, steps, type ExamProgress, type Step } from '@/modules/exams/journey'
import { lessonSessions } from '@/modules/sessions'

const ICON: Record<Step['key'], IconName> = { session: 'video', simple: 'exam', file: 'file', hard: 'target', cumulative: 'chart' }

export default async function Lesson({ params }: PageProps<'/lessons/[id]'>) {
  const { user, cohort } = await openStudent()
  const id = Number((await params).id) || 0
  const [l] = await lessonStates(user.id, cohort.id, { lessonId: id })
  if (!l) notFound()
  const [sessions, files, exams] = await Promise.all([lessonSessions(id, cohort.id), lessonFiles(id, cohort.id), sql<(Exam & { declined: boolean })[]>`SELECT e.*, EXISTS (SELECT 1 FROM attempts a WHERE a.exam_id = e.id AND a.student_id = ${user.id} AND a.declined_retry_at IS NOT NULL) AS declined FROM exams e WHERE lesson_id = ${id} AND cohort_id = ${cohort.id}`])
  const line = steps(l)

  const examBody = (key: 'simple' | 'hard' | 'cumulative', state: Step['state']) => {
    const e = exams.find((x) => x.kind === key)
    const p: ExamProgress = l[key]
    if (!e || state === 'locked') return null
    const canRetry = p.scores.length === 1 && !p.open_attempt && !e.declined && p.scores[0].score !== p.scores[0].max
    return <>
      {p.scores.map((s) => <p key={s.id} className="flex flex-wrap items-center gap-3 text-sm"><span>Attempt {s.number}</span><Score value={s.score} max={s.max} /><Link className="link" href={`/attempts/${s.id}/result`}>Review</Link></p>)}
      {p.open_attempt ? <Link className="btn w-fit" href={`/attempts/${p.open_attempt}`}>Resume exam</Link>
        : p.scores.length === 0 ? <><p className="text-sm text-soft">{count(e.question_count, 'question', 'questions')} in {duration(e.duration_seconds)}</p><StartExam examId={e.id} label="Start exam" seconds={e.duration_seconds} /></>
        : canRetry && <StartExam examId={e.id} line label="Start the second attempt" seconds={e.duration_seconds} />}
    </>
  }

  return (
    <CoursePlayer lesson={l} studentId={user.id} cohortId={cohort.id}>
      <header className="grid gap-4"><div><p className="text-soft">{l.chapter}</p><h1>{l.title}</h1></div>
        <div className="flex items-center gap-4"><StepDots states={line.map((s) => s.state)} /><p className="num text-sm text-soft">{line.filter((s) => s.state === 'done').length} of {line.length} steps</p></div></header>
      <Line>{line.map((s) => (
        <Station key={s.key} state={s.state} title={STEP_NAME[s.key]} icon={ICON[s.key]}>
          {s.state === 'locked' && <p className="text-sm text-soft">{s.hint}</p>}
          {s.key === 'session' && (sessions.length === 0 ? <p className="text-sm text-soft">Not scheduled yet.</p> : <ul className="grid gap-2 sm:grid-cols-2">{sessions.map((c) => (
            <li key={c.id}><Link href={`/sessions/${c.id}`} className="flex h-full flex-wrap items-center gap-3 rounded-md border border-line bg-surface p-3 text-ink no-underline hover:border-azure"><Icon name="video" className="size-6 text-azure" /><span className="min-w-32 flex-1"><b className="font-medium">{c.teacher}</b><br /><span className="text-sm text-soft">{dateTime(c.scheduled_start)}</span></span>
              {c.status === 'live' ? <Tag tone="red">Live now</Tag> : c.recording_status === 'ready' ? <Tag tone="green">Recording ready</Tag> : c.status === 'ended' ? <Tag tone="amber">Recording in progress</Tag> : null}</Link></li>))}</ul>)}
          {(s.key === 'simple' || s.key === 'hard' || s.key === 'cumulative') && examBody(s.key, s.state)}
          {s.key === 'file' && s.state !== 'locked' && (files.length === 0 ? <p className="text-sm text-soft">The file is being uploaded. It appears here as soon as it is ready.</p> : <>
            <ul className="flex flex-wrap gap-2">{files.map((f) => <li key={f.id}><a className="btn btn-line" href={`/api/files/${f.id}`} target="_blank" rel="noopener">Open {f.title}</a></li>)}</ul>
            {!l.studied && <><p className="text-sm text-soft">Open the file and study it well. The hard quiz unlocks when you press the button.</p><ActionForm action={studiedAction} submit="I studied the file" hidden={{ lesson: id }} /></>}
          </>)}
        </Station>))}
      </Line>
    </CoursePlayer>
  )
}
