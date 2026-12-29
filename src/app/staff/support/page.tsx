import Link from 'next/link'
import { Page, Table, tabOf, Tabs, Tag } from '@/components/ui'
import { dateTime } from '@/lib/format'
import { requireRole } from '@/lib/session'
import { CATEGORY, staffTickets, ticketCounts } from '@/modules/support'

export const metadata = { title: 'Support requests' }
const EMPTY = { open: 'Nothing is waiting for the team.', answered: 'No requests are waiting for a reply from the student or teacher.', closed: 'No closed requests yet.' }
export default async function Support({ searchParams }: PageProps<'/staff/support'>) {
  await requireRole('staff')
  const tab = tabOf((await searchParams).tab, ['open', 'answered', 'closed'])
  const [n, rows] = await Promise.all([ticketCounts(), staffTickets(tab)])
  return <Page title="Support requests" sub="From students and teachers. The oldest open request is first.">
    <Tabs base="/staff/support" now={tab} items={[{ key: 'open', label: 'Open', count: n.open, alert: true }, { key: 'answered', label: 'Answered', count: n.answered }, { key: 'closed', label: 'Closed', count: n.closed }]} />
    <div className="card"><Table head={['Request', 'From', 'About', 'Last message']} empty={EMPTY[tab]}>{rows.map((t) => <tr key={t.id}><td className="min-w-48"><Link className="link" href={`/staff/support/${t.id}`} dir="auto">{t.subject}</Link><br /><span className="num text-soft">{t.messages} {t.messages === 1 ? 'message' : 'messages'}</span></td><td>{t.name} {t.role === 'teacher' && <Tag tone="blue">Teacher</Tag>}</td><td>{CATEGORY[t.category]}</td><td className="whitespace-nowrap">{dateTime(t.updated_at)}</td></tr>)}</Table></div>
  </Page>
}
