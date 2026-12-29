import { cohortAction, examRuleAction } from '@/app/actions/staff'
import { ActionForm } from '@/components/action-form'
import { Fold, Input, Page, Section } from '@/components/ui'
import { sql } from '@/lib/db'
import { requireRole } from '@/lib/session'
import { currentCohort, type Cohort } from '@/modules/enrollment'
import { KIND_NAME, type Kind } from '@/modules/exams/catalog'

export const metadata = { title: 'Settings' }
const CohortForm = ({ c }: { c: Cohort | null }) => <ActionForm action={cohortAction} submit={c ? 'Save' : 'Start the intake'} hidden={c ? { id: c.id } : {}} className="grid gap-4 sm:grid-cols-2" confirm={c ? undefined : 'The new intake becomes the current one and sign-ups go to it. Are you sure?'}>
  <Input label="Intake name" name="name" defaultValue={c?.name} placeholder="IMAT 2027" required /><Input label="Subscription price (EGP)" name="price" inputMode="decimal" defaultValue={c?.price_piastres ? c.price_piastres / 100 : ''} required />
  <Input label="Course start" name="starts_on" type="date" defaultValue={c?.starts_on} required /><Input label="IMAT exam day" hint="Subscriptions end at the end of this day" name="ends_on" type="date" defaultValue={c?.ends_on} required />
  <Input label="Second payment date" name="second_due_on" type="date" defaultValue={c?.second_due_on} required /><Input label="Grace days after the due date" name="grace_days" type="number" defaultValue={c?.grace_days ?? 3} required />
  <Input label="Reminder, days before the due date" name="reminder_days" type="number" defaultValue={c?.reminder_days ?? 7} required /><Input label="Teacher switch days" name="teacher_change_days" type="number" defaultValue={c?.teacher_change_days ?? 7} required />
  <Input label="Hours to reply to a question" name="qa_hours" type="number" defaultValue={c?.qa_hours ?? 12} required /><Input label="Teacher share starts at student number" name="share_starts_at_rank" type="number" defaultValue={c?.share_starts_at_rank ?? 31} required /></ActionForm>
export default async function Settings() {
  await requireRole('staff')
  const c = await currentCohort().catch(() => null)
  const rules = await sql<{ kind: Kind; question_count: number; duration_seconds: number; max_attempts: number }[]>`SELECT * FROM exam_rules WHERE kind <> 'full' ORDER BY kind`
  return <Page title="Settings">
    <Section title={c ? 'Current intake' : 'Start the first intake'}><CohortForm key={c?.id} c={c} /></Section>
    <Section title="Exam types" note="The full mock is fixed like the IMAT: 60 questions in 100 minutes, one attempt."><ul className="divide-y divide-line">{rules.map((r) => <li key={r.kind} className="py-4"><ActionForm action={examRuleAction} submit="Save" button="btn btn-line btn-sm" hidden={{ kind: r.kind }} className="grid items-end gap-3 sm:grid-cols-[10rem_repeat(3,1fr)_auto]"><b className="pb-2 font-medium">{KIND_NAME[r.kind]}</b><Input label="Questions" name="questions" type="number" min={1} max={60} defaultValue={r.question_count} /><Input label="Minutes" name="minutes" type="number" min={1} max={300} defaultValue={r.duration_seconds / 60} /><Input label="Attempts" name="attempts" type="number" min={1} max={2} defaultValue={r.max_attempts} /></ActionForm></li>)}</ul></Section>
    {c && <Section title="New intake" note="For next year. The current intake keeps running for its students until it ends."><Fold title="Start an intake"><CohortForm c={null} /></Fold></Section>}</Page>
}
