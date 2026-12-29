import Link from 'next/link'
import { dateTime } from '@/lib/format'
import type { Session } from '@/modules/sessions'
import { SessionTag } from './session-tag'
import { Table, tabOf, Tabs } from './ui'

/** جدول الحصص للفريق والمدرس: اللي جاي بالأقرب، واللي فات بالأحدث */
export function ClassList({ rows, base, tab: t }: { rows: Session[]; base: string; tab: string | string[] | undefined }) {
  const tab = tabOf(t, ['next', 'past', 'cancelled'])
  const next = rows.filter((s) => s.status === 'live' || s.status === 'scheduled').toReversed(), past = rows.filter((s) => s.status === 'ended'), off = rows.filter((s) => s.status === 'cancelled')
  const list = { next, past, cancelled: off }[tab]
  return <><Tabs base={base} now={tab} items={[{ key: 'next', label: 'Upcoming', count: next.length }, { key: 'past', label: 'Past', count: past.length }, ...(off.length ? [{ key: 'cancelled', label: 'Cancelled', count: off.length }] : [])]} />
    <div className="card"><Table head={['Lesson', 'Teacher', 'Date', 'Status']} empty={tab === 'next' ? 'No classes are scheduled.' : 'No classes here yet.'}>{list.map((s) => <tr key={s.id}><td className="min-w-40"><Link className="link" href={`${base}/${s.id}`}>{s.lesson}</Link><br /><span className="text-soft">{s.subject}</span></td><td>{s.teacher}</td><td className="whitespace-nowrap">{dateTime(s.started_at ?? s.scheduled_start)}</td><td><SessionTag s={s} /></td></tr>)}</Table></div></>
}
