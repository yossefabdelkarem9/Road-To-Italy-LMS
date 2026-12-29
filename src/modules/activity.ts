import { sql } from '@/lib/db'

/** يوم مذاكرة = امتحان خلص أو حصة أو تسجيل أو سؤال أو ملاحظة أو ملف اتذاكر */
export const activity = () => sql`(
  SELECT student_id AS user_id, finished_at AS at FROM attempts WHERE finished_at IS NOT NULL
  UNION ALL SELECT student_id, first_seen_at FROM attendance
  UNION ALL SELECT user_id, min(granted_at) FROM playback_grants GROUP BY user_id, session_id, (granted_at AT TIME ZONE 'Africa/Cairo')::date
  UNION ALL SELECT student_id, asked_at FROM qa_questions
  UNION ALL SELECT user_id, created_at FROM notes
  UNION ALL SELECT e.student_id, p.studied_at FROM lesson_progress p JOIN enrollments e ON e.id = p.enrollment_id WHERE p.studied_at IS NOT NULL)`

export type Day = { d: string; n: number }
export type Study = { days: Day[]; streak: number; best: number; week: { d: string; on: boolean; future: boolean }[]; done: number; goal: number; today: string }

const DAY = 86400_000
const shift = (d: string, n: number) => new Date(Date.parse(d) + n * DAY).toISOString().slice(0, 10)
/** الأسبوع من السبت */
export const weekStart = (d: string) => shift(d, -((new Date(d).getUTCDay() + 1) % 7))

export function studyStats(rows: Day[], today: string, goal: number, weeks = 26): Study {
  const n = new Map(rows.map((r) => [r.d, r.n]))
  // اليوم الحالي لسه ماخلصش، فلو فاضي السلسلة ماتتكسرش
  let streak = 0
  for (let d = n.has(today) ? today : shift(today, -1); n.has(d); d = shift(d, -1)) streak++
  let best = 0, run = 0, prev = ''
  for (const d of [...n.keys()].sort()) { run = prev && shift(prev, 1) === d ? run + 1 : 1; best = Math.max(best, run); prev = d }
  const start = weekStart(today)
  const week = Array.from({ length: 7 }, (_, i) => shift(start, i)).map((d) => ({ d, on: n.has(d), future: d > today }))
  const from = shift(start, -7 * (weeks - 1))
  const days: Day[] = []
  for (let d = from; d <= today; d = shift(d, 1)) days.push({ d, n: n.get(d) ?? 0 })
  return { days, streak, best, week, done: week.filter((w) => w.on).length, goal, today }
}

export async function study(userId: number): Promise<Study> {
  const [rows, [u]] = await Promise.all([
    sql<Day[]>`SELECT (at AT TIME ZONE 'Africa/Cairo')::date AS d, count(*)::int AS n FROM ${activity()} x WHERE user_id = ${userId} GROUP BY 1`,
    sql<{ goal: number; today: string }[]>`SELECT weekly_goal AS goal, (now() AT TIME ZONE 'Africa/Cairo')::date AS today FROM users WHERE id = ${userId}`,
  ])
  return studyStats(rows, u.today, u.goal)
}
export const setGoal = (userId: number, goal: number) => sql`UPDATE users SET weekly_goal = ${goal} WHERE id = ${userId}`
