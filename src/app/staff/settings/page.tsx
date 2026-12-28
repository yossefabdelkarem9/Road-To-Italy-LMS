import { cohortAction, examRuleAction } from '@/app/actions/staff'
import { ActionForm } from '@/components/action-form'
import { Fold, Input, Page, Section } from '@/components/ui'
import { sql } from '@/lib/db'
import { requireRole } from '@/lib/session'
import { currentCohort, type Cohort } from '@/modules/enrollment'
import { KIND_AR, type Kind } from '@/modules/exams/catalog'

export const metadata = { title: 'الإعدادات' }
const CohortForm = ({ c }: { c: Cohort | null }) => <ActionForm action={cohortAction} submit={c ? 'احفظ' : 'ابدأ الدفعة'} hidden={c ? { id: c.id } : {}} className="grid gap-4 sm:grid-cols-2" confirm={c ? undefined : 'الدفعة الجديدة هتبقى هي الحالية، والتسجيل هيبقى فيها. متأكد؟'}>
  <Input label="اسم الدفعة" name="name" defaultValue={c?.name} placeholder="IMAT 2027" required /><Input label="سعر الاشتراك (ج.م)" name="price" inputMode="decimal" defaultValue={c?.price_piastres ? c.price_piastres / 100 : ''} required />
  <Input label="بداية الكورس" name="starts_on" type="date" defaultValue={c?.starts_on} required /><Input label="يوم امتحان IMAT" hint="الاشتراكات بتنتهي آخر اليوم ده" name="ends_on" type="date" defaultValue={c?.ends_on} required />
  <Input label="ميعاد الدفعة التانية" name="second_due_on" type="date" defaultValue={c?.second_due_on} required /><Input label="أيام السماح بعد الميعاد" name="grace_days" type="number" defaultValue={c?.grace_days ?? 3} required />
  <Input label="التنبيه قبل الميعاد بكام يوم" name="reminder_days" type="number" defaultValue={c?.reminder_days ?? 7} required /><Input label="أيام تغيير المدرس" name="teacher_change_days" type="number" defaultValue={c?.teacher_change_days ?? 7} required />
  <Input label="ساعات الرد على السؤال" name="qa_hours" type="number" defaultValue={c?.qa_hours ?? 12} required /><Input label="نسبة المدرس من الطالب رقم" name="share_starts_at_rank" type="number" defaultValue={c?.share_starts_at_rank ?? 31} required /></ActionForm>
export default async function Settings() {
  await requireRole('staff')
  const c = await currentCohort().catch(() => null)
  const rules = await sql<{ kind: Kind; question_count: number; duration_seconds: number; max_attempts: number }[]>`SELECT * FROM exam_rules WHERE kind <> 'full' ORDER BY kind`
  return <Page title="الإعدادات">
    <Section title={c ? 'الدفعة الحالية' : 'ابدأ أول دفعة'}><CohortForm key={c?.id} c={c} /></Section>
    <Section title="أنواع الامتحانات" note="الشامل ثابت زي IMAT: 60 سؤال في 100 دقيقة، ومحاولة واحدة."><ul className="divide-y divide-line">{rules.map((r) => <li key={r.kind} className="py-4"><ActionForm action={examRuleAction} submit="احفظ" button="btn btn-line btn-sm" hidden={{ kind: r.kind }} className="grid items-end gap-3 sm:grid-cols-[10rem_repeat(3,1fr)_auto]"><b className="pb-2 font-medium">{KIND_AR[r.kind]}</b><Input label="أسئلة" name="questions" type="number" min={1} max={60} defaultValue={r.question_count} /><Input label="دقايق" name="minutes" type="number" min={1} max={300} defaultValue={r.duration_seconds / 60} /><Input label="محاولات" name="attempts" type="number" min={1} max={2} defaultValue={r.max_attempts} /></ActionForm></li>)}</ul></Section>
    {c && <Section title="دفعة جديدة" note="للسنة الجاية. الدفعة الحالية بتفضل شغالة لطلبتها لحد نهايتها."><Fold title="ابدأ دفعة"><CohortForm c={null} /></Fold></Section>}</Page>
}
