'use client'
import { useState } from 'react'

type Unit = 'count' | 'percent' | 'egp'
const show = (v: number, unit: Unit) => unit === 'percent' ? `${v}%` : new Intl.NumberFormat('en-GB', { maximumFractionDigits: 0 }).format(unit === 'egp' ? v / 100 : v) + (unit === 'egp' ? ' EGP' : '')
const short = (v: number, unit: Unit) => unit === 'percent' ? `${v}%` : new Intl.NumberFormat('en-GB', { notation: 'compact', maximumFractionDigits: 1 }).format(unit === 'egp' ? v / 100 : v)

/** أقرب رقم مدور فوق أكبر قيمة، ويتقسم على 2 */
function top(max: number, unit: Unit) {
  if (unit === 'percent') return 100
  const scale = unit === 'egp' ? 100 : 1, v = Math.max(max / scale, 4), p = 10 ** Math.floor(Math.log10(v))
  return ([1, 2, 4, 5, 10].find((m) => m * p >= v && (m * p) % 2 === 0) ?? 10) * p * scale
}

/** أعمدة على الوقت: سلسلة واحدة، من غير مفتاح ألوان. الأرقام كلها في الجدول تحت */
export function ColumnChart({ data, unit, label, head }: { data: { short: string; full: string; value: number }[]; unit: Unit; label: string; head: string }) {
  const [on, setOn] = useState<number | null>(null)
  const max = top(Math.max(0, ...data.map((d) => d.value)), unit)
  const every = Math.ceil(data.length / 6)
  const h = on === null ? null : data[on]
  return <div className="grid gap-3">
    <div className="grid grid-cols-[auto_1fr] gap-x-3" role="img" aria-label={label}>
      <div className="num flex h-44 flex-col justify-between text-end text-xs text-soft [&>*]:-my-2">{[max, max / 2, 0].map((v) => <span key={v}>{short(v, unit)}</span>)}</div>
      <div className="relative h-44" onPointerLeave={() => setOn(null)}>
        <div aria-hidden className="absolute inset-0 flex flex-col justify-between">{[0, 1, 2].map((x) => <span key={x} className="h-px bg-line" />)}</div>
        <div className="absolute inset-0 flex">{data.map((d, i) => <div key={d.full} onPointerEnter={() => setOn(i)} onPointerDown={() => setOn(i)} className={`flex flex-1 items-end justify-center px-px ${on === i ? 'bg-ink/8' : ''}`}><span className="w-full max-w-6 rounded-t bg-chart" style={{ height: `${Math.max(0, (100 * d.value) / max)}%` }} /></div>)}</div>
        {h && <p className="num pointer-events-none absolute top-0 z-10 whitespace-nowrap rounded-md border border-edge bg-surface px-2.5 py-1.5 text-sm shadow-lg" style={{ insetInlineStart: `${((on! + 0.5) / data.length) * 100}%`, transform: `translateX(-${Math.round(((on! + 0.5) / data.length) * 100)}%)` }}><b className="font-semibold">{show(h.value, unit)}</b><br /><span className="text-soft">{h.full}</span></p>}
      </div>
      <span /><div className="num relative mt-2 flex text-xs text-soft">{data.map((d, i) => <span key={d.full} className="flex-1 whitespace-nowrap text-center"><span className="inline-block w-0"><span className="inline-block -translate-x-1/2">{i % every === 0 ? d.short : ''}</span></span></span>)}</div>
    </div>
    <details className="text-sm"><summary className="w-fit text-soft hover:text-ink">Show as a table</summary><div className="mt-2 max-h-64 overflow-auto"><table className="tbl"><thead><tr><th>Date</th><th>{head}</th></tr></thead><tbody>{data.map((d) => <tr key={d.full}><td>{d.full}</td><td className="num">{show(d.value, unit)}</td></tr>)}</tbody></table></div></details>
  </div>
}
