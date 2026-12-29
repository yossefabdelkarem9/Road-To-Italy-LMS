'use client'
import { Bookmark } from 'lucide-react'
import { useState, useTransition } from 'react'
import { saveQuestionAction } from '@/app/actions/student'

export function SaveQuestion({ code, saved }: { code: string; saved: boolean }) {
  const [on, setOn] = useState(saved)
  const [busy, go] = useTransition()
  return <button type="button" aria-pressed={on} disabled={busy} onClick={() => { const next = !on; setOn(next); go(async () => { const f = new FormData(); f.set('code', code); if (next) f.set('on', '1'); if ((await saveQuestionAction(null, f))?.error) setOn(!next) }) }}
    className="inline-flex min-h-9 items-center gap-1.5 rounded px-2 text-sm text-soft hover:bg-sky hover:text-azure aria-pressed:text-azure"><Bookmark aria-hidden className={`size-4 ${on ? 'fill-current' : ''}`} strokeWidth={1.75} />{on ? 'Saved' : 'Save question'}</button>
}
