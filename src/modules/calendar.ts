import { sql } from '@/lib/db'
import type { User } from './auth'
import { KIND_NAME, type Kind } from './exams/catalog'

export type CalEvent = { key: string; kind: 'class' | 'exam' | 'payment'; title: string; sub: string; at: Date; end: Date | null; href: string; live?: boolean }

export async function events(user: User, cohortId: number, from: Date, to: Date): Promise<CalEvent[]> {
  const base = user.role === 'student' ? '/sessions' : `/${user.role}/sessions`
  const [sessions, exams, dues] = await Promise.all([
    sql<{ id: number; lesson: string; subject: string; teacher: string; at: Date; end: Date; live: boolean }[]>`
      SELECT cs.id, l.title AS lesson, s.name AS subject, u.full_name AS teacher, coalesce(cs.started_at, cs.scheduled_start) AS at, coalesce(cs.ended_at, cs.scheduled_end) AS end, cs.status = 'live' AS live
      FROM class_sessions cs JOIN lessons l ON l.id = cs.lesson_id JOIN subjects s ON s.id = cs.subject_id JOIN users u ON u.id = cs.teacher_id
      WHERE cs.cohort_id = ${cohortId} AND cs.status <> 'cancelled' AND coalesce(cs.started_at, cs.scheduled_start) >= ${from} AND coalesce(cs.started_at, cs.scheduled_start) < ${to} ${user.role === 'teacher' ? sql`AND cs.teacher_id = ${user.id}` : sql``}`,
    // المدرس بيشوف امتحانات مواده والشامل. مراجعة كل يوم مش هنا عشان الزحمة
    sql<{ id: number; kind: Kind; title: string; at: Date; end: Date | null }[]>`
      SELECT e.id, e.kind, e.title, e.opens_at AS at, e.closes_at AS end FROM exams e WHERE e.cohort_id = ${cohortId} AND e.opens_at >= ${from} AND e.opens_at < ${to} AND e.kind IN ('subject', 'full') ${user.role === 'staff' ? sql`` : sql`AND e.published_at IS NOT NULL`}
        ${user.role === 'teacher' ? sql`AND (e.subject_id IS NULL OR e.subject_id IN (SELECT subject_id FROM subject_teachers WHERE teacher_id = ${user.id} AND cohort_id = ${cohortId}))` : sql``}`,
    user.role !== 'student' ? [] : sql<{ id: number; number: number; at: Date }[]>`SELECT i.id, i.number, (i.due_on::timestamp + interval '12 hours') AT TIME ZONE 'Africa/Cairo' AS at FROM installments i JOIN enrollments e ON e.id = i.enrollment_id
      WHERE e.student_id = ${user.id} AND e.cohort_id = ${cohortId} AND i.due_on >= (${from}::timestamptz AT TIME ZONE 'Africa/Cairo')::date AND i.due_on < (${to}::timestamptz AT TIME ZONE 'Africa/Cairo')::date
        AND i.amount_piastres > coalesce((SELECT sum(amount_piastres) FROM payments p WHERE p.installment_id = i.id), 0)`,
  ])
  return [
    ...sessions.map((s) => ({ key: `class-${s.id}`, kind: 'class' as const, title: s.lesson, sub: user.role === 'teacher' ? s.subject : `${s.subject}, ${s.teacher}`, at: s.at, end: s.end, href: `${base}/${s.id}`, live: s.live })),
    ...exams.map((e) => ({ key: `exam-${e.id}`, kind: 'exam' as const, title: e.title, sub: KIND_NAME[e.kind], at: e.at, end: e.end, href: user.role === 'student' ? '/exams' : user.role === 'staff' ? `/staff/exams/${e.id}` : '/teacher/calendar' })),
    ...dues.map((d) => ({ key: `due-${d.id}`, kind: 'payment' as const, title: `Payment ${d.number} due`, sub: 'Subscription', at: d.at, end: null, href: '/account' })),
  ].sort((a, b) => a.at.getTime() - b.at.getTime())
}

const stamp = (d: Date) => d.toISOString().replace(/[-:]|\.\d{3}/g, '')
const text = (s: string) => s.replace(/[\\;,]/g, (c) => '\\' + c).replace(/\r?\n/g, '\\n')
/** السطر بالكتير 75 بايت، والباقي في سطر بيبدأ بمسافة */
function fold(line: string) {
  const out: string[] = []
  let cur = '', size = 0
  for (const ch of line) {
    const n = Buffer.byteLength(ch)
    if (size + n > 74) { out.push(cur); cur = ' '; size = 1 }
    cur += ch; size += n
  }
  return [...out, cur].join('\r\n')
}
export function ics(list: CalEvent[], origin: string, now = new Date()) {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Road to Italy//LMS//EN', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:Road to Italy',
    ...list.flatMap((e) => ['BEGIN:VEVENT', `UID:${e.key}@road-to-italy`, `DTSTAMP:${stamp(now)}`, `DTSTART:${stamp(e.at)}`, `DTEND:${stamp(e.end ?? new Date(e.at.getTime() + 1800_000))}`,
      `SUMMARY:${text(e.title)}`, `DESCRIPTION:${text(`${e.sub}\n${origin}${e.href}`)}`, ...(e.kind === 'class' ? ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${text(e.title)}`, 'TRIGGER:-PT15M', 'END:VALARM'] : []), 'END:VEVENT']), 'END:VCALENDAR']
  return lines.map(fold).join('\r\n') + '\r\n'
}
