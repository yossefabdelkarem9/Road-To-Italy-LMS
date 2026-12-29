import { Lock, Trophy } from 'lucide-react'
import Link from 'next/link'
import { count, dateTime, duration } from '@/lib/format'
import { cardState, type ExamCard } from '@/modules/exams/list'
import { Icon } from './icon'
import { StartExam } from './start-exam'
import { Score } from './ui'

/** امتحان شابتر أو تراكمي جوه محتوى الكورس. من غير e = لسه مافتحش */
export function ExamRow({ e, title, covers, locked, big }: { e?: ExamCard; title: string; covers: string; locked: string; big?: boolean }) {
  const s = e && cardState(e)
  const open = e?.attempts.find((a) => !a.done)
  const best = e?.attempts.filter((a) => a.done).toSorted((a, b) => b.score! - a.score!)[0]
  const I = big ? Trophy : null
  return <div className={`flex flex-wrap items-center gap-x-4 gap-y-3 px-5 ${big ? 'border-s-4 border-s-ochre bg-sand/45 py-5' : 'py-3.5'}`}>
    <span className={`grid shrink-0 place-items-center rounded-full ${big ? 'size-10 bg-sand text-ochre' : 'size-7 text-soft'}`}>{!e ? <Lock aria-hidden className="size-4" /> : I ? <I aria-hidden className="size-5" /> : <Icon name="exam" className="size-5 text-azure" />}</span>
    <div className="min-w-40 flex-1"><b className="font-medium">{title}</b><p className="text-sm text-soft">{covers}{e && `, ${count(e.question_count, 'question', 'questions')} in ${duration(e.duration_seconds)}`}</p></div>
    {!e ? <span className="text-sm text-soft">{locked}</span> : <span className="flex flex-wrap items-center gap-3 text-sm">
      {best && <><Score value={best.score!} max={best.max!} /><Link className="link" href={`/attempts/${best.id}/result`}>Review</Link></>}
      {open ? <Link className="btn btn-sm" href={`/attempts/${open.id}`}>Resume exam</Link>
        : s === 'open' ? <StartExam examId={e.id} label="Start exam" seconds={e.duration_seconds} />
        : s === 'retry' ? <StartExam examId={e.id} line label="Start the second attempt" seconds={e.duration_seconds} />
        : s === 'soon' ? <span className="text-soft">Opens {dateTime(e.opens_at)}</span> : null}</span>}
  </div>
}
