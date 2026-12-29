import { sql, tx, type Sql } from '@/lib/db'
import { AppError, invalid, notFound } from '@/lib/errors'
import { date } from '@/lib/format'
import { audit } from './audit'
import { checkPassword, createPasswordLink, hashPassword, normalizePhone } from './auth'
import { notify, notifyStaff } from './notifications'

export type Access = 'open' | 'pending' | 'overdue' | 'blocked' | 'ended' | 'cancelled'
export type Cohort = {
  id: number; name: string; starts_on: string; ends_on: string; second_due_on: string; grace_days: number
  reminder_days: number; teacher_change_days: number; share_starts_at_rank: number; qa_hours: number
  price_piastres: number | null; is_current: boolean
}
export type Enrollment = {
  id: number; student_id: number; cohort_id: number; access: Access; activated_at: Date | null
  parent_name: string | null; parent_phone: string | null; is_renewal: boolean
}

export async function currentCohort(): Promise<Cohort> {
  const [c] = await sql<Cohort[]>`SELECT * FROM cohorts WHERE is_current`
  if (!c) throw invalid('مفيش دفعة حالية. الفريق يحددها من الإعدادات.')
  return c
}
export const getCohort = async (id: number) => (await sql<Cohort[]>`SELECT * FROM cohorts WHERE id = ${id}`)[0]

/** آخر اشتراك للطالب، وحالة دخوله محسوبة دلوقتي */
export async function studentEnrollment(studentId: number, db: Sql = sql): Promise<Enrollment> {
  const [e] = await db<Enrollment[]>`
    SELECT e.id, e.student_id, e.cohort_id, a.access, e.activated_at, e.parent_name, e.parent_phone, e.is_renewal
    FROM enrollments e JOIN enrollment_access a ON a.enrollment_id = e.id JOIN cohorts c ON c.id = e.cohort_id
    WHERE e.student_id = ${studentId} ORDER BY (a.access = 'open') DESC, c.starts_on DESC LIMIT 1`
  if (!e) throw notFound()
  return e
}

const CLOSED: Record<Exclude<Access, 'open'>, string> = {
  pending: 'حسابك لسه ماتفعلش.', overdue: 'حسابك واقف لحد ما الدفعة تتسجل.', blocked: 'حسابك موقوف. كلم الفريق.',
  ended: 'اشتراكك خلص.', cancelled: 'اشتراكك ملغي. كلم الفريق.',
}

export async function openEnrollment(studentId: number, db: Sql = sql) {
  const e = await studentEnrollment(studentId, db)
  if (e.access !== 'open') throw new AppError('access_closed', CLOSED[e.access])
  return e
}

export type SubjectOption = { id: number; code: string; name_ar: string; teachers: { id: number; full_name: string }[] }
export const subjectOptions = (cohortId: number) => sql<SubjectOption[]>`
  SELECT s.id, s.code, s.name_ar, json_agg(json_build_object('id', u.id, 'full_name', u.full_name) ORDER BY u.id) AS teachers
  FROM subjects s JOIN subject_teachers st ON st.subject_id = s.id AND st.cohort_id = ${cohortId} JOIN users u ON u.id = st.teacher_id
  GROUP BY s.id ORDER BY s.sort`

export type RegisterInput = {
  full_name: string; phone: string; email: string | null; password: string
  parent_name: string; parent_phone: string; teachers: Map<number, number>
}

export async function register(input: RegisterInput) {
  const cohort = await currentCohort()
  const phone = normalizePhone(input.phone)
  const parentPhone = normalizePhone(input.parent_phone)
  if (phone === parentPhone) throw invalid('رقم ولي الأمر لازم يكون غير رقمك.')
  checkPassword(input.password)
  const chosen = resolveTeachers(await subjectOptions(cohort.id), input.teachers)
  const hashed = await hashPassword(input.password)
  await tx(async (t) => {
    const [u] = await t<{ id: number }[]>`INSERT INTO users (role, full_name, phone, email, password_hash)
      VALUES ('student', ${input.full_name}, ${phone}, ${input.email}, ${hashed}) ON CONFLICT (phone) DO NOTHING RETURNING id`
    if (!u) throw invalid('الرقم ده متسجل قبل كده. ادخل بيه، أو كلم الفريق لو نسيت كلمة السر.')
    const [e] = await t<{ id: number }[]>`INSERT INTO enrollments (student_id, cohort_id, parent_name, parent_phone, consented_at)
      VALUES (${u.id}, ${cohort.id}, ${input.parent_name}, ${parentPhone}, now()) RETURNING id`
    for (const [subject, teacher] of chosen)
      await t`INSERT INTO primary_teachers (enrollment_id, subject_id, teacher_id, created_by) VALUES (${e.id}, ${subject}, ${teacher}, ${u.id})`
    await notifyStaff('registration', `reg-${e.id}`, { title: `طالب جديد مستني التفعيل: ${input.full_name}`, href: `/staff/students/${u.id}` }, t)
  })
}

/** لازم مدرس لكل مادة، والمادة اللي ليها مدرس واحد بتتحدد لوحدها */
function resolveTeachers(options: SubjectOption[], picks: Map<number, number>) {
  return options.map((s): [number, number] => {
    if (s.teachers.length === 1) return [s.id, s.teachers[0].id]
    const pick = picks.get(s.id)
    if (!pick || !s.teachers.some((x) => x.id === pick)) throw invalid(`اختار مدرس ${s.name_ar}.`)
    return [s.id, pick]
  })
}

/** سعر التجديد نص السعر، والمبلغ بيتقسم دفعتين */
export function splitPrice(total: number): [number, number] {
  const first = Math.ceil(total / 2)
  return [first, total - first]
}

export async function activate(enrollmentId: number, by: number, input: {
  total_piastres: number; paid_piastres: number; method: 'bank_transfer' | 'instapay' | 'other'; reference: string | null; paid_at: Date; second_due_on: string
}) {
  await tx(async (t) => {
    const [e] = await t<{ id: number; student_id: number; cohort_id: number; status: string; starts_on: string }[]>`
      SELECT e.id, e.student_id, e.cohort_id, e.status, c.starts_on FROM enrollments e JOIN cohorts c ON c.id = e.cohort_id WHERE e.id = ${enrollmentId} FOR UPDATE OF e`
    if (!e) throw notFound()
    if (e.status !== 'pending') throw invalid('الحساب ده متفعل قبل كده.')
    if (input.total_piastres < 200) throw invalid('اكتب سعر الاشتراك.')
    const [first, second] = splitPrice(input.total_piastres)
    if (input.paid_piastres < first) throw invalid('المبلغ المدفوع أقل من الدفعة الأولى (نص السعر).')
    if (input.paid_piastres > input.total_piastres) throw invalid('المبلغ المدفوع أكبر من سعر الاشتراك.')
    const [i1, i2] = await t<{ id: number }[]>`INSERT INTO installments (enrollment_id, number, amount_piastres, due_on)
      VALUES (${e.id}, 1, ${first}, (now() AT TIME ZONE 'Africa/Cairo')::date), (${e.id}, 2, ${second}, ${input.second_due_on}) RETURNING id`
    const pay = (inst: number, amount: number) => t`INSERT INTO payments (enrollment_id, installment_id, amount_piastres, method, reference, paid_at, recorded_by)
      VALUES (${e.id}, ${inst}, ${amount}, ${input.method}, ${input.reference}, ${input.paid_at}, ${by})`
    await pay(i1.id, first)
    if (input.paid_piastres > first) await pay(i2.id, input.paid_piastres - first)
    await t`UPDATE enrollments SET status = 'active', activated_at = now(), activated_by = ${by} WHERE id = ${e.id}`
    await audit(t, by, 'enrollment.activate', 'enrollments', e.id, { total: input.total_piastres, paid: input.paid_piastres })
    await notify([e.student_id], 'activated', `activated-${e.id}`, { title: 'حسابك اتفعل. أهلًا بيك في الكورس', href: '/learn' }, t)
  })
}

export async function recordPayment(installmentId: number, by: number, input: { amount: number; method: 'bank_transfer' | 'instapay' | 'other'; reference: string | null; paid_at: Date }) {
  await tx(async (t) => {
    const [i] = await t<{ id: number; enrollment_id: number; number: number; amount_piastres: number; student_id: number }[]>`
      SELECT i.*, e.student_id FROM installments i JOIN enrollments e ON e.id = i.enrollment_id WHERE i.id = ${installmentId} FOR UPDATE OF i`
    if (!i) throw notFound()
    const [{ paid }] = await t<{ paid: number }[]>`SELECT coalesce(sum(amount_piastres), 0)::bigint AS paid FROM payments WHERE installment_id = ${i.id}`
    if (input.amount <= 0) throw invalid('اكتب المبلغ.')
    if (input.amount > i.amount_piastres - paid) throw invalid('المبلغ أكبر من الباقي على الدفعة دي.')
    const [p] = await t<{ id: number }[]>`INSERT INTO payments (enrollment_id, installment_id, amount_piastres, method, reference, paid_at, recorded_by)
      VALUES (${i.enrollment_id}, ${i.id}, ${input.amount}, ${input.method}, ${input.reference}, ${input.paid_at}, ${by}) RETURNING id`
    await audit(t, by, 'payment.record', 'payments', p.id, { amount: input.amount })
    await notify([i.student_id], 'payment', `payment-${p.id}`, { title: 'دفعتك اتسجلت. شكرًا', href: '/account' }, t)
  })
}

export async function reversePayment(paymentId: number, by: number) {
  await tx(async (t) => {
    const [p] = await t<{ id: number; enrollment_id: number; installment_id: number; amount_piastres: number; method: string; reverses_id: number | null }[]>`
      SELECT * FROM payments WHERE id = ${paymentId}`
    if (!p || p.reverses_id) throw notFound()
    const [r] = await t<{ id: number }[]>`INSERT INTO payments (enrollment_id, installment_id, amount_piastres, method, reference, paid_at, recorded_by, reverses_id)
      VALUES (${p.enrollment_id}, ${p.installment_id}, ${-p.amount_piastres}, ${p.method}, 'إلغاء', now(), ${by}, ${p.id})
      ON CONFLICT (reverses_id) DO NOTHING RETURNING id`
    if (!r) throw invalid('الدفعة دي اتلغت قبل كده.')
    await audit(t, by, 'payment.reverse', 'payments', p.id)
  })
}

export const setDueDate = (installmentId: number, dueOn: string, by: number) => tx(async (t) => {
  const [r] = await t`UPDATE installments SET due_on = ${dueOn} WHERE id = ${installmentId} RETURNING id`
  if (!r) throw notFound()
  await audit(t, by, 'installment.due', 'installments', installmentId, { due_on: dueOn })
})

export const setBlocked = (enrollmentId: number, blocked: boolean, by: number) => tx(async (t) => {
  await t`UPDATE enrollments SET manual_block_at = ${blocked ? t`now()` : null} WHERE id = ${enrollmentId}`
  await audit(t, by, blocked ? 'enrollment.block' : 'enrollment.unblock', 'enrollments', enrollmentId)
})

export const setCancelled = (enrollmentId: number, by: number) => tx(async (t) => {
  await t`UPDATE enrollments SET status = 'cancelled' WHERE id = ${enrollmentId}`
  await audit(t, by, 'enrollment.cancel', 'enrollments', enrollmentId)
})

/** نقل طالب قديم للدفعة الحالية، بنفس مدرسينه لو لسه موجودين */
export async function renew(studentId: number, by: number) {
  const cohort = await currentCohort()
  const old = await studentEnrollment(studentId)
  if (old.cohort_id === cohort.id) throw invalid('الطالب ده مشترك في الدفعة الحالية بالفعل.')
  const previous = new Map((await primaryTeachers(old.id)).map((p) => [p.subject_id, p.teacher_id]))
  const options = await subjectOptions(cohort.id)
  await tx(async (t) => {
    const [e] = await t<{ id: number }[]>`INSERT INTO enrollments (student_id, cohort_id, is_renewal, parent_name, parent_phone, consented_at)
      VALUES (${studentId}, ${cohort.id}, true, ${old.parent_name}, ${old.parent_phone}, now()) ON CONFLICT DO NOTHING RETURNING id`
    if (!e) throw invalid('الطالب ده مشترك في الدفعة الحالية بالفعل.')
    for (const s of options) {
      const keep = s.teachers.find((x) => x.id === previous.get(s.id)) ?? s.teachers[0]
      await t`INSERT INTO primary_teachers (enrollment_id, subject_id, teacher_id, created_by) VALUES (${e.id}, ${s.id}, ${keep.id}, ${by})`
    }
    await audit(t, by, 'enrollment.renew', 'enrollments', e.id)
  })
}

export const primaryTeachers = (enrollmentId: number, db: Sql = sql) =>
  db<{ subject_id: number; code: string; name_ar: string; teacher_id: number; teacher: string; self_changes: number }[]>`
    SELECT p.subject_id, s.code, s.name_ar, p.teacher_id, u.full_name AS teacher,
      (SELECT count(*)::int FROM primary_teachers x JOIN enrollments e ON e.id = x.enrollment_id
        WHERE x.enrollment_id = p.enrollment_id AND x.subject_id = p.subject_id AND x.ends_at IS NOT NULL
          AND x.changed_by = e.student_id) AS self_changes
    FROM primary_teachers p JOIN subjects s ON s.id = p.subject_id JOIN users u ON u.id = p.teacher_id
    WHERE p.enrollment_id = ${enrollmentId} AND p.ends_at IS NULL ORDER BY s.sort`

/** آخر يوم الطالب يقدر يغير فيه بنفسه: 7 أيام من بداية الكورس أو التفعيل، الأبعد فيهم */
export async function canChangeTeacher(enrollmentId: number) {
  const [r] = await sql<{ ok: boolean; until: string }[]>`
    WITH w AS (SELECT greatest(c.starts_on, (coalesce(e.activated_at, now()) AT TIME ZONE 'Africa/Cairo')::date) + c.teacher_change_days - 1 AS until
      FROM enrollments e JOIN cohorts c ON c.id = e.cohort_id WHERE e.id = ${enrollmentId})
    SELECT until, (now() AT TIME ZONE 'Africa/Cairo')::date <= until AS ok FROM w`
  return r
}

export async function changeTeacher(enrollmentId: number, subjectId: number, teacherId: number, by: { id: number; role: string }) {
  const window = await canChangeTeacher(enrollmentId)
  await tx(async (t) => {
    const [e] = await t<{ cohort_id: number; student_id: number }[]>`SELECT cohort_id, student_id FROM enrollments WHERE id = ${enrollmentId} FOR UPDATE`
    if (!e || (by.role === 'student' && e.student_id !== by.id)) throw notFound()
    const current = (await primaryTeachers(enrollmentId, t)).find((p) => p.subject_id === subjectId)
    if (by.role === 'student') {
      if (!window.ok) throw invalid('فترة تغيير المدرس خلصت. كلم الفريق لو محتاج تغيّر.')
      if (current && current.self_changes > 0) throw invalid('غيّرت المدرس في المادة دي قبل كده. التغيير مرة واحدة بس.')
    }
    if (current?.teacher_id === teacherId) throw invalid('ده مدرسك الحالي.')
    const [ok] = await t`SELECT 1 FROM subject_teachers WHERE cohort_id = ${e.cohort_id} AND subject_id = ${subjectId} AND teacher_id = ${teacherId}`
    if (!ok) throw invalid('المدرس ده مش بيدرس المادة دي.')
    await t`UPDATE primary_teachers SET ends_at = now(), changed_by = ${by.id} WHERE enrollment_id = ${enrollmentId} AND subject_id = ${subjectId} AND ends_at IS NULL`
    await t`INSERT INTO primary_teachers (enrollment_id, subject_id, teacher_id, created_by) VALUES (${enrollmentId}, ${subjectId}, ${teacherId}, ${by.id})`
    await audit(t, by.id, 'teacher.change', 'enrollments', enrollmentId, { subject: subjectId, teacher: teacherId })
  })
}

export async function createMember(input: { role: 'teacher' | 'staff'; full_name: string; phone: string; email: string | null }, by: number) {
  const phone = normalizePhone(input.phone)
  return tx(async (t) => {
    const [u] = await t<{ id: number }[]>`INSERT INTO users (role, full_name, phone, email) VALUES (${input.role}, ${input.full_name}, ${phone}, ${input.email})
      ON CONFLICT (phone) DO NOTHING RETURNING id`
    if (!u) throw invalid('الرقم ده متسجل قبل كده.')
    await audit(t, by, 'user.create', 'users', u.id, { role: input.role })
    return createPasswordLink(u.id, by, t)
  })
}

export const setDisabled = (userId: number, disabled: boolean, by: number) => tx(async (t) => {
  if (userId === by) throw invalid('مش هينفع تقفل حسابك بنفسك.')
  await t`UPDATE users SET disabled_at = ${disabled ? t`now()` : null} WHERE id = ${userId}`
  if (disabled) await t`DELETE FROM auth_sessions WHERE user_id = ${userId}`
  await audit(t, by, disabled ? 'user.disable' : 'user.enable', 'users', userId)
})

/** تنبيه قبل الميعاد، وتنبيه لما الحساب يقف */
export async function paymentReminders() {
  const rows = await sql<{ id: number; student_id: number; due_on: string; overdue: boolean }[]>`
    WITH d AS (SELECT (now() AT TIME ZONE 'Africa/Cairo')::date AS today)
    SELECT i.id, e.student_id, i.due_on, d.today > i.due_on + c.grace_days AS overdue
    FROM installments i JOIN enrollments e ON e.id = i.enrollment_id AND e.status = 'active' JOIN cohorts c ON c.id = e.cohort_id, d
    WHERE d.today >= i.due_on - c.reminder_days AND d.today <= c.ends_on
      AND i.amount_piastres > coalesce((SELECT sum(amount_piastres) FROM payments p WHERE p.installment_id = i.id), 0)`
  for (const r of rows) {
    if (r.overdue) await notify([r.student_id], 'payment_overdue', `overdue-${r.id}-${r.due_on}`, { title: 'حسابك وقف لأن ميعاد الدفعة عدى', body: 'ادفع وكلم الفريق، وحسابك يفتح في نفس اللحظة.', href: '/account' })
    else await notify([r.student_id], 'payment_reminder', `due-${r.id}-${r.due_on}`, { title: `ميعاد الدفعة الجاية ${date(r.due_on)}`, body: 'ادفع قبل الميعاد عشان حسابك يفضل شغال.', href: '/account' })
  }
}
