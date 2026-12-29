import { setPasswordAction } from '@/app/actions/auth'
import Link from 'next/link'
import { ActionForm } from '@/components/action-form'
import { Input, Page } from '@/components/ui'
import { passwordLinkUser } from '@/modules/auth'

export const metadata = { title: 'Password', referrer: 'no-referrer' as const }

export default async function SetPassword({ params }: PageProps<'/set-password/[token]'>) {
  const { token } = await params
  const user = await passwordLinkUser(token)
  if (!user) return <Page title="This link does not work"><p>It has expired or was already used. <Link className="link" href="/forgot">Get a new link by email</Link>, or ask the team.</p></Page>
  return (
    <Page title="Choose a password" sub={user.full_name}>
      <ActionForm action={setPasswordAction} submit="Save" hidden={{ token }}>
        <Input label="New password" hint="8 characters or more" name="password" type="password" autoComplete="new-password" minLength={8} required />
        <Input label="Type it again" name="again" type="password" autoComplete="new-password" required />
      </ActionForm>
    </Page>
  )
}
