import Link from 'next/link'
import { count, dateTime, duration } from '@/lib/format'
import { KIND_AR } from '@/modules/exams/catalog'
import { cardState, type ExamCard as E } from '@/modules/exams/list'
import { StartExam } from './start-exam'
import { Score, Tag } from './ui'

export const startNote = (seconds: number) => `العداد بيبدأ فورًا (${duration(seconds)}) ومش بيقف لو قفلت الصفحة. تبدأ؟`

export function ExamCard({ e }: { e: E }) {
  const s = cardState(e)
  const open = e.attempts.find((a) => !a.done)
  return (
    <li className="card grid content-start gap-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div><h3>{e.title}</h3><p className="text-sm text-soft">{KIND_AR[e.kind]}{e.subject ? ` · ${e.subject}` : ''} · {count(e.question_count, 'سؤال', 'سؤالين', 'أسئلة')} · {duration(e.duration_seconds)}</p></div>
        {s === 'running' ? <Tag tone="red">شغال دلوقتي</Tag> : s === 'soon' ? <Tag tone="amber">قريب</Tag> : s === 'missed' ? <Tag>فاتك</Tag> : s === 'done' ? <Tag tone="green">خلص</Tag> : null}
      </div>
      {s === 'soon' && <p className="text-sm">بيفتح {dateTime(e.opens_at)}</p>}
      {(s === 'open' || s === 'retry') && e.closes_at && <p className="text-sm">تقدر تبدأه لحد {dateTime(e.closes_at)}</p>}
      {e.attempts.filter((a) => a.done).map((a) => <p key={a.id} className="flex flex-wrap items-center gap-3 text-sm"><span>المحاولة {a.number === 1 ? 'الأولى' : 'التانية'}</span><Score value={a.score!} max={a.max!} /><Link className="link" href={`/attempts/${a.id}/result`}>المراجعة</Link></p>)}
      {open && <Link className="btn w-fit" href={`/attempts/${open.id}`}>كمّل الامتحان</Link>}
      {s === 'open' && <StartExam examId={e.id} label="ابدأ الامتحان" note={startNote(e.duration_seconds)} />}
      {s === 'retry' && <StartExam examId={e.id} label="ابدأ المحاولة التانية" line note={startNote(e.duration_seconds)} />}
    </li>
  )
}
