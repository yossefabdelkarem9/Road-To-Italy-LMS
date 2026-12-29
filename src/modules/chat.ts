import { sql, tx, type Sql } from '@/lib/db'
import { AppError, invalid, notFound } from '@/lib/errors'
import { audit } from './audit'
import type { User } from './auth'
import { visibleSession, type Session } from './sessions'

export type ChatMessage = {
  id: number; rev: number; body: string; sent_at: string; pinned: boolean; removed: boolean
  user_id: number; name: string; role: 'student' | 'teacher' | 'admin'; mine: boolean
  reply: { name: string; body: string } | null; likes: number; liked: boolean
}
export type ChatFeed = { messages: ChatMessage[]; last: number; closed: string | null; on: boolean; viewers: number; status: Session['status'] }

const EARLY_MINUTES = 30
export const canModerate = (s: Session, user: User) => user.role === 'staff' || (user.role === 'teacher' && s.teacher_id === user.id)

/** null = يقدر يكتب، أو السبب */
async function closedReason(s: Session, user: User, db: Sql = sql): Promise<string | null> {
  if (s.status === 'ended') return 'The class has ended. You can still read the chat.'
  if (s.status === 'cancelled') return 'This class was cancelled.'
  if (canModerate(s, user)) return null
  if (!s.chat_on) return 'The teacher paused the chat.'
  if (s.status === 'scheduled' && Date.now() < s.scheduled_start.getTime() - EARLY_MINUTES * 60_000) return `The chat opens ${EARLY_MINUTES} minutes before the class.`
  const [m] = await db`SELECT 1 FROM chat_mutes WHERE cohort_id = ${s.cohort_id} AND user_id = ${user.id}`
  return m ? 'You cannot write in the chat. Contact the team if you think this is a mistake.' : null
}

/** «Ahmed M.»: الطالب مش بيشوف الاسم الكامل لزميله */
export const shortName = (n: string) => { const [a, b] = n.split(/\s+/); return b ? `${a} ${b[0]}.` : a }

async function messages(s: Session, user: User, after: number, only?: number): Promise<ChatMessage[]> {
  type Row = Omit<ChatMessage, 'role' | 'mine'> & { role: string }
  const rows = await sql<Row[]>`
    SELECT m.id, m.rev, CASE WHEN m.removed_by IS NULL THEN m.body ELSE '' END AS body, m.sent_at, m.pinned, m.removed_by IS NOT NULL AS removed,
      u.id AS user_id, u.full_name AS name, u.role,
      CASE WHEN r.id IS NOT NULL THEN json_build_object('name', ru.full_name, 'student', ru.role = 'student', 'body', CASE WHEN r.removed_by IS NULL THEN left(r.body, 120) ELSE 'Removed message' END) END AS reply,
      (SELECT count(*)::int FROM chat_likes k WHERE k.message_id = m.id) AS likes,
      EXISTS (SELECT 1 FROM chat_likes k WHERE k.message_id = m.id AND k.user_id = ${user.id}) AS liked
    FROM chat_messages m JOIN users u ON u.id = m.user_id LEFT JOIN chat_messages r ON r.id = m.reply_to LEFT JOIN users ru ON ru.id = r.user_id
    WHERE m.session_id = ${s.id} ${only ? sql`AND m.id = ${only}` : after ? sql`AND m.rev > ${after}`
      : sql`AND m.removed_by IS NULL AND (m.pinned OR m.id IN (SELECT id FROM chat_messages WHERE session_id = ${s.id} AND removed_by IS NULL ORDER BY id DESC LIMIT 200))`}
    ORDER BY m.id LIMIT 400`
  const full = user.role !== 'student'
  return rows.map((m) => {
    const reply = m.reply as (ChatMessage['reply'] & { student?: boolean }) | null
    return {
      ...m, role: m.role === 'staff' ? 'admin' : (m.role as 'student' | 'teacher'), mine: m.user_id === user.id,
      user_id: full ? m.user_id : 0, name: m.role === 'student' && !full ? shortName(m.name) : m.name,
      reply: reply && { name: reply.student && !full ? shortName(reply.name) : reply.name, body: reply.body },
    }
  })
}

export async function feed(sessionId: number, user: User, after: number): Promise<ChatFeed> {
  const s = await visibleSession(sessionId, user)
  // rev الأول وبعده الرسايل: رسالة وصلت في النص بتيجي مرتين بدل ما تضيع
  const [{ last }] = await sql<{ last: number }[]>`SELECT coalesce(max(rev), 0) AS last FROM chat_messages WHERE session_id = ${s.id}`
  const [list, closed, [v]] = await Promise.all([
    after && last <= after ? [] : messages(s, user, after), closedReason(s, user),
    sql<{ n: number }[]>`SELECT count(*)::int AS n FROM attendance WHERE session_id = ${s.id} AND last_seen_at > now() - interval '75 seconds'`,
  ])
  return { messages: list, last: Math.max(last, after), closed, on: s.chat_on, viewers: s.status === 'live' ? v.n : 0, status: s.status }
}

/** كل تعديل على شات الحصة بالدور، عشان ترتيب rev يبقى هو ترتيب الحفظ ومفيش رسالة تفوت حد */
const locked = <T>(sessionId: number, fn: (t: Sql) => Promise<T>) => tx(async (t) => {
  await t`SELECT pg_advisory_xact_lock(7003, ${sessionId}::int)`
  return fn(t)
})

export async function send(sessionId: number, user: User, text: string, replyTo: number | null) {
  const s = await visibleSession(sessionId, user)
  const body = text.trim().replace(/\n{3,}/g, '\n\n')
  if (!body) throw invalid('Write a message.')
  if (body.length > 500) throw invalid('The message is too long.')
  const id = await locked(sessionId, async (t) => {
    const reason = await closedReason(s, user, t)
    if (reason) throw new AppError('locked', reason)
    if (user.role === 'student') {
      const [r] = await t<{ fast: number; minute: number; same: boolean }[]>`SELECT count(*) FILTER (WHERE sent_at > now() - interval '5 seconds')::int AS fast, count(*)::int AS minute, coalesce(bool_or(body = ${body} AND sent_at > now() - interval '20 seconds'), false) AS same
        FROM chat_messages WHERE user_id = ${user.id} AND sent_at > now() - interval '1 minute'`
      if (r.fast >= 3 || r.minute >= 15) throw new AppError('rate_limited', 'You are sending messages too fast. Wait a few seconds.')
      if (r.same) throw invalid('You just sent this message.')
    }
    const [m] = await t<{ id: number }[]>`INSERT INTO chat_messages (session_id, user_id, body, reply_to)
      VALUES (${sessionId}, ${user.id}, ${body}, (SELECT id FROM chat_messages WHERE id = ${replyTo} AND session_id = ${sessionId} AND removed_by IS NULL)) RETURNING id`
    return m.id
  })
  return (await messages(s, user, 0, id))[0]
}

export type ChatAct = 'like' | 'pin' | 'remove' | 'mute'
export async function act(sessionId: number, messageId: number, user: User, what: ChatAct) {
  const s = await visibleSession(sessionId, user)
  await locked(sessionId, async (t) => {
    const [m] = await t<{ user_id: number; role: string; pinned: boolean }[]>`SELECT m.user_id, u.role, m.pinned FROM chat_messages m JOIN users u ON u.id = m.user_id
      WHERE m.id = ${messageId} AND m.session_id = ${sessionId} AND m.removed_by IS NULL`
    if (!m) throw notFound()
    const mod = canModerate(s, user)
    const bump = t`rev = nextval('chat_rev')`
    if (what === 'like') {
      const gone = await t`DELETE FROM chat_likes WHERE message_id = ${messageId} AND user_id = ${user.id} RETURNING 1`
      if (!gone.length) await t`INSERT INTO chat_likes (message_id, user_id) VALUES (${messageId}, ${user.id})`
      await t`UPDATE chat_messages SET ${bump} WHERE id = ${messageId}`
    } else if (what === 'remove') {
      if (!mod && m.user_id !== user.id) throw notFound()
      await t`UPDATE chat_messages SET removed_by = ${user.id}, pinned = false, ${bump} WHERE id = ${messageId}`
      if (m.user_id !== user.id) await audit(t, user.id, 'chat.remove', 'chat_messages', messageId)
    } else {
      if (!mod) throw notFound()
      if (what === 'pin') {
        // رسالة واحدة مثبتة في المرة
        await t`UPDATE chat_messages SET pinned = false, ${bump} WHERE session_id = ${sessionId} AND pinned AND id <> ${messageId}`
        await t`UPDATE chat_messages SET pinned = ${!m.pinned}, ${bump} WHERE id = ${messageId}`
      } else {
        if (m.role !== 'student') throw invalid('You can only stop students from writing.')
        await t`INSERT INTO chat_mutes (cohort_id, user_id, muted_by) VALUES (${s.cohort_id}, ${m.user_id}, ${user.id}) ON CONFLICT DO NOTHING`
        await audit(t, user.id, 'chat.mute', 'users', m.user_id)
      }
    }
  })
  return (await messages(s, user, 0, messageId))[0]
}

export async function setChat(sessionId: number, user: User, on: boolean) {
  const s = await visibleSession(sessionId, user)
  if (!canModerate(s, user)) throw notFound()
  await sql`UPDATE class_sessions SET chat_on = ${on} WHERE id = ${sessionId}`
  await audit(sql, user.id, on ? 'chat.open' : 'chat.pause', 'class_sessions', sessionId)
}

export const mutedStudents = (cohortId: number) => sql<{ user_id: number; name: string; muted_by: string; at: Date }[]>`
  SELECT m.user_id, u.full_name AS name, b.full_name AS muted_by, m.at FROM chat_mutes m JOIN users u ON u.id = m.user_id JOIN users b ON b.id = m.muted_by WHERE m.cohort_id = ${cohortId} ORDER BY m.at DESC`
export const isMuted = async (cohortId: number, userId: number) => (await sql`SELECT 1 FROM chat_mutes WHERE cohort_id = ${cohortId} AND user_id = ${userId}`).length > 0
export const unmute = (cohortId: number, userId: number, by: number) => tx(async (t) => {
  await t`DELETE FROM chat_mutes WHERE cohort_id = ${cohortId} AND user_id = ${userId}`
  await audit(t, by, 'chat.unmute', 'users', userId)
})
