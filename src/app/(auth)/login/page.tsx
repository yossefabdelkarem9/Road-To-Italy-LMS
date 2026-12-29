import type { Metadata } from 'next'
import { headers } from 'next/headers'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { loginAction } from '@/app/actions/auth'
import { ActionForm } from '@/components/action-form'
import { Input, Page } from '@/components/ui'
import { getUser, HOME } from '@/lib/session'
import { isInAppBrowser } from '@/modules/auth'

export const metadata: Metadata = { title: 'الدخول' }

export default async function Login({ searchParams }: PageProps<'/login'>) {
  const user = await getUser()
  if (user) redirect(HOME[user.role])
  const inApp = isInAppBrowser((await headers()).get('user-agent') ?? '')
  return (
    <Page title="الدخول">
      {(await searchParams).done && <p className="rounded-lg bg-sky px-3 py-2 text-azure">كلمة السر اتحفظت. ادخل بيها دلوقتي.</p>}
      {inApp && <p className="rounded-lg bg-sand px-3 py-2 text-ochre">إنت فاتح من جوه تطبيق تاني. افتح اللينك في Chrome أو Safari الأول، عشان المتصفح ده مايتحسبش جهاز من الجهازين بتوعك.</p>}
      <ActionForm action={loginAction} submit="دخول">
        <Input label="رقم الموبايل" name="phone" type="tel" dir="ltr" autoComplete="username" required />
        <Input label="كلمة السر" name="password" type="password" dir="ltr" autoComplete="current-password" required />
      </ActionForm>
      <p className="text-soft">نسيت كلمة السر؟ كلم الفريق يبعتلك لينك جديد.</p>
      <p>أول مرة؟ <Link className="link" href="/register">سجل في الكورس</Link></p>
    </Page>
  )
}
