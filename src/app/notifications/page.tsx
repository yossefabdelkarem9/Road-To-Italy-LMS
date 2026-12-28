import Link from 'next/link'
import { readAllAction } from '@/app/actions/auth'
import { Empty, Page } from '@/components/ui'
import { dateTime } from '@/lib/format'
import { HOME, requireRole } from '@/lib/session'
import { listNotifications } from '@/modules/notifications'

export const metadata = { title: 'التنبيهات' }
export default async function Notifications() {
  const user = await requireRole('student', 'teacher', 'staff')
  const rows = await listNotifications(user.id)
  return (
    <main className="mx-auto max-w-2xl px-4 py-8">
      <Link className="link" href={HOME[user.role]}>رجوع للرئيسية</Link>
      <div className="mt-4"><Page title="التنبيهات" actions={rows.some((r) => !r.read_at) && <form action={readAllAction}><button className="btn btn-line btn-sm">علّم الكل مقروء</button></form>}>
        {rows.length === 0 ? <Empty>مفيش تنبيهات لسه.</Empty> : <ul className="grid gap-2">{rows.map((n) => (
          <li key={n.id} className={`card grid gap-1 ${n.read_at ? '' : 'border-s-4 border-s-rosso'}`}>
            {n.payload.href ? <Link className="font-medium text-ink" href={n.payload.href}>{n.payload.title}</Link> : <b className="font-medium">{n.payload.title}</b>}
            {n.payload.body && <p className="text-sm text-soft" dir="auto">{n.payload.body}</p>}
            <time className="text-xs text-soft">{dateTime(n.created_at)}</time>
          </li>))}</ul>}
      </Page></div>
    </main>
  )
}
