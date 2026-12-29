'use client'
import { Check } from 'lucide-react'
import { useTransition } from 'react'
import type { ActionState } from '@/lib/action'

/** زرار صغير بيبعت id بس */
export function TaskButton({ action, id, on, checked, label, className, children }: { action: (s: ActionState, f: FormData) => Promise<ActionState>; id: number; on?: boolean; checked?: boolean; label: string; className: string; children?: React.ReactNode }) {
  const [busy, go] = useTransition()
  return <button type="button" className={`${className} ${busy ? 'opacity-50' : ''}`} aria-label={label} title={label} disabled={busy} onClick={() => { const f = new FormData(); f.set('id', String(id)); f.set('on', on ? '1' : '0'); go(async () => { await action(null, f) }) }}>{children ?? ((busy ? !checked : checked) && <Check aria-hidden className="size-4" strokeWidth={3} />)}</button>
}
