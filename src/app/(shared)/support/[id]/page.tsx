import { StatusTag, Thread } from '@/components/ticket'
import { Page } from '@/components/ui'
import { or404 } from '@/lib/page'
import { requireRole } from '@/lib/session'
import { redirect } from 'next/navigation'
import { CATEGORY, getTicket } from '@/modules/support'

export const metadata = { title: 'Support request' }
export default async function TicketPage({ params }: PageProps<'/support/[id]'>) {
  const user = await requireRole('student', 'teacher', 'staff')
  const id = Number((await params).id) || 0
  if (user.role === 'staff') redirect(`/staff/support/${id}`)
  const t = await or404(getTicket(id, user))
  return <div className="max-w-3xl"><Page title={t.subject} sub={CATEGORY[t.category]} back={{ href: '/support', label: 'Support' }} actions={<StatusTag s={t.status} />}><Thread t={t} viewer={user} /></Page></div>
}
