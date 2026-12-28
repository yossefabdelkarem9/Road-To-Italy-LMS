import { sql } from '@/lib/db'
import { notFound } from '@/lib/errors'
import type { Access } from './enrollment'

export type Installment = { id: number; number: number; amount_piastres: number; due_on: string; paid: number; late: boolean }
export const installmentsOf = (enrollmentId: number) => sql<Installment[]>`
  SELECT i.id, i.number, i.amount_piastres, i.due_on, coalesce(sum(p.amount_piastres), 0)::bigint AS paid, i.due_on < (now() AT TIME ZONE 'Africa/Cairo')::date AS late
  FROM installments i LEFT JOIN payments p ON p.installment_id = i.id WHERE i.enrollment_id = ${enrollmentId} GROUP BY i.id ORDER BY i.number`

export const paymentsOf = (enrollmentId: number) => sql<{ id: number; amount_piastres: number; method: string; reference: string | null; paid_at: Date; by: string; reverses_id: number | null; reversed: boolean; number: number }[]>`
  SELECT p.*, u.full_name AS by, i.number, EXISTS (SELECT 1 FROM payments r WHERE r.reverses_id = p.id) AS reversed FROM payments p JOIN users u ON u.id = p.recorded_by JOIN installments i ON i.id = p.installment_id
  WHERE p.enrollment_id = ${enrollmentId} ORDER BY p.id`

export const listStudents = (cohortId: number, f: { q?: string; access?: string }) => {
  const like = f.q ? '%' + f.q.replace(/[\\%_]/g, '\\$&').replace(/^0(?=1)/, '') + '%' : null
  return sql<{ id: number; full_name: string; phone: string; access: Access; devices: number; created_at: Date; is_renewal: boolean }[]>`
    SELECT u.id, u.full_name, u.phone, a.access, e.created_at, e.is_renewal, (SELECT count(*)::int FROM devices d WHERE d.user_id = u.id AND d.revoked_at IS NULL) AS devices
    FROM enrollments e JOIN users u ON u.id = e.student_id JOIN enrollment_access a ON a.enrollment_id = e.id
    WHERE e.cohort_id = ${cohortId} ${like ? sql`AND (u.full_name ILIKE ${like} OR u.phone LIKE ${like})` : sql``} ${f.access ? sql`AND a.access = ${f.access}` : sql``}
    ORDER BY a.access = 'pending' DESC, u.full_name`
}
/** طلبة الدفعات القديمة اللي لسه ماجددوش */
export const formerStudents = (cohortId: number) => sql<{ id: number; full_name: string; phone: string; cohort: string }[]>`
  SELECT DISTINCT ON (u.id) u.id, u.full_name, u.phone, c.name AS cohort FROM users u JOIN enrollments e ON e.student_id = u.id JOIN cohorts c ON c.id = e.cohort_id
  WHERE u.role = 'student' AND NOT EXISTS (SELECT 1 FROM enrollments x WHERE x.student_id = u.id AND x.cohort_id = ${cohortId}) ORDER BY u.id, c.starts_on DESC`

export async function getStudent(id: number) {
  const [u] = await sql<{ id: number; full_name: string; phone: string; email: string | null }[]>`SELECT id, full_name, phone, email FROM users WHERE id = ${id} AND role = 'student'`
  if (!u) throw notFound()
  return u
}
export type Member = { id: number; role: 'teacher' | 'staff'; full_name: string; phone: string; email: string | null; is_owner: boolean; disabled_at: Date | null; ready: boolean; subjects: string | null }
export const listMembers = (cohortId: number | null) => sql<Member[]>`SELECT u.id, u.role, u.full_name, u.phone, u.email, u.is_owner, u.disabled_at, u.password_hash IS NOT NULL AS ready,
    (SELECT string_agg(s.name_ar, '، ' ORDER BY s.sort) FROM subject_teachers st JOIN subjects s ON s.id = st.subject_id WHERE st.teacher_id = u.id AND st.cohort_id = ${cohortId}) AS subjects
  FROM users u WHERE u.role <> 'student' ORDER BY u.role DESC, u.full_name`
export const studentAttempts = (studentId: number, cohortId: number) => sql<{ id: number; title: string; kind: string; number: number; status: string; started_at: Date }[]>`
  SELECT a.id, e.title, e.kind, a.number, a.status, a.started_at FROM attempts a JOIN exams e ON e.id = a.exam_id WHERE a.student_id = ${studentId} AND e.cohort_id = ${cohortId} ORDER BY a.id DESC LIMIT 15`
