import Link from 'next/link'
import { notFound } from 'next/navigation'
import { studiedAction } from '@/app/actions/student'
import { ActionForm } from '@/components/action-form'
import { startNote } from '@/components/exam-card'
import { Line, Station } from '@/components/line'
import { StartExam } from '@/components/start-exam'
import { Page, Score, Tag } from '@/components/ui'
import { count, dateTime, duration } from '@/lib/format'
import { openStudent } from '@/lib/student'
import { sql } from '@/lib/db'
import { lessonFiles } from '@/modules/curriculum'
import type { Exam } from '@/modules/exams/catalog'
import { lessonStates, steps, type ExamProgress, type Step } from '@/modules/exams/journey'
import { lessonSessions } from '@/modules/sessions'

const TITLE: Record<Step['key'], string> = { session: 'الحصة', simple: 'الامتحان البسيط', file: 'ملف المذاكرة', hard: 'الامتحان الصعب', cumulative: 'التراكمي: الدرس واللي قبله' }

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
      {p.scores.map((s) => <p key={s.id} className="flex flex-wrap items-center gap-3 text-sm"><span>المحاولة {s.number === 1 ? 'الأولى' : 'التانية'}</span><Score value={s.score} max={s.max} /><Link className="link" href={`/attempts/${s.id}/result`}>المراجعة</Link></p>)}
      {p.open_attempt ? <Link className="btn w-fit" href={`/attempts/${p.open_attempt}`}>كمّل الامتحان</Link>
        : p.scores.length === 0 ? <><p className="text-sm text-soft">{count(e.question_count, 'سؤال', 'سؤالين', 'أسئلة')} في {duration(e.duration_seconds)}</p><StartExam examId={e.id} label="ابدأ الامتحان" note={startNote(e.duration_seconds)} /></>
        : canRetry && <StartExam examId={e.id} line label="ابدأ المحاولة التانية" note={startNote(e.duration_seconds)} />}
    </>
  }

  return (
    <Page title={l.title} sub={<><Link className="link" href={`/subjects/${l.subject_code}`}>{l.subject}</Link> · {l.chapter}</>}>
      <Line>{line.map((s, i) => (
        <Station key={s.key} state={s.state} title={TITLE[s.key]} last={i === line.length - 1}>
          {s.state === 'locked' && <p className="text-sm text-soft">{s.hint}</p>}
          {s.key === 'session' && (sessions.length === 0 ? <p className="text-sm text-soft">الميعاد لسه ماتحددش.</p> : <ul className="grid gap-2 sm:grid-cols-2">{sessions.map((c) => (
            <li key={c.id}><Link href={`/sessions/${c.id}`} className="card grid h-full gap-1 !p-3.5 text-ink no-underline hover:border-pine"><span className="flex items-center justify-between gap-2"><b className="font-medium">{c.teacher}</b>
              {c.status === 'live' ? <Tag tone="red">لايف دلوقتي</Tag> : c.recording_status === 'ready' ? <Tag tone="green">التسجيل جاهز</Tag> : c.status === 'ended' ? <Tag tone="amber">التسجيل بيتجهز</Tag> : null}</span><span className="text-sm text-soft">{dateTime(c.scheduled_start)}</span></Link></li>))}</ul>)}
          {(s.key === 'simple' || s.key === 'hard' || s.key === 'cumulative') && examBody(s.key, s.state)}
          {s.key === 'file' && s.state !== 'locked' && (files.length === 0 ? <p className="text-sm text-soft">الملف لسه بيترفع. هيظهر هنا أول ما يجهز.</p> : <>
            <ul className="flex flex-wrap gap-2">{files.map((f) => <li key={f.id}><a className="btn btn-line" href={`/api/files/${f.id}`} target="_blank" rel="noopener">افتح {f.title}</a></li>)}</ul>
            {!l.studied && <><p className="text-sm text-soft">افتح الملف وذاكره كويس. الصعب بيفتح بعد ما تدوس الزرار.</p><ActionForm action={studiedAction} submit="ذاكرت الملف" hidden={{ lesson: id }} /></>}
          </>)}
        </Station>))}
      </Line>
    </Page>
  )
}
