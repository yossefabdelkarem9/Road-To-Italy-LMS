import { cohortAction, contactAction, examRuleAction } from '@/app/actions/staff'
import { ActionForm } from '@/components/action-form'
import { Input, Page, Section, tabOf, Tabs } from '@/components/ui'
import { sql } from '@/lib/db'
import { requireRole } from '@/lib/session'
import { currentCohort, type Cohort } from '@/modules/enrollment'
import { getContact } from '@/modules/support'
import { KIND_NAME, type Kind } from '@/modules/exams/catalog'

export const metadata = { title: 'Settings' }
const CohortForm = ({ c }: { c: Cohort | null }) => <ActionForm action={cohortAction} submit={c ? 'Save' : 'Start the intake'} hidden={c ? { id: c.id } : {}} className="grid gap-4 sm:grid-cols-2" confirm={c ? undefined : 'The new intake becomes the current one and sign-ups go to it. Are you sure?'}>
  <Input label="Intake name" name="name" defaultValue={c?.name} placeholder="IMAT 2027" required /><Input label="Subscription price (EGP)" name="price" inputMode="decimal" defaultValue={c?.price_piastres ? c.price_piastres / 100 : ''} required />
  <Input label="Course start" name="starts_on" type="date" defaultValue={c?.starts_on} required /><Input label="IMAT exam day" hint="Subscriptions end at the end of this day" name="ends_on" type="date" defaultValue={c?.ends_on} required />
  <Input label="Second payment date" name="second_due_on" type="date" defaultValue={c?.second_due_on} required /><Input label="Grace days after the due date" name="grace_days" type="number" defaultValue={c?.grace_days ?? 3} required />
  <Input label="Reminder, days before the due date" name="reminder_days" type="number" defaultValue={c?.reminder_days ?? 7} required /><Input label="Teacher switch days" name="teacher_change_days" type="number" defaultValue={c?.teacher_change_days ?? 7} required />
  <Input label="Hours to reply to a question" name="qa_hours" type="number" defaultValue={c?.qa_hours ?? 12} required /><Input label="Teacher share starts at student number" name="share_starts_at_rank" type="number" defaultValue={c?.share_starts_at_rank ?? 31} required /></ActionForm>
export default async function Settings({ searchParams }: PageProps<'/staff/settings'>) {
  await requireRole('staff')
  const c = await currentCohort().catch(() => null)
  const rules = await sql<{ kind: Kind; question_count: number; duration_seconds: number; max_attempts: number }[]>`SELECT * FROM exam_rules WHERE kind <> 'full' ORDER BY kind`
  const contact = await getContact()
  const tab = c ? tabOf((await searchParams).tab, ['intake', 'exams', 'contact', 'new']) : 'intake'
  return <Page title="Settings">
    {c && <Tabs base="/staff/settings" now={tab} items={[{ key: 'intake', label: 'Current intake' }, { key: 'exams', label: 'Exam types' }, { key: 'contact', label: 'Contact' }, { key: 'new', label: 'New intake' }]} />}
    {tab === 'intake' && <Section title={c ? 'Current intake' : 'Start the first intake'}><CohortForm key={c?.id} c={c} /></Section>}
    {tab === 'exams' && <Section title="Exam types" note="The full mock is fixed like the IMAT: 60 questions in 100 minutes, one attempt."><ul className="divide-y divide-line">{rules.map((r) => <li key={r.kind} className="py-4"><ActionForm action={examRuleAction} submit="Save" button="btn btn-line btn-sm" hidden={{ kind: r.kind }} className="grid items-end gap-3 sm:grid-cols-[10rem_repeat(3,1fr)_auto]"><b className="pb-2 font-medium">{KIND_NAME[r.kind]}</b><Input label="Questions" name="questions" type="number" min={1} max={60} defaultValue={r.question_count} /><Input label="Minutes" name="minutes" type="number" min={1} max={300} defaultValue={r.duration_seconds / 60} /><Input label="Attempts" name="attempts" type="number" min={1} max={2} defaultValue={r.max_attempts} /></ActionForm></li>)}</ul></Section>}
    {tab === 'contact' && <Section title="Contact details" note="Visitors see a WhatsApp button, and students see these in Help and Support. Leave a field empty to hide it."><ActionForm action={contactAction} submit="Save" className="grid max-w-xl gap-4"><Input label="WhatsApp number" name="whatsapp" type="tel" inputMode="tel" defaultValue={contact.whatsapp ?? ''} placeholder="+20 10 1234 5678" /><Input label="Email" name="email" type="email" defaultValue={contact.email ?? ''} /><Input label="When the team replies" hint="Shown as “The team replies …”" name="hours" maxLength={120} defaultValue={contact.hours ?? ''} placeholder="every day, 10 am to 10 pm" /></ActionForm></Section>}
    {tab === 'new' && <Section title="New intake" note="For next year. The current intake keeps running for its students until it ends."><CohortForm c={null} /></Section>}</Page>
}
