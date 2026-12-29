import Link from 'next/link'
import { redirect } from 'next/navigation'
import { Page } from '@/components/ui'
import { studentContext } from '@/lib/student'

const TEXT = {
  pending: ['Your account is waiting for activation', 'We have your details. Transfer the first payment and send the receipt to the team, and they will activate your account. This page then opens by itself.'],
  overdue: ['Your account is paused until the payment is recorded', 'Your payment is more than 3 days overdue. Transfer the amount and send the receipt to the team, and your account opens immediately. Your scores and work are safe.'],
  blocked: ['Your account is suspended', 'Contact the team to find out why.'],
  ended: ['Your subscription has ended', 'Your scores are still here. If you are repeating next year, ask the team about renewing at half price.'],
  cancelled: ['Your subscription was cancelled', 'If this was a mistake, contact the team.'],
}
export default async function Waiting() {
  const { enrollment } = await studentContext()
  if (enrollment.access === 'open') redirect('/learn')
  const [title, body] = TEXT[enrollment.access]
  return <Page title={title}><p className="max-w-prose">{body}</p><p className="flex gap-4"><Link className="link" href="/account">Account and payments</Link>{enrollment.access === 'ended' && <Link className="link" href="/progress">My scores</Link>}</p></Page>
}
