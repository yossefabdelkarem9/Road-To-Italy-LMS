import { Check, X } from 'lucide-react'
import Link from 'next/link'
import { hideGuideAction } from '@/app/actions/shared'
import type { Start } from '@/modules/onboarding'

export function StartGuide({ items }: { items: Start | null }) {
  if (!items) return null
  const done = items.filter((i) => i.done).length, next = items.findIndex((i) => !i.done)
  return <section aria-label="Getting started" className="rounded-lg border border-line bg-surface"><div className="flex items-start justify-between gap-4 px-5 pt-4"><div><h2>Getting started</h2><p className="num text-sm text-soft">{done} of {items.length} done</p></div><form action={hideGuideAction}><button className="icon-btn" aria-label="Hide getting started" title="Hide"><X aria-hidden className="size-5" strokeWidth={1.75} /></button></form></div>
    <ol className="mt-2 divide-y divide-line border-t border-line">{items.map((i, n) => <li key={i.label}><Link href={i.href} className={`flex items-center gap-3 px-5 py-3 no-underline hover:bg-sky ${i.done ? 'text-soft' : 'text-ink'}`}><span className={`grid size-6 shrink-0 place-items-center rounded-full border-2 ${i.done ? 'border-ok bg-ok text-white' : n === next ? 'border-azure' : 'border-line'}`}>{i.done && <Check aria-label="Done" className="size-3.5" strokeWidth={3.5} />}</span><span className="min-w-0"><span className={i.done ? 'line-through' : 'font-medium'}>{i.label}</span>{n === next && <><br /><span className="text-sm text-soft">{i.note}</span></>}</span></Link></li>)}</ol></section>
}
