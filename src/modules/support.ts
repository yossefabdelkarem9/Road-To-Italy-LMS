import { sql, tx } from '@/lib/db'
import { AppError, invalid, notFound } from '@/lib/errors'
import type { Role, User } from './auth'
import { notify, notifyStaff } from './notifications'

export const CATEGORY = { access: 'Logging in or my account', payment: 'Payments', class: 'Live class or recording', exam: 'Exam or score', content: 'Mistake in a question or file', other: 'Something else' } as const
export type Category = keyof typeof CATEGORY
export type Status = 'open' | 'answered' | 'closed'
export type Ticket = { id: number; user_id: number; name: string; role: Role; phone: string; category: Category; subject: string; status: Status; created_at: Date; updated_at: Date; messages: number }
export type Message = { id: number; author_id: number; author: string; role: Role; body: string; image_key: string | null; sent_at: Date }

const SELECT = () => sql`SELECT t.*, u.full_name AS name, u.role, u.phone, (SELECT count(*)::int FROM ticket_messages m WHERE m.ticket_id = t.id) AS messages FROM tickets t JOIN users u ON u.id = t.user_id`
export const myTickets = (userId: number) => sql<Ticket[]>`${SELECT()} WHERE t.user_id = ${userId} ORDER BY t.status = 'closed', t.updated_at DESC LIMIT 50`
/** المفتوح: الأقدم الأول عشان محدش يستنى كتير */
export const staffTickets = (status: Status) => sql<Ticket[]>`${SELECT()} WHERE t.status = ${status} ORDER BY ${status === 'open' ? sql`t.updated_at` : sql`t.updated_at DESC`} LIMIT 200`
export const ticketsOf = (userId: number) => sql<Ticket[]>`${SELECT()} WHERE t.user_id = ${userId} ORDER BY t.updated_at DESC LIMIT 10`
export const ticketCounts = async () => { const [c] = await sql<Record<Status, number>[]>`SELECT count(*) FILTER (WHERE status = 'open')::int AS open, count(*) FILTER (WHERE status = 'answered')::int AS answered, count(*) FILTER (WHERE status = 'closed')::int AS closed FROM tickets`; return c }

export async function getTicket(id: number, viewer: User) {
  const [t] = await sql<Ticket[]>`${SELECT()} WHERE t.id = ${id} ${viewer.role === 'staff' ? sql`` : sql`AND t.user_id = ${viewer.id}`}`
  if (!t) throw notFound()
  const messages = await sql<Message[]>`SELECT m.id, m.author_id, u.full_name AS author, u.role, m.body, m.image_key, m.sent_at FROM ticket_messages m JOIN users u ON u.id = m.author_id WHERE m.ticket_id = ${id} ORDER BY m.id`
  return { ...t, thread: messages }
}

export const openTicket = (user: User, i: { category: Category; subject: string; body: string; image: string | null }) => tx(async (t) => {
  const [{ n }] = await t<{ n: number }[]>`SELECT count(*)::int AS n FROM tickets WHERE user_id = ${user.id} AND created_at > now() - interval '1 day'`
  if (n >= 10) throw new AppError('rate_limited', 'You sent 10 requests today. Add to one of them instead.')
  const [k] = await t<{ id: number }[]>`INSERT INTO tickets (user_id, category, subject) VALUES (${user.id}, ${i.category}, ${i.subject}) RETURNING id`
  const [m] = await t<{ id: number }[]>`INSERT INTO ticket_messages (ticket_id, author_id, body, image_key) VALUES (${k.id}, ${user.id}, ${i.body}, ${i.image}) RETURNING id`
  await notifyStaff('ticket', `ticket:${m.id}`, { title: `Support request from ${user.full_name}`, body: i.subject, href: `/staff/support/${k.id}` }, t)
  return k.id
})

export const replyTicket = (id: number, user: User, body: string, image: string | null) => tx(async (t) => {
  const [k] = await t<{ user_id: number; subject: string }[]>`SELECT user_id, subject FROM tickets WHERE id = ${id} FOR UPDATE`
  if (!k || (user.role !== 'staff' && k.user_id !== user.id)) throw notFound()
  const [m] = await t<{ id: number }[]>`INSERT INTO ticket_messages (ticket_id, author_id, body, image_key) VALUES (${id}, ${user.id}, ${body}, ${image}) RETURNING id`
  // رد صاحب الطلب بيفتحه تاني حتى لو كان مقفول
  await t`UPDATE tickets SET status = ${user.role === 'staff' ? 'answered' : 'open'}, updated_at = now() WHERE id = ${id}`
  if (user.role === 'staff') await notify([k.user_id], 'ticket', `ticket:${m.id}`, { title: 'The team replied to your request', body: k.subject, href: `/support/${id}` }, t)
  else await notifyStaff('ticket', `ticket:${m.id}`, { title: `${user.full_name} replied`, body: k.subject, href: `/staff/support/${id}` }, t)
})
export async function closeTicket(id: number, user: User) {
  const r = await sql`UPDATE tickets SET status = 'closed', updated_at = now() WHERE id = ${id} AND status <> 'closed' ${user.role === 'staff' ? sql`` : sql`AND user_id = ${user.id}`}`
  if (!r.count) throw notFound()
}

// ===== بيانات التواصل =====

export type Contact = { whatsapp: string | null; email: string | null; hours: string | null }
export const getContact = async () => (await sql<Contact[]>`SELECT whatsapp, email, hours FROM contact`)[0]
export async function saveContact(c: Contact) {
  let w = c.whatsapp?.replace(/[\s()-]/g, '') ?? null
  if (w?.startsWith('00')) w = '+' + w.slice(2)
  if (w && /^01\d{9}$/.test(w)) w = '+2' + w
  if (w && !/^\+\d{8,15}$/.test(w)) throw invalid('Write the WhatsApp number with its country code, such as +20 10 1234 5678.')
  await sql`UPDATE contact SET whatsapp = ${w}, email = ${c.email}, hours = ${c.hours}`
}
