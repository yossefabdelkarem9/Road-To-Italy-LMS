'use client'
import { Check, RotateCcw, X } from 'lucide-react'
import { useState } from 'react'

const QUESTIONS = [
  { subject: 'Biology', stem: 'A double-stranded DNA molecule contains 30% adenine. What percentage of its bases is guanine?', options: ['30%', '20%', '40%', '60%', '70%'], right: 1, why: 'A pairs with T, so A + T = 60%. The remaining 40% is shared equally by G and C: 20% each.' },
  { subject: 'Logic', stem: 'All surgeons are doctors. Some doctors are teachers. Which statement must be true?', options: ['Some surgeons are teachers', 'All teachers are doctors', 'No surgeon is a teacher', 'All doctors are surgeons', 'None of these'], right: 4, why: 'The doctors who teach may or may not be surgeons, so none of the first four statements must be true.' },
  { subject: 'Physics', stem: 'A car accelerates uniformly from rest and reaches 20 m/s in 5 s. How far does it travel in that time?', options: ['20 m', '100 m', '50 m', '4 m', '200 m'], right: 2, why: 'The average speed is 10 m/s. In 5 s the car travels 10 × 5 = 50 m.' },
]

/** سؤال حقيقي الزائر يحله قبل ما يسجل، بنفس تصحيح IMAT */
export function TryQuestion() {
  const [at, setAt] = useState(0)
  const [picks, setPicks] = useState<number[]>([])
  const end = at === QUESTIONS.length
  const q = QUESTIONS[Math.min(at, QUESTIONS.length - 1)]
  const pick = picks[at]
  const right = picks.filter((p, i) => p === QUESTIONS[i].right).length
  const total = (right * 15 - (picks.length - right) * 4) / 10
  return (
    <section aria-label="Try IMAT questions" className="grid content-start gap-4 rounded-lg bg-surface p-5 text-ink sm:p-7">
      <div className="flex items-center justify-between gap-3"><h2 className="!text-base">{end ? 'Your score' : `Try it yourself: ${q.subject}`}</h2><p className="num text-sm text-soft">{end ? '3 of 3' : `Question ${at + 1} of 3`}</p></div>
      <div className="flex gap-1.5" aria-hidden>{QUESTIONS.map((x, i) => <span key={i} className={`h-1.5 flex-1 rounded-full ${picks[i] === undefined ? 'bg-line' : picks[i] === x.right ? 'bg-ok' : 'bg-rosso'}`} />)}</div>
      {end ? <div className="grid justify-items-start gap-4 py-4">
        <p className="font-display text-4xl font-semibold"><bdi className="num">{String(total).replace('-', '−')}</bdi> <span className="text-lg font-normal text-soft">out of 4.5</span></p>
        <p>{right === 3 ? 'Excellent. Course questions start here and get harder.' : `You got ${right} right. Each mistake on the IMAT costs 0.4, so it matters to know when to skip.`}</p>
        <button className="btn btn-line" onClick={() => { setAt(0); setPicks([]) }}><RotateCcw aria-hidden className="size-4" />Try again</button>
      </div> : <>
        <p className="question min-h-20 text-lg">{q.stem}</p>
        <div role="group" aria-label="Options" className="grid gap-2">{q.options.map((o, i) => {
          const shown = pick !== undefined, ok = shown && i === q.right, bad = shown && i === pick && !ok
          return <button key={o} disabled={shown} aria-pressed={pick === i} onClick={() => setPicks([...picks, i])} className={`flex min-h-11 items-center gap-3 rounded-md border px-3 py-1.5 text-start ${ok ? 'border-ok bg-ok-soft' : bad ? 'border-rosso bg-blush' : shown ? 'border-line text-soft' : 'border-edge hover:border-azure hover:bg-sky'}`}>
            <span className="text-sm font-medium text-soft">{'ABCDE'[i]}</span><span className="question flex-1">{o}</span>{ok && <Check aria-label="Correct" className="size-5 text-ok" />}{bad && <X aria-label="Wrong" className="size-5 text-rosso" />}</button>
        })}</div>
        <div role="status" className="min-h-24">{pick !== undefined && <div className="grid gap-3"><p className="question text-sm">{q.why}</p><button className="btn w-fit" onClick={() => setAt(at + 1)}>{at < 2 ? 'Next question' : 'See your score'}</button></div>}</div>
      </>}
    </section>
  )
}
