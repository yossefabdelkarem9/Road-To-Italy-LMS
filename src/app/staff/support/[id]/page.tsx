import Link from 'next/link'
import { AccessTag } from '@/components/access-tag'
import { StatusTag, Thread } from '@/components/ticket'
import { Page } from '@/components/ui'
import { dateTime } from '@/lib/format'
import { or404 } from '@/lib/page'
import { requireRole } from '@/lib/session'
import { studentEnrollment } from '@/modules/enrollment'
import { CATEGORY, getTicket, ticketsOf } from '@/modules/support'

export const metadata = { title: 'Support request' }
export default async function TicketPage({ params }: PageProps<'/staff/support/[id]'>) {
  const user = await requireRole('staff')
  const t = await or404(getTicket(Number((await params).id) || 0, user))
  const [e, others] = await Promise.all([t.role === 'student' ? studentEnrollment(t.user_id) : null, ticketsOf(t.user_id)])
  return <Page title={t.subject} sub={`${CATEGORY[t.category]}, sent ${dateTime(t.created_at)}`} back={{ href: '/staff/support', label: 'Support requests' }} actions={<StatusTag s={t.status} staff />}>
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]"><Thread t={t} viewer={user} />
      <aside className="grid gap-4"><section className="card grid justify-items-start gap-3"><h2>{t.name}</h2>{e ? <AccessTag a={e.access} /> : <span className="text-soft">Teacher</span>}<bdi className="num">{t.phone}</bdi>{e && <Link className="btn btn-line btn-sm" href={`/staff/students/${t.user_id}`}>Open student page</Link>}</section>
        {others.length > 1 && <section className="card grid gap-3"><h2>Other requests</h2><ul className="grid gap-2">{others.filter((o) => o.id !== t.id).map((o) => <li key={o.id}><Link className="link" href={`/staff/support/${o.id}`} dir="auto">{o.subject}</Link></li>)}</ul></section>}</aside></div>
  </Page>
}
