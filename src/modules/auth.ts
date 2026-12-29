import { createHash, randomBytes } from 'node:crypto'
import { hash, verify } from '@node-rs/argon2'
import { sql, tx, type Sql } from '@/lib/db'
import { AppError, invalid } from '@/lib/errors'
import { audit } from './audit'
import { sendEmail } from './notifications'

export type Role = 'student' | 'teacher' | 'staff'
export type User = { id: number; role: Role; is_owner: boolean; full_name: string; phone: string; email: string | null; device_id: number }

const digest = (token: string) => createHash('sha256').update(token).digest()
const newToken = () => randomBytes(32).toString('base64url')
export const hashPassword = (p: string) => hash(p)

/** 010xxxxxxxx أو 0020... أو +... ← الشكل الدولي */
export function normalizePhone(input: string): string {
  let p = input.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660)).replace(/[\s\-().]/g, '')
  if (p.startsWith('00')) p = '+' + p.slice(2)
  if (/^01[0125]\d{8}$/.test(p)) p = '+2' + p
  if (!/^\+[1-9]\d{7,14}$/.test(p) || (p.startsWith('+20') && !/^\+201[0125]\d{8}$/.test(p)))
    throw invalid('The mobile number is not valid. Write it like 01012345678, or start with + and the country code if you are outside Egypt.')
  return p
}

export function checkPassword(p: string) {
  if (p.length < 8) throw invalid('The password must be 8 characters or more.')
  if (p.length > 200) throw invalid('The password is too long.')
}

const WRONG = 'Wrong login details or password.'
let dummyHash: Promise<string> | undefined

/** إيميل أو رقم موبايل */
export async function login(input: { login: string; password: string; deviceToken?: string; deviceLabel: string }) {
  const typed = input.login.trim()
  const byEmail = typed.includes('@')
  const [user] = await sql<{ id: number; role: Role; phone: string; password_hash: string | null; disabled_at: Date | null }[]>`
    SELECT id, role, phone, password_hash, disabled_at FROM users WHERE ${byEmail ? sql`lower(email) = ${typed.toLowerCase()}` : sql`phone = ${normalizePhone(typed)}`}`
  // نفس العداد لو جرب بالإيميل وبعده بالرقم
  const phone = user?.phone ?? (byEmail ? typed.toLowerCase().slice(0, 200) : normalizePhone(typed))
  const [{ n }] = await sql<{ n: number }[]>`
    SELECT count(*)::int AS n FROM login_failures WHERE phone = ${phone} AND at > now() - interval '15 minutes'`
  if (n >= 5) throw new AppError('rate_limited', 'Too many wrong attempts. Wait 15 minutes and try again.')

  // نفس الوقت تقريبًا سواء الحساب موجود أو لأ
  const ok = await verify(user?.password_hash ?? (await (dummyHash ??= hash('x'))), input.password)
  if (!user?.password_hash || !ok || user.disabled_at) {
    await sql`INSERT INTO login_failures (phone) VALUES (${phone})`
    throw invalid(WRONG)
  }
  return openSession(user.id, user.role, input.deviceToken, input.deviceLabel, phone)
}

async function openSession(userId: number, role: Role, deviceToken: string | undefined, label: string, phone: string) {
  return tx(async (t) => {
    await t`DELETE FROM login_failures WHERE phone = ${phone}`
    let device: { id: number } | undefined
    if (deviceToken) {
      ;[device] = await t<{ id: number }[]>`UPDATE devices SET last_seen_at = now()
        WHERE token_hash = ${digest(deviceToken)} AND user_id = ${userId} AND revoked_at IS NULL RETURNING id`
    }
    let freshToken: string | undefined
    if (!device) {
      // حد الجهازين للطالب بس. المدرس والفريق أقدم جهاز عندهم بيخرج لوحده
      await t`SELECT 1 FROM users WHERE id = ${userId} FOR UPDATE`
      const active = await t<{ id: number }[]>`SELECT id FROM devices WHERE user_id = ${userId} AND revoked_at IS NULL ORDER BY last_seen_at`
      if (active.length >= 2) {
        if (role === 'student')
          throw new AppError('device_limit_reached', 'Your account is already in use on two devices. Log in from one of them, or ask the team to remove an old one.')
        await revoke(t, active[0].id, userId)
      }
      freshToken = newToken()
      ;[device] = await t<{ id: number }[]>`INSERT INTO devices (user_id, token_hash, label) VALUES (${userId}, ${digest(freshToken)}, ${label}) RETURNING id`
    }
    const session = newToken()
    await t`INSERT INTO auth_sessions (token_hash, user_id, device_id, expires_at)
      VALUES (${digest(session)}, ${userId}, ${device.id}, now() + interval '60 days')`
    return { session, deviceToken: freshToken, role }
  })
}

export async function userBySession(token: string): Promise<User | null> {
  const [u] = await sql<User[]>`
    SELECT u.id, u.role, u.is_owner, u.full_name, u.phone, u.email, s.device_id
    FROM auth_sessions s JOIN users u ON u.id = s.user_id JOIN devices d ON d.id = s.device_id
    WHERE s.token_hash = ${digest(token)} AND s.expires_at > now() AND u.disabled_at IS NULL AND d.revoked_at IS NULL`
  return u ?? null
}

export const logout = (token: string) => sql`DELETE FROM auth_sessions WHERE token_hash = ${digest(token)}`

async function revoke(t: Sql, deviceId: number, by: number) {
  await t`UPDATE devices SET revoked_at = now(), revoked_by = ${by} WHERE id = ${deviceId} AND revoked_at IS NULL`
  await t`DELETE FROM auth_sessions WHERE device_id = ${deviceId}`
}

export const revokeDevice = (deviceId: number, by: number) => tx(async (t) => {
  await revoke(t, deviceId, by)
  await audit(t, by, 'device.revoke', 'devices', deviceId)
})

export const listDevices = (userId: number) =>
  sql<{ id: number; label: string; created_at: Date; last_seen_at: Date }[]>`
    SELECT id, label, created_at, last_seen_at FROM devices WHERE user_id = ${userId} AND revoked_at IS NULL ORDER BY id`

/** لينك كلمة السر، صالح 24 ساعة ومرة واحدة. بيرجع المسار */
export async function createPasswordLink(userId: number, by: number, db: Sql = sql) {
  const token = newToken()
  await db`DELETE FROM password_links WHERE user_id = ${userId} AND used_at IS NULL`
  await db`INSERT INTO password_links (token_hash, user_id, created_by, expires_at)
    VALUES (${digest(token)}, ${userId}, ${by}, now() + interval '24 hours')`
  await audit(db, by, 'password.link', 'users', userId)
  return `/set-password/${token}`
}

export async function passwordLinkUser(token: string) {
  const [u] = await sql<{ full_name: string }[]>`
    SELECT u.full_name FROM password_links l JOIN users u ON u.id = l.user_id
    WHERE l.token_hash = ${digest(token)} AND l.used_at IS NULL AND l.expires_at > now()`
  return u ?? null
}

export async function setPassword(token: string, password: string) {
  checkPassword(password)
  const hashed = await hash(password)
  await tx(async (t) => {
    const [l] = await t<{ user_id: number }[]>`UPDATE password_links SET used_at = now()
      WHERE token_hash = ${digest(token)} AND used_at IS NULL AND expires_at > now() RETURNING user_id`
    if (!l) throw invalid('This link has expired or was already used. Ask the team for a new one.')
    const [u] = await t<{ phone: string }[]>`UPDATE users SET password_hash = ${hashed} WHERE id = ${l.user_id} RETURNING phone`
    await t`DELETE FROM auth_sessions WHERE user_id = ${l.user_id}`
    await t`DELETE FROM login_failures WHERE phone = ${u.phone}`
  })
}

/** نسيت كلمة السر: لينك على الإيميل المسجل. مابيرجعش هل الإيميل موجود ولا لأ */
export async function requestReset(email: string) {
  const [u] = await sql<{ id: number; recent: boolean }[]>`SELECT u.id, EXISTS (SELECT 1 FROM password_links l WHERE l.user_id = u.id AND l.created_by = u.id AND l.expires_at > now() + interval '23 hours 55 minutes') AS recent
    FROM users u WHERE lower(u.email) = ${email.trim().toLowerCase()} AND u.disabled_at IS NULL`
  if (!u || u.recent) return null
  const path = await createPasswordLink(u.id, u.id)
  const url = `${process.env.APP_URL ?? ''}${path}`
  if (process.env.RESEND_API_KEY) await sendEmail({ to: email.trim(), subject: 'Choose a new password', key: `reset-${u.id}-${Date.now()}`, text: `Someone asked for a new password for your Road to Italy account. If it was you, open this link within 24 hours:\n\n${url}\n\nIf it was not you, ignore this email and your password stays the same.` })
  // من غير خدمة إيميل على جهاز المطور: اللينك في الترمنال. في الإنتاج مابيتكتبش
  else if (process.env.NODE_ENV !== 'production') console.log(`[password reset] ${url}`)
  else console.error('Password reset requested, but RESEND_API_KEY is not set.')
  return path
}

async function confirmPassword(userId: number, password: string) {
  const [u] = await sql<{ phone: string; password_hash: string | null; n: number }[]>`SELECT phone, password_hash, (SELECT count(*)::int FROM login_failures f WHERE f.phone = u.phone AND at > now() - interval '15 minutes') AS n FROM users u WHERE id = ${userId}`
  if (u.n >= 5) throw new AppError('rate_limited', 'Too many wrong attempts. Wait 15 minutes and try again.')
  if (!u.password_hash || !(await verify(u.password_hash, password))) {
    await sql`INSERT INTO login_failures (phone) VALUES (${u.phone})`
    throw invalid('Your current password is wrong.')
  }
}
/** بيخرج كل الأجهزة التانية */
export async function changePassword(user: User, current: string, next: string) {
  await confirmPassword(user.id, current)
  checkPassword(next)
  const hashed = await hash(next)
  await tx(async (t) => {
    await t`UPDATE users SET password_hash = ${hashed} WHERE id = ${user.id}`
    await t`DELETE FROM auth_sessions WHERE user_id = ${user.id} AND device_id <> ${user.device_id}`
    await audit(t, user.id, 'password.change', 'users', user.id)
  })
}
/** الإيميل بيستخدم في الدخول وفي نسيت كلمة السر، فلازم كلمة السر الحالية */
export async function changeEmail(userId: number, email: string, password: string) {
  await confirmPassword(userId, password)
  const [taken] = await sql`SELECT 1 FROM users WHERE lower(email) = ${email.toLowerCase()} AND id <> ${userId}`
  if (taken) throw invalid('Another account already uses this email.')
  await sql`UPDATE users SET email = ${email.toLowerCase()} WHERE id = ${userId}`
  await audit(sql, userId, 'email.change', 'users', userId)
}
export const getProfile = async (userId: number) => (await sql<{ headline: string | null; bio: string | null }[]>`SELECT headline, bio FROM users WHERE id = ${userId}`)[0]
export const saveProfile = (userId: number, headline: string | null, bio: string | null) => sql`UPDATE users SET headline = ${headline}, bio = ${bio} WHERE id = ${userId}`

/** صفحة المدرس العامة */
export type TeacherPage = { id: number; name: string; headline: string | null; bio: string | null; classes: number; courses: { id: number; code: string; name: string; section: string | null }[] }
export const teacherPage = async (id: number, cohortId: number) => (await sql<TeacherPage[]>`
  SELECT u.id, u.full_name AS name, u.headline, u.bio, (SELECT count(*)::int FROM class_sessions cs WHERE cs.teacher_id = u.id AND cs.status = 'ended') AS classes,
    (SELECT json_agg(json_build_object('id', s.id, 'code', s.code, 'name', s.name, 'section', s.section) ORDER BY s.sort) FROM subjects s JOIN subject_teachers t ON t.subject_id = s.id WHERE t.teacher_id = u.id AND t.cohort_id = ${cohortId}) AS courses
  FROM users u WHERE u.id = ${id} AND u.role = 'teacher' AND u.disabled_at IS NULL AND EXISTS (SELECT 1 FROM subject_teachers t WHERE t.teacher_id = u.id AND t.cohort_id = ${cohortId})`)[0] as TeacherPage | undefined

/** اسم مفهوم للجهاز من الـ user agent */
export function deviceLabel(ua: string) {
  const os = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android'
    : /Windows/.test(ua) ? 'Windows' : /Mac OS/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : 'Device'
  const browser = /Edg\//.test(ua) ? 'Edge' : /SamsungBrowser/.test(ua) ? 'Samsung' : /Firefox|FxiOS/.test(ua) ? 'Firefox'
    : /Chrome|CriOS/.test(ua) ? 'Chrome' : /Safari/.test(ua) ? 'Safari' : 'Browser'
  return `${browser} on ${os}`
}

/** متصفح جوه واتساب أو فيسبوك: الدخول منه بيضيع جهاز من الاتنين */
export const isInAppBrowser = (ua: string) => /FBAN|FBAV|Instagram|WhatsApp|; wv\)/.test(ua)
