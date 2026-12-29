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
      setError(e instanceof TypeError ? 'مفيش نت. جرب تاني لما يرجع.' : (e as Error).message)
      setBusy(false)
    }
  }
  return <>
    <button className={`btn w-fit ${line ? 'btn-line' : ''}`} onClick={() => dialog.current?.showModal()}>{label}</button>
    <dialog ref={dialog} aria-label="قبل ما تبدأ" className="m-auto w-[min(27rem,calc(100vw-2rem))] rounded-lg p-6 text-ink backdrop:bg-ink/60">
      <div className="grid gap-5"><h2 className="!text-xl">معاك {duration(seconds)}</h2>
        <ul className="grid gap-2 ps-5 [&>li]:list-disc"><li>العداد بيبدأ فورًا، ومش بيقف لو قفلت الصفحة.</li><li>الصح +1.5 والغلط −0.4 والفاضي صفر.</li><li>لو النت قطع، كمّل. إجاباتك بتتحفظ وتتبعت لما يرجع.</li></ul>
        <div className="flex flex-wrap gap-2"><button className="btn" onClick={start} disabled={busy}>{busy ? 'بنجهز الامتحان...' : 'ابدأ دلوقتي'}</button><button className="btn btn-line" onClick={() => dialog.current?.close()}>مش دلوقتي</button></div>
        {error && <p role="alert" className="text-sm text-rosso">{error}</p>}</div>
    </dialog>
  </>
}
