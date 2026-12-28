import { setPasswordAction } from '@/app/actions/auth'
import { ActionForm } from '@/components/action-form'
import { Input, Page } from '@/components/ui'
import { passwordLinkUser } from '@/modules/auth'

export const metadata = { title: 'كلمة السر', referrer: 'no-referrer' as const }

export default async function SetPassword({ params }: PageProps<'/set-password/[token]'>) {
  const { token } = await params
  const user = await passwordLinkUser(token)
  if (!user) return <Page title="اللينك ده مش شغال"><p>خلص وقته أو اتستخدم قبل كده. اطلب لينك جديد من الفريق.</p></Page>
  return (
    <Page title="اختار كلمة السر" sub={user.full_name}>
      <ActionForm action={setPasswordAction} submit="احفظ" hidden={{ token }}>
        <Input label="كلمة السر الجديدة" hint="8 حروف أو أكتر" name="password" type="password" dir="ltr" autoComplete="new-password" minLength={8} required />
        <Input label="اكتبها تاني" name="again" type="password" dir="ltr" autoComplete="new-password" required />
      </ActionForm>
    </Page>
  )
}
