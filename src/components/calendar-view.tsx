import { ChevronLeft, ChevronRight, Download } from 'lucide-react'
import Link from 'next/link'
import { fromCairo } from '@/lib/action'
import { cairoDay, date, time } from '@/lib/format'
import type { User } from '@/modules/auth'
import { weekStart } from '@/modules/activity'
import { events, type CalEvent } from '@/modules/calendar'
import { Empty, Page } from './ui'

const DAYS = ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri']
const STYLE = { class: 'border-s-chart bg-sky', exam: 'border-s-ochre bg-sand', payment: 'border-s-edge bg-paper' }
const NAME = { class: 'Class', exam: 'Exam', payment: 'Payment' }
const add = (d: string, n: number) => new Date(Date.parse(d) + n * 86400_000).toISOString().slice(0, 10)
const month = (m: string, n: number) => { const [y, x] = m.split('-').map(Number); return new Date(Date.UTC(y, x - 1 + n, 1)).toISOString().slice(0, 7) }

export async function CalendarView({ user, cohortId, m, path }: { user: User; cohortId: number; m: unknown; path: string }) {
  const today = cairoDay()
  const now = typeof m === 'string' && /^20\d\d-(0[1-9]|1[0-2])$/.test(m) ? m : today.slice(0, 7)
  const start = weekStart(`${now}-01`), last = add(`${month(now, 1)}-01`, -1), end = add(weekStart(last), 7)
  const list = await events(user, cohortId, fromCairo(`${start}T00:00`), fromCairo(`${end}T00:00`))
  const by = Map.groupBy(list, (e) => cairoDay(e.at))
  const days: string[] = []
  for (let d = start; d < end; d = add(d, 1)) days.push(d)
  const inMonth = days.filter((d) => d.startsWith(now) && by.has(d))
  const title = new Date(`${now}-01`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' })
  const Item = ({ e, full }: { e: CalEvent; full?: boolean }) => <Link href={e.href} title={`${NAME[e.kind]}: ${e.title}, ${e.sub}`} className={`block rounded border-s-3 px-2 py-1 text-ink no-underline hover:outline-2 hover:outline-azure ${STYLE[e.kind]} ${full ? '' : 'text-xs'}`}><span className="num text-soft">{e.kind === 'payment' ? 'Due' : time(e.at)}{e.live && <b className="font-medium text-rosso"> Live</b>}</span><br /><span className={full ? 'font-medium' : 'line-clamp-2'}>{e.title}</span>{full && <><br /><span className="text-sm text-soft">{e.sub}</span></>}</Link>
  const current = now === today.slice(0, 7)
  const List = ({ days }: { days: string[] }) => <ol className="grid gap-5">{days.map((d) => <li key={d} className="grid gap-2"><h3>{d === today ? 'Today' : date(d)}</h3>{by.get(d)!.map((e) => <Item key={e.key} e={e} full />)}</li>)}</ol>
  return <Page title="Calendar" sub="Times are Cairo time." actions={<a className="btn btn-line" href="/api/calendar" download><Download aria-hidden className="size-4.5" />Add to my calendar</a>}>
    <section className="grid gap-4"><div className="flex flex-wrap items-center gap-2"><h2 className="me-auto !text-xl">{title}</h2>{!current && <Link className="btn btn-line btn-sm" href={path}>Today</Link>}<Link className="icon-btn border border-line" href={`${path}?m=${month(now, -1)}`} aria-label="Previous month"><ChevronLeft aria-hidden className="size-5" /></Link><Link className="icon-btn border border-line" href={`${path}?m=${month(now, 1)}`} aria-label="Next month"><ChevronRight aria-hidden className="size-5" /></Link></div>
      <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-soft">{(['class', 'exam', ...(user.role === 'student' ? ['payment'] : [])] as const).map((k) => <li key={k} className="flex items-center gap-2"><span aria-hidden className={`h-3.5 w-3 border-s-3 ${STYLE[k as CalEvent['kind']]}`} />{NAME[k as CalEvent['kind']]}</li>)}</ul>
      <table className="hidden w-full table-fixed border-collapse md:table"><thead><tr>{DAYS.map((d) => <th key={d} className="border border-line bg-surface px-2 py-2 text-start text-sm font-medium text-soft">{d}</th>)}</tr></thead>
        <tbody>{Array.from({ length: days.length / 7 }, (_, w) => <tr key={w}>{days.slice(w * 7, w * 7 + 7).map((d) => <td key={d} className={`h-28 border border-line p-1.5 align-top ${d.startsWith(now) ? 'bg-surface' : 'bg-paper'}`}><span className={`num mb-1 grid size-7 place-items-center rounded-full text-sm ${d === today ? 'bg-azure font-semibold text-white' : d.startsWith(now) ? '' : 'text-soft'}`} aria-current={d === today ? 'date' : undefined}>{Number(d.slice(8))}</span><div className="grid gap-1">{by.get(d)?.map((e) => <Item key={e.key} e={e} />)}</div></td>)}</tr>)}</tbody></table>
      <div className="grid gap-5 md:hidden">{inMonth.length === 0 ? <Empty>Nothing this month.</Empty> : <>
        <List days={inMonth.filter((d) => !current || d >= today)} />
        {current && inMonth.some((d) => d < today) && <details><summary className="link w-fit py-1">Earlier this month</summary><div className="pt-4"><List days={inMonth.filter((d) => d < today)} /></div></details>}</>}</div>
    </section></Page>
}
