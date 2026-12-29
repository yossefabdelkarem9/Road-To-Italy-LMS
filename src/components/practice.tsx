'use client'
import { Check, X } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState, useTransition } from 'react'
import type { PracticeItem } from '@/modules/exams/practice'
import { SaveQuestion } from './save-question'

/** كويز بيصحح فورًا. مش بيتسجل ومش بيأثر على الدرجات */
export function Practice({ items }: { items: PracticeItem[] }) {
  const [at, setAt] = useState(0)
  const [picks, setPicks] = useState<number[]>([])
  const [loading, load] = useTransition()
  const router = useRouter()
  const next = useRef<HTMLButtonElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const right = (i: number) => items[i].options.some((o) => o.right && o.id === picks[i])
  const score = picks.filter((_, i) => right(i)).length
  const pick = picks[at]
  const shown = pick !== undefined
  useEffect(() => { if (shown) next.current?.focus({ preventScroll: true }) }, [shown])
  useEffect(() => { if (at) heading.current?.focus() }, [at])
  let streak = 0
  for (let i = picks.length - 1; i >= 0 && right(i); i--) streak++

  const bar = <ol className="flex gap-1.5" aria-label="Your progress">{items.map((x, i) => <li key={x.id} aria-label={`Question ${i + 1}: ${picks[i] === undefined ? 'Not yet' : right(i) ? 'Correct' : 'Wrong'}`} className={`h-2 flex-1 rounded-full ${picks[i] === undefined ? (i === at ? 'bg-azure/40' : 'bg-line') : right(i) ? 'bg-ok' : 'bg-rosso'}`} />)}</ol>
  if (at === items.length) {
    const lessons = [...new Map(items.filter((_, i) => !right(i)).map((x) => [x.lesson_id, x.lesson]))]
    return <section className="grid justify-items-start gap-6 rounded-lg border border-line bg-surface p-6 sm:p-10">
      <h1 ref={heading} tabIndex={-1} className="outline-none">Practice finished</h1><div className="w-full">{bar}</div>
      <p className="font-display text-5xl font-semibold"><span className="num">{score}</span> <span className="text-xl font-normal text-soft">out of <span className="num">{items.length}</span></span></p>
      {lessons.length > 0 ? <div className="grid gap-2"><h2>Review these lessons</h2><ul className="grid gap-1">{lessons.map(([id, title]) => <li key={id}><Link className="link" href={`/lessons/${id}`}>{title}</Link></li>)}</ul></div> : <p>All correct. Try another set or another course.</p>}
      <div className="flex flex-wrap gap-2"><button className="btn" disabled={loading} onClick={() => load(() => router.refresh())}>{loading ? 'Preparing...' : 'New set'}</button><Link className="btn btn-line" href="/practice">Change course</Link></div>
    </section>
  }
  const q = items[at]
  const ok = shown && right(at)
  return <section className="mx-auto grid w-full max-w-3xl gap-6">
    <div className="flex items-center justify-between gap-4"><h1 ref={heading} tabIndex={-1} className="!text-lg outline-none">Question <span className="num">{at + 1}</span> of <span className="num">{items.length}</span></h1><p className="num text-sm text-soft">{streak > 1 ? `${streak} correct in a row` : <bdi>{q.topic ?? q.lesson}</bdi>}</p></div>
    {bar}
    <div className="grid gap-6 rounded-lg border border-line bg-surface p-5 sm:p-8">
      <div className="question text-xl leading-relaxed" dangerouslySetInnerHTML={{ __html: q.html }} />
      {q.image && <img src={`/api/images/${q.image}`} alt="Question image" className="max-h-96 max-w-full justify-self-center rounded-md border border-line bg-white" />}
      <div role="group" aria-label="Options" className="grid gap-3">{q.options.map((o, i) => {
        const good = shown && o.right, bad = pick === o.id && !o.right
        return <button key={o.id} disabled={shown} aria-pressed={pick === o.id} onClick={() => setPicks([...picks, o.id])} className={`flex min-h-14 items-center gap-4 rounded-md border-2 px-4 py-2.5 text-start ${good ? 'border-ok bg-ok-soft' : bad ? 'border-rosso bg-blush' : shown ? 'border-line text-soft' : 'border-line hover:border-azure hover:bg-sky'}`}>
          <span className={`grid size-8 shrink-0 place-items-center rounded-full border text-sm font-medium ${good ? 'border-ok bg-ok text-white' : bad ? 'border-rosso bg-rosso text-white' : 'border-edge text-soft'}`}>{good ? <Check aria-hidden className="size-4" strokeWidth={3} /> : bad ? <X aria-hidden className="size-4" strokeWidth={3} /> : 'ABCDE'[i]}</span><span className="question min-w-0" dangerouslySetInnerHTML={{ __html: o.html }} /></button>
      })}</div>
      <div role="status">{shown && <div className={`grid gap-2 rounded-md p-4 ${ok ? 'bg-ok-soft' : 'bg-blush'}`}><b className={ok ? 'text-ok' : 'text-rosso'}>{ok ? 'Your answer is correct' : 'Your answer is wrong'}</b><div className="question" dangerouslySetInnerHTML={{ __html: q.explanation }} /></div>}</div>
      <div className="flex items-center justify-between gap-3"><Link className="text-soft" href="/practice">Leave practice</Link><span className="ms-auto"><SaveQuestion key={q.id} code={q.code} saved={q.saved} /></span>{shown && <button ref={next} className="btn" onClick={() => setAt(at + 1)}>{at < items.length - 1 ? 'Next question' : 'See result'}</button>}</div>
    </div>
  </section>
}
