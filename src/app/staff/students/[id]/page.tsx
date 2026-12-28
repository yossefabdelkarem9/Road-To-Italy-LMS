import * as A from '@/app/actions/staff'
import { AccessTag } from '@/components/access-tag'
import { ActionForm } from '@/components/action-form'
import { Accuracy, Scores, Weak } from '@/components/progress'
import { Fold, Input, Page, Section, Select, Table, Tag } from '@/components/ui'
import { cairoInput, date, dateTime, egp } from '@/lib/format'
import { or404 } from '@/lib/page'
import { requireRole } from '@/lib/session'
import { listDevices } from '@/modules/auth'
import { getCohort, primaryTeachers, studentEnrollment, subjectOptions } from '@/modules/enrollment'
import { KIND_AR, type Kind } from '@/modules/exams/catalog'
import { studentScores, subjectAccuracy, weakTopics } from '@/modules/reports'
import { getStudent, installmentsOf, paymentsOf, studentAttempts } from '@/modules/students'

const METHOD: Record<string, string> = { instapay: 'إنستاباي', bank_transfer: 'تحويل بنكي', other: 'تاني' }
const PayFields = ({ now }: { now: string }) => <><Select label="الطريقة" name="method">{Object.entries(METHOD).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select><Input label="وقت التحويل" hint="من الإيصال، لأنه بيحدد ترتيب الدفع" name="paid_at" type="datetime-local" defaultValue={now} required /><Input label="رقم العملية (اختياري)" name="reference" dir="ltr" maxLength={100} /></>

export default async function StudentPage({ params }: PageProps<'/staff/students/[id]'>) {
  await requireRole('staff')
  const s = await or404(getStudent(Number((await params).id) || 0))
  const e = await studentEnrollment(s.id)
  const cohort = await getCohort(e.cohort_id)
  const [inst, pays, teachers, options, devices, scores, acc, weak, attempts] = await Promise.all([installmentsOf(e.id), paymentsOf(e.id), primaryTeachers(e.id), subjectOptions(cohort.id), listDevices(s.id), studentScores(s.id, cohort.id), subjectAccuracy(s.id, cohort.id), weakTopics(s.id, cohort.id), studentAttempts(s.id, cohort.id)])
  const now = cairoInput(new Date())
  const price = cohort.price_piastres ? (e.is_renewal ? cohort.price_piastres / 2 : cohort.price_piastres) / 100 : undefined
  return (
    <Page title={s.full_name} sub={<><bdi dir="ltr" className="num">{s.phone}</bdi> · {cohort.name} · ولي الأمر: {e.parent_name} <bdi dir="ltr" className="num">{e.parent_phone}</bdi></>} actions={<AccessTag a={e.access} />}>
      {e.access === 'pending' && <Section title="فعّل الحساب" note={e.is_renewal ? 'تجديد، فالسعر المقترح نص السعر.' : 'سجل الدفعة الأولى، والحساب بيفتح فورًا.'}>
        <ActionForm action={A.activateAction} submit="فعّل الحساب" hidden={{ enrollment: e.id }} className="grid gap-4 sm:grid-cols-2"><Input label="سعر الاشتراك كله (ج.م)" name="total" inputMode="decimal" defaultValue={price} required /><Input label="المدفوع دلوقتي (ج.م)" hint="نص السعر على الأقل" name="paid" inputMode="decimal" defaultValue={price && Math.ceil(price * 50) / 100} required /><PayFields now={now} /><Input label="ميعاد الدفعة التانية" name="second_due_on" type="date" defaultValue={cohort.second_due_on} required /></ActionForm></Section>}
      {inst.length > 0 && <Section title="المدفوعات">
        <ul className="grid gap-3">{inst.map((i) => { const left = i.amount_piastres - i.paid; return <li key={i.id} className="grid gap-2 rounded-lg border border-line p-3"><p className="flex flex-wrap items-center gap-3"><b className="font-medium">الدفعة {i.number === 1 ? 'الأولى' : 'التانية'}</b><span className="num">{egp(i.amount_piastres)}</span><span className="text-soft">ميعادها {date(i.due_on)}</span>{left <= 0 ? <Tag tone="green">اتدفعت</Tag> : <Tag tone={i.late ? 'red' : 'amber'}>باقي {egp(left)}</Tag>}</p>
          {left > 0 && <div className="flex flex-wrap gap-x-6"><Fold title="سجل دفعة"><ActionForm action={A.paymentAction} submit="سجل" hidden={{ installment: i.id }} className="grid gap-4 sm:grid-cols-2"><Input label="المبلغ (ج.م)" name="amount" inputMode="decimal" defaultValue={left / 100} required /><PayFields now={now} /></ActionForm></Fold><Fold title="غيّر الميعاد"><ActionForm action={A.dueDateAction} submit="احفظ" hidden={{ installment: i.id }}><Input label="الميعاد الجديد" name="due_on" type="date" defaultValue={i.due_on} required /></ActionForm></Fold></div>}</li> })}</ul>
        <Fold title={`كل الحركات (${pays.length})`}><Table head={['المبلغ', 'الدفعة', 'الطريقة', 'وقت التحويل', 'سجلها', '']} empty="">{pays.map((p) => <tr key={p.id}><td className="num whitespace-nowrap" dir="ltr">{egp(p.amount_piastres)}</td><td>{p.number}</td><td>{METHOD[p.method]} {p.reference && <bdi className="text-soft">{p.reference}</bdi>}</td><td className="whitespace-nowrap">{dateTime(p.paid_at)}</td><td>{p.by}</td><td>{p.reversed ? <Tag>اتلغت</Tag> : !p.reverses_id && <ActionForm action={A.reversePaymentAction} submit="الغي" button="btn btn-line btn-sm" hidden={{ payment: p.id }} confirm="هتتسجل حركة عكسية، ولو الدفعة ميعادها عدى الحساب ممكن يقف. متأكد؟" />}</td></tr>)}</Table></Fold></Section>}
      <div className="grid items-start gap-4 lg:grid-cols-2 [&>*]:min-w-0">
        <Section title="الأجهزة" note="أقصى حاجة جهازين. امسح القديم عشان يدخل من جديد.">{devices.length === 0 ? <p className="text-soft">لسه مادخلش.</p> : <ul className="grid gap-3">{devices.map((d) => <li key={d.id} className="flex flex-wrap items-center justify-between gap-2"><span>{d.label}<br /><span className="text-sm text-soft">آخر دخول {dateTime(d.last_seen_at)}</span></span><ActionForm action={A.revokeDeviceAction} submit="امسح الجهاز" button="btn btn-line btn-sm" hidden={{ device: d.id }} confirm={`${d.label} هيخرج فورًا. متأكد؟`} /></li>)}</ul>}</Section>
        <Section title="المدرسين">{teachers.map((t) => { const others = options.find((o) => o.id === t.subject_id)?.teachers.filter((x) => x.id !== t.teacher_id) ?? []; return <div key={t.subject_id}><p><b className="font-medium">{t.name_ar}</b> {t.teacher}</p>{others.length > 0 && <Fold title="غيّر"><ActionForm action={A.staffTeacherAction} submit="غيّر" button="btn btn-line btn-sm" hidden={{ enrollment: e.id, subject: t.subject_id }}><Select label="المدرس الجديد" name="teacher">{others.map((o) => <option key={o.id} value={o.id}>{o.full_name}</option>)}</Select></ActionForm></Fold>}</div> })}</Section>
        <Section title="الحساب"><ActionForm action={A.passwordLinkAction} submit="اعمل لينك كلمة سر جديدة" button="btn btn-line" hidden={{ user: s.id }} />
          {e.access !== 'pending' && e.access !== 'cancelled' && <ActionForm action={A.blockAction} submit={e.access === 'blocked' ? 'افتح الحساب' : 'وقّف الحساب'} button={`btn ${e.access === 'blocked' ? '' : 'btn-line'}`} hidden={{ enrollment: e.id, on: e.access === 'blocked' ? 0 : 1 }} />}
          {e.access !== 'cancelled' && <Fold title="إلغاء الاشتراك"><ActionForm action={A.cancelEnrollmentAction} submit="الغي الاشتراك نهائي" button="btn btn-red" hidden={{ enrollment: e.id }} confirm="الإلغاء نهائي. متأكد؟" /></Fold>}</Section>
        <Section title="آخر المحاولات" note="لو نت الطالب قطع، افتحله المحاولة لوقت زيادة.">{attempts.length === 0 ? <p className="text-soft">لسه مفيش.</p> : <ul className="grid gap-2">{attempts.slice(0, 6).map((a) => <li key={a.id}><p className="flex flex-wrap items-center gap-2"><span>{a.title}</span><span className="text-sm text-soft">{KIND_AR[a.kind as Kind]} · {a.number} · {dateTime(a.started_at)}</span>{a.status === 'in_progress' && <Tag tone="red">شغالة</Tag>}</p><Fold title="مدد أو افتح"><ActionForm action={A.extendAttemptAction} submit="مدد" button="btn btn-line btn-sm" hidden={{ attempt: a.id }}><Input label="دقايق زيادة" name="minutes" type="number" min={1} max={180} required /><Input label="السبب" name="reason" required /></ActionForm></Fold></li>)}</ul>}</Section>
        <Section title="المستوى"><Accuracy rows={acc} /></Section><Section title="نقط الضعف"><Weak rows={weak} /></Section>
      </div>
      <Section title="الدرجات"><Scores rows={scores} /></Section>
    </Page>
  )
}
