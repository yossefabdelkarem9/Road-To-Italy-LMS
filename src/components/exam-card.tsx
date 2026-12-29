import Link from 'next/link'
import { count, dateTime, duration } from '@/lib/format'
import { KIND_NAME } from '@/modules/exams/catalog'
import { cardState, type ExamCard as E } from '@/modules/exams/list'
import { StartExam } from './start-exam'
import { Score, Tag } from './ui'

export function ExamCard({ e }: { e: E }) {
  const s = cardState(e)
  const open = e.attempts.find((a) => !a.done)
  return (
    <li className="card grid content-start gap-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div><h3 className="!text-lg">{e.title}</h3><p className="text-sm text-soft">{KIND_NAME[e.kind]}{e.subject ? `, ${e.subject}` : ''}, {count(e.question_count, 'question', 'questions')}, {duration(e.duration_seconds)}</p></div>
        {s === 'running' ? <Tag tone="red">In progress</Tag> : s === 'soon' ? <Tag tone="amber">Soon</Tag> : s === 'missed' ? <Tag>Missed</Tag> : s === 'done' ? <Tag tone="green">Done</Tag> : null}
      </div>
      {s === 'soon' && <p className="text-sm">Opens {dateTime(e.opens_at)}</p>}
      {(s === 'open' || s === 'retry') && e.closes_at && <p className="text-sm">You can start it until {dateTime(e.closes_at)}</p>}
      {e.attempts.filter((a) => a.done).map((a) => <p key={a.id} className="flex flex-wrap items-center gap-3 text-sm"><span>Attempt {a.number}</span><Score value={a.score!} max={a.max!} /><Link className="link" href={`/attempts/${a.id}/result`}>Review</Link></p>)}
      {open && <Link className="btn w-fit" href={`/attempts/${open.id}`}>Resume exam</Link>}
      {s === 'open' && <StartExam examId={e.id} label="Start exam" seconds={e.duration_seconds} />}
      {s === 'retry' && <StartExam examId={e.id} label="Start the second attempt" line seconds={e.duration_seconds} />}
    </li>
  )
}
