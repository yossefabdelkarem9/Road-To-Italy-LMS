import { emailAction, passwordAction } from '@/app/actions/shared'
import { ActionForm } from './action-form'
import { Input, Section } from './ui'

/** نفس الخانات للطالب والمدرس والإدارة */
export function AccountForms({ email }: { email: string | null }) {
  return <div className="grid gap-4 lg:grid-cols-2 [&>*]:min-w-0">
    <Section title="Email" note={email ? `You log in with ${email}` : 'Add an email so you can log in with it and reset your password yourself'}><ActionForm action={emailAction} submit="Change email"><Input label="New email" name="email" type="email" autoComplete="email" required /><Input label="Your password, to confirm" name="current" type="password" autoComplete="current-password" required /></ActionForm></Section>
    <Section title="Password" note="Changing it logs out your other devices"><ActionForm action={passwordAction} submit="Change password" reset><Input label="Current password" name="current" type="password" autoComplete="current-password" required /><Input label="New password" hint="8 characters or more" name="password" type="password" autoComplete="new-password" minLength={8} required /><Input label="New password again" name="again" type="password" autoComplete="new-password" minLength={8} required /></ActionForm></Section>
  </div>
}
