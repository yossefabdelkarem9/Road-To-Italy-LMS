'use client'
import { useState } from 'react'

type Row = { key: number; state: 'right' | 'wrong' | 'blank'; node: React.ReactNode }
const LABEL = { all: 'All', wrong: 'Wrong', blank: 'Blank', right: 'Correct' }
/** مراجعة الأسئلة، مع فلتر باللي اتغلط فيه أو اتساب */
export function ReviewList({ items }: { items: Row[] }) {
  const [show, setShow] = useState<keyof typeof LABEL>('all')
  const n = (k: keyof typeof LABEL) => k === 'all' ? items.length : items.filter((i) => i.state === k).length
  return <section className="grid gap-4"><div className="flex flex-wrap items-center gap-x-6 gap-y-3"><h2 className="!text-xl">Question review</h2>
    <div role="group" aria-label="Show" className="flex rounded-md border border-line bg-surface p-1">{(Object.keys(LABEL) as (keyof typeof LABEL)[]).filter((k) => k === 'all' || n(k)).map((k) => <button key={k} aria-pressed={show === k} onClick={() => setShow(k)} className={`num min-h-9 rounded px-3 text-sm ${show === k ? 'bg-azure font-medium text-white' : 'text-soft hover:text-ink'}`}>{LABEL[k]} {n(k)}</button>)}</div></div>
    <ol className="grid gap-4">{items.filter((i) => show === 'all' || i.state === show).map((i) => <li key={i.key} className="card grid gap-4">{i.node}</li>)}</ol></section>
}
