'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { attemptForRunner } from '@/modules/exams/attempts'

type Attempt = NonNullable<Awaited<ReturnType<typeof attemptForRunner>>>
type Pending = Record<number, { optionId: number | null; seq: number }>
const SECTION: Record<string, string> = { reading: 'Reading & general knowledge', logic: 'Logical reasoning', biology: 'Biology', chemistry: 'Chemistry', physics_math: 'Physics & mathematics' }

const clock = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000))
  const p = (n: number) => String(n).padStart(2, '0')
  return s >= 3600 ? `${Math.floor(s / 3600)}:${p(Math.floor(s / 60) % 60)}:${p(s % 60)}` : `${p(Math.floor(s / 60))}:${p(s % 60)}`
}

export function ExamRunner({ attempt }: { attempt: Attempt }) {
  const key = `attempt-${attempt.id}`
  const { items } = attempt
  const [answers, setAnswers] = useState<Record<number, number | null>>(() => Object.fromEntries(items.map((i) => [i.position, i.chosen])))
  const [at, setAt] = useState(0)
  const [deadline, setDeadline] = useState(attempt.deadlineAt)
  const [left, setLeft] = useState(attempt.deadlineAt - attempt.serverNow)
  const [save, setSave] = useState<'saved' | 'saving' | 'offline'>('saved')
  const [ending, setEnding] = useState(false)
  const [error, setError] = useState('')
  const pending = useRef<Pending>({})
  const seq = useRef(Math.max(0, ...items.map((i) => i.seq)))
  const offset = useRef(0)
  const flushing = useRef<Promise<void> | null>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)

  const persist = () => { try { localStorage.setItem(key, JSON.stringify(pending.current)) } catch { /* وضع التصفح الخفي */ } }
  const finish = useCallback(() => { try { localStorage.removeItem(key) } catch { /* عادي */ } window.location.replace(`/attempts/${attempt.id}/result`) }, [attempt.id, key])

  const flush = useCallback((): Promise<void> => {
    if (flushing.current) return flushing.current
    const run = async () => {
      while (Object.keys(pending.current).length) {
        setSave('saving')
        const sent = { ...pending.current }
        try {
          const res = await fetch(`/api/attempts/${attempt.id}/answers`, {
            method: 'PUT', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(15_000),
            body: JSON.stringify({ answers: Object.entries(sent).map(([p, a]) => ({ position: Number(p), ...a })) }),
          })
          if (res.status === 409 || res.status === 404) return finish()
          if (res.status === 401) { setError('الدخول انتهى. ادخل تاني من صفحة تانية وارجع هنا، إجاباتك محفوظة على الجهاز.'); setSave('offline'); return }
          if (!res.ok) throw new Error()
          const r = await res.json()
          setError('')
          setDeadline(Date.parse(r.deadlineAt)); offset.current = Date.parse(r.serverNow) - Date.now()
          for (const [p, a] of Object.entries(sent)) if (pending.current[+p]?.seq === a.seq) delete pending.current[+p]
          persist()
          // حد غير الإجابة من جهاز تاني: السيرفر هو المرجع
          if (r.accepted.length < Object.keys(sent).length) return window.location.reload()
        } catch { setSave('offline'); return }
      }
      setSave('saved')
    }
    flushing.current = run().finally(() => { flushing.current = null })
    return flushing.current
  }, [attempt.id, finish])

  useEffect(() => {
    offset.current = attempt.serverNow - Date.now()
    try {
      // إجابات اتحفظت على الجهاز قبل ما الصفحة تتقفل
      const stored: Pending = JSON.parse(localStorage.getItem(key) ?? '{}')
      for (const [p, a] of Object.entries(stored)) {
        const item = items[+p - 1]
        if (!item || a.seq <= item.seq) continue
        pending.current[+p] = a
        seq.current = Math.max(seq.current, a.seq)
        setAnswers((x) => ({ ...x, [+p]: a.optionId }))
      }
    } catch { /* تخزين تالف */ }
    flush()
    const retry = setInterval(flush, 5000)
    window.addEventListener('online', flush)
    return () => { clearInterval(retry); window.removeEventListener('online', flush) }
  }, [attempt.serverNow, flush, items, key])

  const submit = useCallback(async () => {
    setEnding(true); setError('')
    await flush()
    try {
      // مانسلمش وفيه إجابة لسه ماوصلتش السيرفر
      if (Object.keys(pending.current).length) throw new Error()
      const res = await fetch(`/api/attempts/${attempt.id}/submit`, { method: 'POST', signal: AbortSignal.timeout(15_000) })
      if (!res.ok) throw new Error()
      finish()
    } catch { setError('مقدرناش نسلم دلوقتي. إجاباتك محفوظة على الجهاز. لما النت يرجع دوس «سلّم» تاني.'); setEnding(false) }
  }, [attempt.id, finish, flush])

  // العداد من وقت السيرفر، فتغيير ساعة الموبايل مالوش تأثير
  useEffect(() => {
    const tick = () => setLeft(deadline - (Date.now() + offset.current))
    tick()
    const t = setInterval(tick, 500)
    return () => clearInterval(t)
  }, [deadline])
  // لما الوقت يخلص نسأل السيرفر الأول: ممكن يكون فيه تمديد
  const over = left <= 0
  useEffect(() => {
    if (!over) return
    const end = async () => {
      await flush()
      const r = await fetch(`/api/attempts/${attempt.id}`, { signal: AbortSignal.timeout(15_000) }).catch(() => null)
      if (r?.status === 409) return finish()
      const a = r?.ok ? await r.json() : null
      if (a && a.deadlineAt > a.serverNow) { offset.current = a.serverNow - Date.now(); setDeadline(a.deadlineAt) } else if (a) submit()
    }
    end()
    const t = setInterval(end, 5000)
    return () => clearInterval(t)
  }, [over, attempt.id, finish, flush, submit])

  const choose = (position: number, id: number) => {
    const next = answers[position] === id ? null : id
    setAnswers((a) => ({ ...a, [position]: next }))
    pending.current[position] = { optionId: next, seq: ++seq.current }
    persist(); flush()
  }
  const go = (i: number) => { setAt(i); dialog.current?.close(); window.scrollTo(0, 0); heading.current?.focus({ preventScroll: true }) }

  const item = items[at]
  const blank = items.filter((i) => answers[i.position] === null)
  const low = left < 5 * 60_000
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-10 bg-pine-deep text-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-2.5">
          <div className="min-w-0"><p className="truncate font-medium">{attempt.title}</p>
            <p role="status" className={`text-xs ${save === 'offline' ? 'text-[#ffd98a]' : 'text-white/75'}`}>{save === 'saved' ? 'كل إجاباتك محفوظة' : save === 'saving' ? 'بيتحفظ...' : 'مفيش نت. كمّل، وهنبعت إجاباتك لما يرجع'}</p></div>
          <p role="timer" aria-label="الوقت الفاضل" dir="ltr" className={`num rounded-lg px-3 py-1 font-display text-xl font-semibold ${low ? 'bg-rosso' : 'bg-white/10'}`}>{clock(left)}</p>
        </div>
        <div className="h-1 bg-white/15"><div className="h-full bg-white" style={{ width: `${(100 * (items.length - blank.length)) / items.length}%` }} /></div>
      </header>

      <main className="mx-auto grid w-full max-w-3xl flex-1 content-start gap-5 px-4 py-6">
        <div className="flex items-center justify-between gap-3"><h1 ref={heading} tabIndex={-1} className="!text-lg outline-none">سؤال <span className="num">{at + 1}</span> من <span className="num">{items.length}</span></h1>{item.section && <span className="tag bg-leaf text-pine" dir="ltr">{SECTION[item.section]}</span>}</div>
        {error && <p role="alert" className="rounded-lg bg-blush px-3 py-2 text-rosso">{error}</p>}
        <div className="question text-lg" lang="en" dangerouslySetInnerHTML={{ __html: item.html }} />
        {item.image && <img src={`/api/images/${item.image}`} alt="صورة السؤال" className="max-h-96 max-w-full justify-self-center rounded-lg border border-line bg-white" />}
        <div role="group" aria-label="الاختيارات" className="grid gap-2.5" dir="ltr" lang="en">{item.options.map((o, i) => {
          const on = answers[item.position] === o.id
          return <button key={o.id} aria-pressed={on} onClick={() => choose(item.position, o.id)} disabled={ending} className={`flex min-h-13 items-center gap-3 rounded-lg border-2 px-3.5 py-2.5 text-start ${on ? 'border-pine bg-leaf' : 'border-line bg-white hover:border-pine/50'}`}>
            <span className={`grid size-7 shrink-0 place-items-center rounded-full text-sm font-medium ${on ? 'bg-pine text-white' : 'bg-mist text-soft'}`}>{'ABCDE'[i]}</span><span className="question min-w-0" dangerouslySetInnerHTML={{ __html: o.html }} /></button>
        })}</div>
        <p className="text-sm text-soft">الصح <bdi dir="ltr">+1.5</bdi> والغلط <bdi dir="ltr">−0.4</bdi> والفاضي صفر. دوس على اختيارك تاني عشان تلغيه.</p>
      </main>

      <footer className="sticky bottom-0 border-t border-line bg-white pb-[env(safe-area-inset-bottom)]">
        <div className="mx-auto grid max-w-3xl grid-cols-3 gap-2 px-4 py-3">
          <button className="btn btn-line" disabled={at === 0} onClick={() => go(at - 1)}>السابق</button>
          <button className="btn btn-line" onClick={() => dialog.current?.showModal()}>كل الأسئلة</button>
          {at < items.length - 1 ? <button className="btn" onClick={() => go(at + 1)}>التالي</button> : <button className="btn btn-red" onClick={() => dialog.current?.showModal()}>تسليم</button>}
        </div>
      </footer>

      <dialog ref={dialog} aria-labelledby="map-title" className="m-auto w-[min(32rem,calc(100vw-2rem))] rounded-xl p-5 backdrop:bg-ink/60">
        <div className="grid gap-4">
          <h2 id="map-title">كل الأسئلة</h2>
          <ol className="grid grid-cols-6 gap-2 sm:grid-cols-10">{items.map((x, i) => <li key={x.position}><button onClick={() => go(i)} aria-label={`سؤال ${i + 1}، ${answers[x.position] === null ? 'فاضي' : 'متجاوب'}`} aria-current={i === at || undefined}
            className={`num h-11 w-full rounded-lg border-2 text-sm ${answers[x.position] === null ? 'border-line bg-white' : 'border-pine bg-pine text-white'} ${i === at ? 'ring-3 ring-rosso/60' : ''}`}>{i + 1}</button></li>)}</ol>
          <p>{blank.length ? <>لسه <b className="num">{blank.length}</b> من غير إجابة. لو سلمت، مش هتقدر ترجع لهم.</> : 'جاوبت على كل الأسئلة.'}</p>
          <div className="flex flex-wrap gap-2"><button className="btn btn-red" disabled={ending} onClick={submit}>{ending ? 'بنسلم...' : 'سلّم الامتحان'}</button><button className="btn btn-line" onClick={() => dialog.current?.close()}>كمّل حل</button></div>
          {error && <p role="alert" className="text-sm text-rosso">{error}</p>}
        </div>
      </dialog>
    </div>
  )
}
