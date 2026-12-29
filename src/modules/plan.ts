import { sql } from '@/lib/db'
import { invalid, notFound } from '@/lib/errors'
import { cairoDay } from '@/lib/format'
import { STEP_DO } from '@/lib/progress'
import { KIND_NAME } from './exams/catalog'
import { lessonStates, steps } from './exams/journey'
import { cardState, studentExams } from './exams/list'
import { LATE_HOURS } from './reports'
import { upcoming } from './sessions'

export type PlanItem = { key: string; kind: 'lesson' | 'class' | 'exam' | 'payment' | 'own'; title: string; sub: string; at: Date | null; day: string; href?: string; task?: number }
export type Bucket = 'Overdue' | 'Today' | 'Next 7 days' | 'Later'
const plus = (d: string, n: number) => new Date(Date.parse(d) + n * 86400_000).toISOString().slice(0, 10)

export function bucket(day: string, today: string): Bucket {
  return day < today ? 'Overdue' : day === today ? 'Today' : day <= plus(today, 7) ? 'Next 7 days' : 'Later'
}
/** خطوات الدروس والحصص والامتحانات والأقساط بتتحسب لوحدها، ومعاهم مهام الطالب نفسه */
export async function plan(userId: number, enrollmentId: number, cohortId: number) {
  const today = cairoDay()
  const [lessons, classes, exams, dues, own, ended] = await Promise.all([
    lessonStates(userId, cohortId, { startedOnly: true }), upcoming(cohortId, { limit: 12 }), studentExams(userId, cohortId),
    sql<{ id: number; number: number; due_on: string }[]>`SELECT i.id, i.number, i.due_on FROM installments i WHERE i.enrollment_id = ${enrollmentId} AND i.amount_piastres > coalesce((SELECT sum(amount_piastres) FROM payments p WHERE p.installment_id = i.id), 0)`,
    sql<{ id: number; title: string; due_on: string; done: boolean }[]>`SELECT id, title, due_on, done_at IS NOT NULL AS done FROM tasks WHERE user_id = ${userId} AND (done_at IS NULL OR done_at > now() - interval '7 days') ORDER BY due_on, id`,
    sql<{ lesson_id: number; at: Date }[]>`SELECT lesson_id, min(ended_at) AS at FROM class_sessions WHERE cohort_id = ${cohortId} AND status = 'ended' GROUP BY 1`,
  ])
  const taught = new Map(ended.map((e) => [e.lesson_id, e.at.getTime()]))
  const items: PlanItem[] = [
    ...lessons.flatMap((l) => { const now = steps(l).find((s) => s.state === 'current'); if (!now) return []; const at = new Date(taught.get(l.id)! + LATE_HOURS * 3600_000)
      return [{ key: `lesson-${l.id}`, kind: 'lesson' as const, title: `${STEP_DO[now.key]}: ${l.title}`, sub: l.subject, at: null, day: cairoDay(at), href: `/lessons/${l.id}` }] }),
    ...classes.map((s) => ({ key: `class-${s.id}`, kind: 'class' as const, title: s.lesson, sub: `Live class with ${s.teacher}`, at: s.status === 'live' ? new Date() : s.scheduled_start, day: cairoDay(s.status === 'live' ? new Date() : s.scheduled_start), href: `/sessions/${s.id}` })),
    ...exams.flatMap((e) => { const s = cardState(e); if (!['open', 'running', 'soon'].includes(s) || !(s === 'soon' ? e.opens_at : e.closes_at)) return []; const at = s === 'soon' ? e.opens_at! : e.closes_at!
      return [{ key: `exam-${e.id}`, kind: 'exam' as const, title: e.title, sub: `${KIND_NAME[e.kind]}, ${s === 'soon' ? 'opens' : 'closes'}`, at, day: cairoDay(at), href: '/exams' }] }),
    ...dues.map((d) => ({ key: `due-${d.id}`, kind: 'payment' as const, title: `Payment ${d.number}`, sub: 'Subscription', at: null, day: d.due_on, href: '/account?tab=payments' })),
    ...own.filter((t) => !t.done).map((t) => ({ key: `own-${t.id}`, kind: 'own' as const, title: t.title, sub: 'Your own task', at: null, day: t.due_on, task: t.id })),
  ].sort((a, b) => a.day.localeCompare(b.day) || (a.at?.getTime() ?? 0) - (b.at?.getTime() ?? 0))
  return { today, items, done: own.filter((t) => t.done) }
}

export async function addTask(userId: number, title: string, due: string) {
  if (due < cairoDay()) throw invalid('Choose today or a later date.')
  const [{ n }] = await sql<{ n: number }[]>`SELECT count(*)::int AS n FROM tasks WHERE user_id = ${userId} AND done_at IS NULL`
  if (n >= 100) throw invalid('You have 100 open tasks. Finish or delete some first.')
  await sql`INSERT INTO tasks (user_id, title, due_on) VALUES (${userId}, ${title}, ${due})`
}
export async function setTaskDone(userId: number, id: number, on: boolean) {
  const r = await sql`UPDATE tasks SET done_at = ${on ? sql`now()` : null} WHERE id = ${id} AND user_id = ${userId}`
  if (!r.count) throw notFound()
}
export async function removeTask(userId: number, id: number) {
  const r = await sql`DELETE FROM tasks WHERE id = ${id} AND user_id = ${userId}`
  if (!r.count) throw notFound()
}
