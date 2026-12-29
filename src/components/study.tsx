'use client'
import { Check, Flame } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { goalAction } from '@/app/actions/student'
import { count, date } from '@/lib/format'
import type { Study } from '@/modules/activity'
import { ActionForm } from './action-form'

const WEEK = ['Saturday', 'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday']
export function WeekGoal({ s }: { s: Study }) {
  return <section className="grid content-start gap-4 rounded-lg border border-line bg-surface p-5"><div className="flex items-center justify-between gap-3"><h2>This week</h2><span className="num flex items-center gap-1.5 text-sm text-soft"><Flame aria-hidden className={`size-5 ${s.streak ? 'text-ochre' : ''}`} strokeWidth={1.75} />{s.streak ? `${count(s.streak, 'day', 'days')} in a row` : 'No streak yet'}</span></div>
    <ol className="grid grid-cols-7 gap-1.5 text-center text-xs text-soft">{s.week.map((d, i) => <li key={d.d} aria-label={`${WEEK[i]}: ${d.on ? 'studied' : d.future ? 'not yet' : 'no study'}`} className="grid justify-items-center gap-1.5"><span className={`grid size-8 place-items-center rounded-full border-2 ${d.on ? 'border-azure bg-azure text-white' : d.d === s.today ? 'border-azure' : 'border-line'}`}>{d.on && <Check aria-hidden className="size-4" strokeWidth={3} />}</span><span aria-hidden>{WEEK[i].slice(0, 3)}</span></li>)}</ol>
    <p className="num text-sm text-soft">{s.done >= s.goal ? `Goal reached: ${count(s.done, 'study day', 'study days')} this week.` : `${s.done} of ${count(s.goal, 'study day', 'study days')}. ${count(s.goal - s.done, 'day', 'days')} to go.`}</p>
  </section>
}

/** لون واحد بدرجاته: كل ما اليوم فيه شغل أكتر، اللون أوضح */
const SHADE = ['bg-line/60', 'bg-chart/45', 'bg-chart/70', 'bg-chart']
const level = (n: number) => (n === 0 ? 0 : n < 3 ? 1 : n < 6 ? 2 : 3)
export function Heatmap({ s }: { s: Study }) {
  const [on, setOn] = useState<string | null>(null)
  const box = useRef<HTMLDivElement>(null)
  // آخر أسبوع هو المهم، وعلى الموبايل الأسابيع أعرض من الشاشة
  useEffect(() => { if (box.current) box.current.scrollLeft = box.current.scrollWidth }, [])
  const total = s.days.filter((d) => d.n).length
  const hit = s.days.find((d) => d.d === on)
  const months = s.days.filter((_, i) => i % 7 === 0).map((d, i, all) => ({ d: d.d, name: i === 0 || d.d.slice(5, 7) !== all[i - 1].d.slice(5, 7) ? new Date(d.d).toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' }) : '' }))
  return <div className="grid gap-4" role="group" aria-label={`Study days: ${total} in the last ${months.length} weeks`}>
    <div ref={box} className="overflow-x-auto pb-1" onPointerLeave={() => setOn(null)}><div className="grid w-fit gap-1.5"><div aria-hidden className="grid grid-flow-col auto-cols-[1.125rem] gap-1 text-xs text-soft">{months.map((m) => <span key={m.d} className="whitespace-nowrap">{m.name}</span>)}</div>
      <div aria-hidden className="grid grid-flow-col grid-rows-7 gap-1">{s.days.map((d) => <span key={d.d} onPointerEnter={() => setOn(d.d)} className={`size-4.5 rounded-sm ${SHADE[level(d.n)]} ${on === d.d ? 'outline-2 outline-ink' : ''}`} />)}</div></div></div>
    <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-soft"><span className="num">{hit ? `${date(hit.d)}: ${hit.n ? count(hit.n, 'activity', 'activities') : 'no activity'}` : `${count(total, 'study day', 'study days')}, longest streak ${count(s.best, 'day', 'days')}`}</span><span aria-hidden className="flex items-center gap-1.5">Less{SHADE.map((c) => <span key={c} className={`size-3.5 rounded-sm ${c}`} />)}More</span></div>
  </div>
}
export function GoalForm({ goal }: { goal: number }) {
  return <ActionForm action={goalAction} submit="Save goal" button="btn btn-line" className="flex flex-wrap items-end gap-3"><label className="field"><span>Weekly goal</span><select className="input" name="goal" defaultValue={goal}>{[1, 2, 3, 4, 5, 6, 7].map((n) => <option key={n} value={n}>{count(n, 'study day', 'study days')}</option>)}</select></label></ActionForm>
}
