'use client'
import { useRouter } from 'next/navigation'
import { useRef, useState } from 'react'
import { duration } from '@/lib/format'

export function StartExam({ examId, label, line, seconds }: { examId: number; label: string; line?: boolean; seconds: number }) {
  const router = useRouter()
  const dialog = useRef<HTMLDialogElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function start() {
    setBusy(true); setError('')
    try {
      const res = await fetch(`/api/exams/${examId}/attempts`, { method: 'POST' })
      const body = await res.json()
      if (!res.ok) throw new Error(body.error.message)
      router.push(`/attempts/${body.id}`)
    } catch (e) {
      setError(e instanceof TypeError ? 'You are offline. Try again when you reconnect.' : (e as Error).message)
      setBusy(false)
    }
  }
  return <>
    <button className={`btn w-fit ${line ? 'btn-line' : ''}`} onClick={() => dialog.current?.showModal()}>{label}</button>
    <dialog ref={dialog} aria-label="Before you start" className="m-auto w-[min(27rem,calc(100vw-2rem))] rounded-lg border border-line bg-surface p-6 text-ink backdrop:bg-black/60">
      <div className="grid gap-5"><h2 className="!text-xl">You have {duration(seconds)}</h2>
        <ul className="grid gap-2 ps-5 [&>li]:list-disc"><li>The timer starts immediately and does not stop if you close the page.</li><li>Correct +1.5, wrong −0.4, blank zero.</li><li>If your connection drops, keep going. Your answers are saved and sent when it returns.</li></ul>
        <div className="flex flex-wrap gap-2"><button className="btn" onClick={start} disabled={busy}>{busy ? 'Preparing your exam...' : 'Start now'}</button><button className="btn btn-line" onClick={() => dialog.current?.close()}>Not now</button></div>
        {error && <p role="alert" className="text-sm text-rosso">{error}</p>}</div>
    </dialog>
  </>
}
