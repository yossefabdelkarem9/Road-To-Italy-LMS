import type { Metadata } from 'next'
import Link from 'next/link'
import { connection } from 'next/server'
import { registerAction } from '@/app/actions/auth'
import { ActionForm } from '@/components/action-form'
import { Input, Page } from '@/components/ui'
import { currentCohort, subjectOptions } from '@/modules/enrollment'

export const metadata: Metadata = { title: 'Sign up' }

export default async function Register() {
  await connection() // المواد والمدرسين بيتغيروا، فالصفحة مش ثابتة وقت الـ build
  const cohort = await currentCohort().catch(() => null)
  if (!cohort) return <Page title="Enrolment is closed right now"><p>There is no course open for enrolment yet. Check with the team.</p></Page>
  const subjects = await subjectOptions(cohort.id)
  return (
    <Page title="Create an account" sub="After you sign up, the team activates your account as soon as your first payment arrives.">
      <ActionForm action={registerAction} submit="Create my account" className="grid gap-8">
        <fieldset className="grid gap-4"><legend className="mb-3 font-display text-lg font-semibold">Your details</legend>
          <Input label="Full name" name="full_name" autoComplete="name" required maxLength={100} />
          <Input label="Mobile number" hint="You will log in with it, and it appears on recordings" name="phone" type="tel" autoComplete="username" required />
          <Input label="Email (optional)" name="email" type="email" autoComplete="email" />
          <Input label="Password" hint="8 characters or more" name="password" type="password" autoComplete="new-password" minLength={8} required />
        </fieldset>
        <fieldset className="grid gap-4"><legend className="mb-3 font-display text-lg font-semibold">Parent or guardian</legend>
          <Input label="Name" name="parent_name" required maxLength={100} />
          <Input label="WhatsApp number" hint="Gets a report every week" name="parent_phone" type="tel" required />
        </fieldset>
        <fieldset className="grid gap-5"><legend className="font-display text-lg font-semibold">Your main teacher</legend>
          <p className="text-sm text-soft">They answer your questions and follow your scores. You can watch both teachers’ classes either way, and you can switch once in the first week.</p>
          {subjects.map((s) => (
            <div key={s.id} role="radiogroup" aria-label={s.name} className="grid gap-2">
              <span className="font-medium">{s.name}</span>
              {s.teachers.length === 1 ? <span className="text-soft">{s.teachers[0].full_name}</span> : (
                <div className="grid gap-2 sm:grid-cols-2">{s.teachers.map((t) => (
                  <label key={t.id} className="flex min-h-12 items-center gap-3 rounded-lg border border-line bg-surface px-3 has-checked:border-azure has-checked:bg-sky">
                    <input type="radio" className="size-4 accent-azure" name={`teacher_${s.id}`} value={t.id} required />{t.full_name}
                  </label>))}</div>
              )}
            </div>
          ))}
        </fieldset>
        <label className="flex items-start gap-3"><input type="checkbox" name="consent" className="mt-1.5 size-4 accent-azure" required />
          <span>My parent and I agree that the course may store my details and scores and send a weekly report to my parent on WhatsApp.</span></label>
      </ActionForm>
      <p>Already have an account? <Link className="link" href="/login">Log in</Link></p>
    </Page>
  )
}
