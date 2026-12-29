import Link from 'next/link'
import { readAllAction } from '@/app/actions/auth'
import { Empty, Page, tabOf, Tabs } from '@/components/ui'
import { cairoDay, day, time } from '@/lib/format'
import { requireRole } from '@/lib/session'
import { listNotifications } from '@/modules/notifications'

export const metadata = { title: 'Notifications' }
export default async function Notifications({ searchParams }: PageProps<'/notifications'>) {
  const user = await requireRole('student', 'teacher', 'staff')
  const tab = tabOf((await searchParams).tab, ['all', 'unread'])
  const all = await listNotifications(user.id)
  const unread = all.filter((n) => !n.read_at)
  const rows = tab === 'unread' ? unread : all
  return <div className="max-w-3xl"><Page title="Notifications" actions={unread.length > 0 && <form action={readAllAction}><button className="btn btn-line btn-sm">Mark all as read</button></form>}>
    <Tabs base="/notifications" now={tab} items={[{ key: 'all', label: 'All' }, { key: 'unread', label: 'Unread', count: unread.length }]} />
    {rows.length === 0 ? <Empty>{tab === 'unread' ? 'You have read everything.' : 'Replies, reminders and announcements will appear here.'}</Empty> : [...Map.groupBy(rows, (n) => cairoDay(n.created_at)).values()].map((list) => <section key={list[0].id} className="grid gap-2"><h2 className="!text-base text-soft">{cairoDay(list[0].created_at) === cairoDay() ? 'Today' : day(list[0].created_at)}</h2>
      <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface">{list.map((n) => (
        <li key={n.id} className={`grid gap-1 p-4 sm:px-6 ${n.read_at ? '' : 'bg-sky'}`}>
          <span className="flex items-baseline justify-between gap-4">{n.payload.href ? <Link className="font-medium text-ink" href={n.payload.href}>{n.payload.title}</Link> : <b className="font-medium">{n.payload.title}</b>}<time className="whitespace-nowrap text-xs text-soft">{time(n.created_at)}</time></span>
          {n.payload.body && <p className="text-sm text-soft" dir="auto">{n.payload.body}</p>}
        </li>))}</ul></section>)}
  </Page></div>
}
