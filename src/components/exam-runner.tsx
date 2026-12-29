'use client'
import { Check, ChevronLeft, ChevronRight, CloudOff, Flag, LayoutGrid, Strikethrough } from 'lucide-react'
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
  // علامات الطالب لنفسه: على الجهاز بس، ومالهاش علاقة بالدرجة
  const [flags, setFlags] = useState<number[]>([])
  const [out, setOut] = useState<number[]>([])
  const [error, setError] = useState('')
  const pending = useRef<Pending>({})
  const seq = useRef(Math.max(0, ...items.map((i) => i.seq)))
  const offset = useRef(0)
  const flushing = useRef<Promise<void> | null>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)

  const persist = () => { try { localStorage.setItem(key, JSON.stringify(pending.current)) } catch { /* وضع التصفح الخفي */ } }
  const finish = useCallback(() => { try { localStorage.removeItem(key); localStorage.removeItem(`${key}-marks`) } catch { /* عادي */ } window.location.replace(`/attempts/${attempt.id}/result`) }, [attempt.id, key])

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
          if (res.status === 401) { setError('You were logged out. Log in from another tab and come back here. Your answers are saved on this device.'); setSave('offline'); return }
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
      const marks = JSON.parse(localStorage.getItem(`${key}-marks`) ?? '{}')
      if (Array.isArray(marks.flags)) setFlags(marks.flags)
      if (Array.isArray(marks.out)) setOut(marks.out)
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
    } catch { setError('We could not submit just now. Your answers are saved on this device. When you are back online, press “Submit” again.'); setEnding(false) }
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
  const mark = (f: number[], o: number[]) => { setFlags(f); setOut(o); try { localStorage.setItem(`${key}-marks`, JSON.stringify({ flags: f, out: o })) } catch { /* وضع التصفح الخفي */ } }
  const toggle = (list: number[], n: number) => list.includes(n) ? list.filter((x) => x !== n) : [...list, n]

  const item = items[at]
  const blank = items.filter((i) => answers[i.position] === null)
  const low = left < 5 * 60_000
  const flagged = flags.includes(item.position)

  // الكيبورد: A–E أو 1–5 للاختيار، الأسهم للتنقل، F للعلامة
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || ending || dialog.current?.open) return
      // e.code عشان يشتغل والكيبورد عربي
      const n = e.code.startsWith('Digit') ? Number(e.code[5]) - 1 : 'ABCDE'.indexOf(e.code.replace('Key', ''))
      if (n >= 0 && item.options[n]) choose(item.position, item.options[n].id)
      else if (e.code === 'KeyF') mark(toggle(flags, item.position), out)
      else if (e.code === 'ArrowRight' && at < items.length - 1) go(at + 1)
      else if (e.code === 'ArrowLeft' && at > 0) go(at - 1)
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const cells = <ol className="grid grid-cols-6 gap-2 sm:grid-cols-8 lg:grid-cols-6">{items.map((x, i) => { const f = flags.includes(x.position), done = answers[x.position] !== null; return <li key={x.position}><button onClick={() => go(i)} aria-label={`Question ${i + 1}, ${done ? 'answered' : 'blank'}${f ? ', flagged' : ''}`} aria-current={i === at || undefined}
    className={`num relative h-10 w-full rounded-md border text-sm font-medium ${done ? 'border-azure bg-azure text-white' : 'border-edge bg-surface hover:border-azure'} ${i === at ? 'outline-2 outline-offset-2 outline-azure' : ''}`}>{i + 1}{f && <Flag aria-hidden className="absolute -end-1 -top-1 size-4 fill-[#f0a500] text-[#855900]" />}</button></li> })}</ol>
  const status = <p className="num text-sm text-soft">Answered {items.length - blank.length} of {items.length}{flags.length > 0 && `, flagged ${flags.length}`}</p>
  return (
    <div className="flex min-h-dvh flex-col bg-surface">
      <header className="sticky top-0 z-10 bg-navy text-white">
        <div className="wrap flex h-16 items-center justify-between gap-3">
          <div className="min-w-0"><p className="truncate font-display font-medium">{attempt.title}</p>
            <p role="status" className={`flex items-center gap-1.5 text-xs ${save === 'offline' ? 'text-[#ffd98a]' : 'text-white/80'}`}>{save === 'offline' ? <CloudOff aria-hidden className="size-3.5" /> : <Check aria-hidden className="size-3.5" />}{save === 'saved' ? 'All answers saved' : save === 'saving' ? 'Saving...' : 'You are offline. Keep going, and we will send your answers when you reconnect'}</p></div>
          <div className="flex items-center gap-3"><p role="timer" aria-label="Time left" className={`num rounded-md px-3 py-1.5 font-display text-xl font-semibold ${low ? 'bg-rosso' : 'bg-white/10'}`}>{clock(left)}</p>
            <button className="btn btn-white btn-sm max-lg:hidden" onClick={() => dialog.current?.showModal()}>Finish and submit</button></div>
        </div>
        <div className="h-1 bg-white/15"><div className="h-full bg-[#8fc0ff]" style={{ width: `${(100 * (items.length - blank.length)) / items.length}%` }} /></div>
      </header>

      <div className="wrap grid flex-1 items-start gap-10 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <main className="mx-auto grid w-full max-w-3xl content-start gap-6 py-6 lg:py-10">
          <div className="flex flex-wrap items-center gap-3"><h1 ref={heading} tabIndex={-1} className="!text-lg outline-none">Question <span className="num">{at + 1}</span> of <span className="num">{items.length}</span></h1>{item.section && <span className="tag bg-sky text-azure">{SECTION[item.section]}</span>}
            <button aria-pressed={flagged} onClick={() => mark(toggle(flags, item.position), out)} className={`ms-auto flex min-h-10 items-center gap-2 rounded-md px-3 text-sm ${flagged ? 'bg-sand font-medium text-ochre' : 'text-soft hover:bg-paper'}`}><Flag aria-hidden className={`size-4 ${flagged ? 'fill-[#f0a500]' : ''}`} />{flagged ? 'Flagged' : 'Flag for review'}</button></div>
          {error && <p role="alert" className="rounded-md bg-blush px-3 py-2 text-rosso">{error}</p>}
          <div className="question text-xl leading-relaxed" dangerouslySetInnerHTML={{ __html: item.html }} />
          {item.image && <img src={`/api/images/${item.image}`} alt="Question image" className="max-h-96 max-w-full justify-self-center rounded-md border border-line bg-surface" />}
          <div role="group" aria-label="Options" className="grid gap-3">{item.options.map((o, i) => {
            const on = answers[item.position] === o.id, off = out.includes(o.id) && !on
            return <div key={o.id} className={`flex items-stretch rounded-md border-2 ${on ? 'border-azure bg-sky' : 'border-line bg-surface hover:border-edge'}`}>
              <button aria-pressed={on} onClick={() => choose(item.position, o.id)} disabled={ending} className="flex min-h-14 min-w-0 flex-1 items-center gap-4 px-4 py-2.5 text-start">
                <span className={`grid size-8 shrink-0 place-items-center rounded-full border text-sm font-medium ${on ? 'border-azure bg-azure text-white' : 'border-edge text-soft'}`}>{'ABCDE'[i]}</span><span className={`question min-w-0 ${off ? 'text-soft line-through opacity-70' : ''}`} dangerouslySetInnerHTML={{ __html: o.html }} /></button>
              <button aria-pressed={off} aria-label={`Rule out ${'ABCDE'[i]}`} title="Rule out this option" onClick={() => mark(flags, toggle(out, o.id))} className={`grid w-12 shrink-0 place-items-center rounded-md ${off ? 'text-azure' : 'text-soft hover:text-ink'}`}><Strikethrough aria-hidden className="size-4.5" /></button></div>
          })}</div>
          <p className="text-sm text-soft">Correct <bdi>+1.5</bdi> and wrong <bdi>−0.4</bdi> and a blank scores zero. Press your choice again to clear it.</p>
        </main>
        <aside className="sticky top-24 hidden max-h-[calc(100dvh-12rem)] gap-5 overflow-y-auto border-s border-line p-2 ps-8 lg:mt-10 lg:grid"><h2>Question count</h2>{cells}{status}<p className="border-t border-line pt-4 text-sm text-soft">Keyboard: <bdi>A–E</bdi> to choose, arrows to move, and<bdi>F</bdi> to flag.</p></aside>
      </div>

      <footer className="sticky bottom-0 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)]">
        <div className="wrap flex justify-between gap-2 py-3 max-lg:[&>*]:flex-1">
          <button className="btn btn-line" disabled={at === 0} onClick={() => go(at - 1)}><ChevronRight aria-hidden className="size-4" />Previous</button>
          <button className="btn btn-line !px-2 lg:hidden" onClick={() => dialog.current?.showModal()}><LayoutGrid aria-hidden className="size-4 max-sm:hidden" />All questions</button>
          {at < items.length - 1 ? <button className="btn" onClick={() => go(at + 1)}>Next<ChevronLeft aria-hidden className="size-4" /></button> : <button className="btn" onClick={() => dialog.current?.showModal()}>Submit</button>}
        </div>
      </footer>

      <dialog ref={dialog} aria-labelledby="map-title" className="m-auto w-[min(34rem,calc(100vw-2rem))] rounded-lg border border-line bg-surface p-6 text-ink backdrop:bg-black/60">
        <div className="grid gap-5">
          <h2 id="map-title" className="!text-xl">All questions</h2>
          {cells}{status}
          <p>{blank.length ? <>Not yet <b className="num">{blank.length}</b> unanswered. Once you submit, you cannot go back to them.</> : 'You answered every question.'}</p>
          <div className="flex flex-wrap gap-2"><button className="btn" disabled={ending} onClick={submit}>{ending ? 'Submitting...' : 'Submit exam'}</button><button className="btn btn-line" onClick={() => dialog.current?.close()}>Keep working</button></div>
          {error && <p role="alert" className="text-sm text-rosso">{error}</p>}
        </div>
      </dialog>
    </div>
  )
}
