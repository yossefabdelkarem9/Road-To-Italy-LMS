import type { Metadata } from 'next'
import { headers } from 'next/headers'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { loginAction } from '@/app/actions/auth'
import { ActionForm } from '@/components/action-form'
import { Input, Page } from '@/components/ui'
import { getUser, HOME } from '@/lib/session'
import { isInAppBrowser } from '@/modules/auth'

export const metadata: Metadata = { title: 'Log in' }

export default async function Login({ searchParams }: PageProps<'/login'>) {
  const user = await getUser()
  if (user) redirect(HOME[user.role])
  const inApp = isInAppBrowser((await headers()).get('user-agent') ?? '')
  return (
    <Page title="Log in">
      {(await searchParams).done && <p className="rounded-lg bg-sky px-3 py-2 text-azure">Password saved. Log in with it now.</p>}
      {inApp && <p className="rounded-lg bg-sand px-3 py-2 text-ochre">You opened this inside another app. Open the link in Chrome or Safari first, so this browser does not use up one of your two devices.</p>}
      <ActionForm action={loginAction} submit="Log in">
        <Input label="Email or mobile number" name="login" autoComplete="username" required />
        <Input label="Password" name="password" type="password" autoComplete="current-password" required />
      </ActionForm>
      <p className="text-soft">Forgot your password? Ask the team for a new link.</p>
      <p>New here? <Link className="link" href="/register">Create an account</Link></p>
    </Page>
  )
}
