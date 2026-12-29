import Link from 'next/link'
import type { Block } from '@/lib/help'

/** لينكات [كلام](/صفحة) بس */
function Text({ t }: { t: string }) {
  return t.split(/(\[[^\]]+\]\([^)]+\))/).map((x, i) => { const m = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(x); return m ? <Link key={i} className="link" href={m[2]}>{m[1]}</Link> : x })
}
export function HelpBody({ body }: { body: Block[] }) {
  return <div className="grid max-w-prose gap-4">{body.map((b, i) => typeof b === 'string' ? <p key={i}><Text t={b} /></p>
    : 'h' in b ? <h3 key={i} className="mt-2 !text-lg">{b.h}</h3>
    : 'steps' in b ? <ol key={i} className="grid gap-3">{b.steps.map((s, n) => <li key={n} className="flex gap-3"><span aria-hidden className="num grid size-7 shrink-0 place-items-center rounded-full bg-sky text-sm font-semibold text-azure">{n + 1}</span><span className="pt-0.5"><Text t={s} /></span></li>)}</ol>
    : <ul key={i} className="grid list-disc gap-2 ps-5 marker:text-soft">{b.list.map((s, n) => <li key={n}><Text t={s} /></li>)}</ul>)}</div>
}
