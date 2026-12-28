import type { Metadata } from 'next'
import Link from 'next/link'
import { connection } from 'next/server'
import { registerAction } from '@/app/actions/auth'
import { ActionForm } from '@/components/action-form'
import { Input, Page } from '@/components/ui'
import { currentCohort, subjectOptions } from '@/modules/enrollment'

export const metadata: Metadata = { title: 'التسجيل' }

export default async function Register() {
  await connection() // المواد والمدرسين بيتغيروا، فالصفحة مش ثابتة وقت الـ build
  const cohort = await currentCohort().catch(() => null)
  if (!cohort) return <Page title="التسجيل مقفول دلوقتي"><p>لسه مفيش كورس مفتوح للتسجيل. تابع مع الفريق.</p></Page>
  const subjects = await subjectOptions(cohort.id)
  return (
    <Page title="سجل في الكورس" sub="بعد التسجيل، الفريق بيفعّل حسابك أول ما الدفعة الأولى توصل.">
      <ActionForm action={registerAction} submit="سجلني" className="grid gap-8">
        <fieldset className="grid gap-4"><legend className="mb-3 font-display text-lg font-semibold">بياناتك</legend>
          <Input label="الاسم بالكامل" name="full_name" autoComplete="name" required maxLength={100} />
          <Input label="رقم الموبايل" hint="هتدخل بيه كل مرة، وهيظهر على التسجيلات" name="phone" type="tel" dir="ltr" autoComplete="username" required />
          <Input label="الإيميل (اختياري)" name="email" type="email" dir="ltr" autoComplete="email" />
          <Input label="كلمة السر" hint="8 حروف أو أكتر" name="password" type="password" dir="ltr" autoComplete="new-password" minLength={8} required />
        </fieldset>
        <fieldset className="grid gap-4"><legend className="mb-3 font-display text-lg font-semibold">ولي الأمر</legend>
          <Input label="الاسم" name="parent_name" required maxLength={100} />
          <Input label="رقم الواتساب" hint="بيوصله تقرير كل أسبوع" name="parent_phone" type="tel" dir="ltr" required />
        </fieldset>
        <fieldset className="grid gap-5"><legend className="font-display text-lg font-semibold">مدرسك الأساسي</legend>
          <p className="-mt-2 text-sm text-soft">بيرد على أسئلتك ويتابع درجاتك. هتشوف حصص المدرسين الاتنين في كل الأحوال، وتقدر تغيّره مرة واحدة في أول أسبوع.</p>
          {subjects.map((s) => (
            <div key={s.id} role="radiogroup" aria-label={s.name_ar} className="grid gap-2">
              <span className="font-medium">{s.name_ar}</span>
              {s.teachers.length === 1 ? <span className="text-soft">{s.teachers[0].full_name}</span> : (
                <div className="grid gap-2 sm:grid-cols-2">{s.teachers.map((t) => (
                  <label key={t.id} className="flex min-h-12 items-center gap-3 rounded-lg border border-line bg-white px-3 has-checked:border-pine has-checked:bg-leaf">
                    <input type="radio" className="size-4 accent-pine" name={`teacher_${s.id}`} value={t.id} required />{t.full_name}
                  </label>))}</div>
              )}
            </div>
          ))}
        </fieldset>
        <label className="flex items-start gap-3"><input type="checkbox" name="consent" className="mt-1.5 size-4 accent-pine" required />
          <span>موافق، وولي أمري موافق، إن الكورس يحفظ بياناتي ودرجاتي ويبعت تقرير أسبوعي لولي الأمر على الواتساب.</span></label>
      </ActionForm>
      <p>عندك حساب؟ <Link className="link" href="/login">ادخل</Link></p>
    </Page>
  )
}
