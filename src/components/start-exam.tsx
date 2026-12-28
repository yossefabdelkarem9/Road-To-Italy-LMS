'use client'
import { useRouter } from 'next/navigation'
import { useState } from 'react'

export function StartExam({ examId, label, line, note }: { examId: number; label: string; line?: boolean; note?: string }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function start() {
    if (note && !window.confirm(note)) return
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
  return <div className="grid justify-items-start gap-2"><button className={`btn ${line ? 'btn-line' : ''}`} onClick={start} disabled={busy}>{busy ? 'بنجهز الامتحان...' : label}</button>{error && <p role="alert" className="text-sm text-rosso">{error}</p>}</div>
}
