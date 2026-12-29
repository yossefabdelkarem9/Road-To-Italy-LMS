import Link from 'next/link'
import { readAllAction } from '@/app/actions/auth'
import { Brand, Empty, Page } from '@/components/ui'
import { dateTime } from '@/lib/format'
import { HOME, requireRole } from '@/lib/session'
import { listNotifications } from '@/modules/notifications'

export const metadata = { title: 'Notifications' }
export default async function Notifications() {
  const user = await requireRole('student', 'teacher', 'staff')
  const rows = await listNotifications(user.id)
  return (
    <><header className="border-b border-line bg-surface"><div className="wrap flex h-16 items-center justify-between"><Brand href={HOME[user.role]} /><Link className="btn btn-line btn-sm" href={HOME[user.role]}>Back to home</Link></div></header>
    <main className="mx-auto max-w-3xl px-4 py-8">
      <div><Page title="Notifications" actions={rows.some((r) => !r.read_at) && <form action={readAllAction}><button className="btn btn-line btn-sm">Mark all as read</button></form>}>
        {rows.length === 0 ? <Empty>No notifications yet.</Empty> : <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface">{rows.map((n) => (
          <li key={n.id} className={`grid gap-1 p-4 sm:px-6 ${n.read_at ? '' : 'bg-sky'}`}>
            {n.payload.href ? <Link className="font-medium text-ink" href={n.payload.href}>{n.payload.title}</Link> : <b className="font-medium">{n.payload.title}</b>}
            {n.payload.body && <p className="text-sm text-soft" dir="auto">{n.payload.body}</p>}
            <time className="text-xs text-soft">{dateTime(n.created_at)}</time>
          </li>))}</ul>}
      </Page></div>
    </main></>
  )
}
