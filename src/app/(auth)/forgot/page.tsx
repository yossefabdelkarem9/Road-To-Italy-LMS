import Link from 'next/link'
import { forgotAction } from '@/app/actions/shared'
import { ActionForm } from '@/components/action-form'
import { Input, Page } from '@/components/ui'

export const metadata = { title: 'Forgot password' }
export default function Forgot() {
  return <Page title="Forgot your password?" sub="Enter the email of your account, and we will send you a link to choose a new one.">
    <ActionForm action={forgotAction} submit="Send link"><Input label="Email" name="email" type="email" autoComplete="email" required /></ActionForm>
    <p className="text-soft">No email on your account? Ask the team for a link on WhatsApp.</p>
    <p><Link className="link" href="/login">Back to log in</Link></p>
  </Page>
}
