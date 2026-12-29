import { sql, type Sql } from '@/lib/db'

type Payload = { title: string; body?: string; href?: string }

/** نفس dedupeKey لنفس المستخدم مش بيتبعت مرتين. */
export async function notify(userIds: number[], kind: string, dedupeKey: string, payload: Payload, db: Sql = sql) {
  for (const userId of userIds) {
    await db`INSERT INTO notifications (user_id, kind, dedupe_key, payload)
      VALUES (${userId}, ${kind}, ${dedupeKey}, ${db.json(payload)}) ON CONFLICT DO NOTHING`
  }
}

export async function notifyStaff(kind: string, dedupeKey: string, payload: Payload, db: Sql = sql) {
  const staff = await db<{ id: number }[]>`SELECT id FROM users WHERE role = 'staff' AND disabled_at IS NULL`
  await notify(staff.map((s) => s.id), kind, dedupeKey, payload, db)
}

export const unreadCount = async (userId: number) =>
  (await sql<{ n: number }[]>`SELECT count(*)::int AS n FROM notifications WHERE user_id = ${userId} AND read_at IS NULL`)[0].n

export const listNotifications = (userId: number) =>
  sql<{ id: number; payload: Payload; created_at: Date; read_at: Date | null }[]>`
    SELECT id, payload, created_at, read_at FROM notifications WHERE user_id = ${userId} ORDER BY id DESC LIMIT 60`

export const markAllRead = (userId: number) =>
  sql`UPDATE notifications SET read_at = now() WHERE user_id = ${userId} AND read_at IS NULL`

/** نفس key مش بيتبعت مرتين */
export async function sendEmail(m: { to: string; subject: string; text: string; key: string }) {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json', 'Idempotency-Key': m.key },
    body: JSON.stringify({ from: process.env.EMAIL_FROM, to: m.to, subject: m.subject, text: m.text }),
    signal: AbortSignal.timeout(10_000),
  })
  if (!res.ok) throw new Error(`Resend HTTP ${res.status}`)
}

/** الأنواع اللي بتتبعت إيميل كمان. الباقي جوه المنصة بس، عشان حد الـ100 إيميل في اليوم */
const EMAIL_KINDS = ['qa_new', 'qa_overdue', 'payment_reminder', 'payment_overdue', 'youtube_cleanup', 'shortage']

export async function sendPendingEmails() {
  if (!process.env.RESEND_API_KEY) return 0
  const rows = await sql<{ id: number; email: string; payload: Payload }[]>`
    SELECT n.id, u.email, n.payload FROM notifications n JOIN users u ON u.id = n.user_id
    WHERE n.emailed_at IS NULL AND n.kind IN ${sql(EMAIL_KINDS)} AND u.email IS NOT NULL
      AND u.disabled_at IS NULL AND n.created_at > now() - interval '1 day'
    ORDER BY n.id LIMIT 20`
  let sent = 0
  for (const r of rows) {
    const link = r.payload.href ? `\n\n${process.env.APP_URL}${r.payload.href}` : ''
    await sendEmail({ to: r.email, subject: r.payload.title, text: `${r.payload.body ?? r.payload.title}${link}`, key: `n-${r.id}` })
    await sql`UPDATE notifications SET emailed_at = now() WHERE id = ${r.id}`
    sent++
  }
  return sent
}
