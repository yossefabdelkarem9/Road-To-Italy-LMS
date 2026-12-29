import { ArrowDown, ArrowUp } from 'lucide-react'
import Form from 'next/form'
import Link from 'next/link'
import { dateTime, percent } from '@/lib/format'
import { KIND_NAME } from '@/modules/exams/catalog'
import { PASS_PERCENT } from '@/modules/reports'
import { LEVELS, SORTS, sortTracked, type estimate, type Level, type Moment, type Sort, type Tracked } from '@/modules/tracking'
import { LineChart } from './charts'
import { Icon, type IconName } from './icon'
import { Empty, Input, Score, Select, Table, Tabs, Tag } from './ui'

const TONE = { risk: 'red', watch: 'amber', ok: 'green' } as const
export const LevelTag = ({ l }: { l: Level }) => <Tag tone={TONE[l]}>{LEVELS[l]}</Tag>
const ago = (d: Date | null) => { if (!d) return 'Never'; const n = Math.floor((Date.now() - d.getTime()) / 86400_000); return n < 1 ? 'In the last 24 h' : n === 1 ? '1 day ago' : `${n} days ago` }
export function Trend({ n }: { n: number | null }) {
  if (n === null || Math.abs(n) < 3) return null
  const I = n > 0 ? ArrowUp : ArrowDown
  return <span className={`num inline-flex items-center text-xs ${n > 0 ? 'text-ok' : 'text-rosso'}`}><I aria-label={n > 0 ? 'Up' : 'Down'} className="size-3.5" />{Math.abs(n)}</span>
}

/** نفس الجدول للفريق والمدرس. الفلتر والترتيب في اللينك */
export function TrackingTable({ all, base, student, sp }: { all: Tracked[]; base: string; student: string; sp: Record<string, string | string[] | undefined> }) {
  const tab = (['risk', 'watch', 'ok'] as const).find((k) => k === sp.tab) ?? 'all'
  const sort = (Object.keys(SORTS) as Sort[]).find((k) => k === sp.sort) ?? 'level'
  const q = typeof sp.q === 'string' ? sp.q.trim() : ''
  const rows = sortTracked(all.filter((r) => (tab === 'all' || r.level === tab) && r.full_name.toLowerCase().includes(q.toLowerCase())), sort)
  const n = (l: Level) => all.filter((r) => r.level === l).length
  return <>
    <Tabs base={base} now={tab} label="Status" items={[{ key: 'all', label: 'Everyone', count: all.length }, { key: 'risk', label: LEVELS.risk, count: n('risk'), alert: true }, { key: 'watch', label: LEVELS.watch, count: n('watch') }, { key: 'ok', label: LEVELS.ok, count: n('ok') }]} />
    <Form action={base} className="flex flex-wrap items-end gap-3">{tab !== 'all' && <input type="hidden" name="tab" value={tab} />}<Input label="Name" name="q" type="search" defaultValue={q} /><Select label="Sort by" name="sort" defaultValue={sort}>{Object.entries(SORTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select><button className="btn btn-line">Apply</button></Form>
    <div className="card"><Table head={['Student', 'Status', 'Last active', 'Study days', 'Live classes', 'Quizzes', 'Average']} empty="No students match.">{rows.map((r) => <tr key={r.id}>
      <td className="min-w-36"><Link className="link" href={`${student}/${r.id}`}>{r.full_name}</Link></td>
      <td className="min-w-52"><LevelTag l={r.level} />{r.reasons.length > 0 && <ul className="mt-1 text-soft">{r.reasons.map((x) => <li key={x}>{x}</li>)}</ul>}</td>
      <td className="whitespace-nowrap">{ago(r.last_at)}</td><td className="num whitespace-nowrap">{r.days} of 14</td>
      <td className="num whitespace-nowrap">{r.classes ? <>{r.attended} of {r.classes}{r.watched > 0 && <><br /><span className="text-soft">+{r.watched} recorded</span></>}</> : '-'}</td>
      <td className="num whitespace-nowrap">{r.quizzes ? `${r.quizzes_done} of ${r.quizzes}` : '-'}</td><td className="num whitespace-nowrap">{r.avg === null ? '-' : <>{r.avg}% <Trend n={r.trend} /></>}</td></tr>)}</Table></div>
  </>
}

/** ملخص طالب واحد فوق صفحته */
export function Snapshot({ t }: { t: Tracked }) {
  const items: [string, React.ReactNode, React.ReactNode?][] = [
    ['Last active', ago(t.last_at), `${t.days} study days in 14`], ['Live classes', t.classes ? `${percent(t.attended, t.classes)}%` : '-', t.classes ? `${t.attended} of ${t.classes}${t.watched ? `, ${t.watched} recorded` : ''}` : 'No classes yet'],
    ['Quizzes done', t.quizzes ? `${t.quizzes_done} of ${t.quizzes}` : '-', t.late ? `${t.late} overdue` : 'None overdue'], ['Average', t.avg === null ? '-' : <span key="a" className="inline-flex items-center gap-2">{t.avg}% <Trend n={t.trend} /></span>, `${t.exams} exams, first attempts`]]
  return <section className="overflow-hidden rounded-lg border border-line bg-surface"><div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-line px-5 py-3"><LevelTag l={t.level} /><span className="text-soft">{t.reasons.length ? t.reasons.join(', ') : 'No warning signs right now'}</span></div>
    <dl className="grid grid-cols-2 gap-px bg-line lg:grid-cols-4">{items.map(([k, v, note]) => <div key={k} className="bg-surface p-4 sm:px-5"><dt className="text-sm text-soft">{k}</dt><dd className="num font-display text-xl font-semibold">{v}</dd><dd className="num text-sm text-soft">{note}</dd></div>)}</dl></section>
}

const short = (d: string) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })
export function ScoreTrend({ rows }: { rows: { d: string; value: number; exams: number }[] }) {
  if (!rows.length) return <Empty>The chart starts after the first exam.</Empty>
  return <LineChart head="Average" target={PASS_PERCENT} label={`Average score each week. Latest: ${rows.at(-1)!.value}%.`} data={rows.map((r) => ({ short: short(r.d), full: `Week of ${short(r.d)}, ${r.exams} ${r.exams === 1 ? 'exam' : 'exams'}`, value: r.value }))} />
}

export function Estimate({ e }: { e: ReturnType<typeof estimate> & { pace: number | null } }) {
  return <div className="grid gap-4">
    {e.total !== null ? <p><span className="num font-display text-4xl font-semibold">{e.total}</span> <span className="text-soft">out of 90</span></p> : <p className="text-soft">The total appears when every section has 20 answered questions.</p>}
    <ul className="divide-y divide-line border-y border-line">{e.parts.map((p) => <li key={p.name} className="flex items-baseline justify-between gap-4 py-2.5"><span>{p.name}</span><span className="num whitespace-nowrap text-sm">{p.ready ? <><b className="text-base font-semibold">{p.points}</b> <span className="text-soft">of {p.max}</span></> : <span className="text-soft">{p.answers} of 20 answers</span>}</span></li>)}</ul>
    <p className="text-sm text-soft">Based on your first attempts, using IMAT scoring. Course quizzes are not the real exam, so treat it as a guide.{e.pace !== null && ` You take ${e.pace} seconds per question on average. The IMAT allows 100.`}</p>
  </div>
}

const MOMENT: Record<Moment['kind'], [IconName, string]> = { exam: ['exam', 'Finished'], class: ['video', 'Attended the live class'], recording: ['video', 'Watched the recording'], file: ['file', 'Studied the file'], question: ['question', 'Asked a question in'] }
export function Timeline({ rows }: { rows: Moment[] }) {
  if (!rows.length) return <Empty>No activity yet.</Empty>
  return <ol className="divide-y divide-line">{rows.map((m, i) => { const [icon, verb] = MOMENT[m.kind]; return <li key={i} className="flex gap-3 py-3"><Icon name={icon} className="mt-0.5 size-5 text-soft" /><div className="min-w-0 flex-1"><p><span className="text-soft">{verb}</span> <span className="font-medium">{m.title}</span></p><p className="text-sm text-soft">{[m.exam && KIND_NAME[m.exam], m.subject].filter(Boolean).join(', ')}</p></div>
    <div className="grid justify-items-end gap-1 text-sm">{m.score !== null && <Score value={m.score} max={m.max!} />}<time className="whitespace-nowrap text-soft">{dateTime(m.at)}</time></div></li> })}</ol>
}
