import Link from 'next/link'
import { Empty } from './ui'

/** أعمدة بالعرض بالنسبة المئوية. كل عمود رقمه مكتوب جنبه */
export function BarList({ rows, empty }: { rows: { key: string | number; label: string; note?: string; value: number; href?: string }[]; empty: string }) {
  if (!rows.length) return <Empty>{empty}</Empty>
  return <ul className="grid gap-4">{rows.map((r) => <li key={r.key} className="grid gap-1.5"><span className="flex items-baseline justify-between gap-3"><span className="min-w-0">{r.href ? <Link className="font-medium text-ink hover:text-azure" href={r.href}>{r.label}</Link> : <span className="font-medium">{r.label}</span>}{r.note && <span className="num text-sm text-soft"> ({r.note})</span>}</span><b className="num font-semibold">{r.value}%</b></span>
    <span aria-hidden className="h-2 overflow-hidden rounded-full bg-line"><span className="block h-full rounded-full bg-chart" style={{ width: `${r.value}%` }} /></span></li>)}</ul>
}

export function Stats({ items }: { items: { label: string; value: React.ReactNode; note?: React.ReactNode; href?: string }[] }) {
  return <ul className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line lg:grid-cols-4">{items.map((s) => {
    const body = <><span className="text-sm text-soft">{s.label}</span><br /><span className="num font-display text-2xl font-semibold sm:text-3xl">{s.value}</span>{s.note && <><br /><span className="num text-sm text-soft">{s.note}</span></>}</>
    return <li key={s.label} className="flex bg-surface">{s.href ? <Link href={s.href} className="block flex-1 p-4 text-ink no-underline hover:bg-sky sm:p-5">{body}</Link> : <div className="flex-1 p-4 sm:p-5">{body}</div>}</li> })}</ul>
}
