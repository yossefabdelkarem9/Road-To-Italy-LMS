import { createHash, randomBytes } from 'node:crypto'
import { hash, verify } from '@node-rs/argon2'
import { sql, tx, type Sql } from '@/lib/db'
import { AppError, invalid } from '@/lib/errors'
import { audit } from './audit'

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
    throw invalid('رقم الموبايل مش مظبوط. اكتبه زي 01012345678، ولو بره مصر ابدأ بـ+ وكود الدولة.')
  return p
}

export function checkPassword(p: string) {
  if (p.length < 8) throw invalid('كلمة السر لازم تكون 8 حروف أو أكتر.')
  if (p.length > 200) throw invalid('كلمة السر طويلة جدًا.')
}

const WRONG = 'رقم الموبايل أو كلمة السر غلط.'
let dummyHash: Promise<string> | undefined

export async function login(input: { phone: string; password: string; deviceToken?: string; deviceLabel: string }) {
  const phone = normalizePhone(input.phone)
  const [{ n }] = await sql<{ n: number }[]>`
    SELECT count(*)::int AS n FROM login_failures WHERE phone = ${phone} AND at > now() - interval '15 minutes'`
  if (n >= 5) throw new AppError('rate_limited', 'محاولات كتير غلط. استنى 15 دقيقة وجرب تاني.')

  const [user] = await sql<{ id: number; role: Role; password_hash: string | null; disabled_at: Date | null }[]>`
    SELECT id, role, password_hash, disabled_at FROM users WHERE phone = ${phone}`
  // نفس الوقت تقريبًا سواء الرقم موجود أو لأ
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
          throw new AppError('device_limit_reached', 'حسابك شغال على جهازين بالفعل. ادخل من واحد منهم، أو كلم الفريق يمسح جهاز قديم.')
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
    if (!l) throw invalid('اللينك ده خلص أو اتستخدم قبل كده. اطلب لينك جديد من الفريق.')
    const [u] = await t<{ phone: string }[]>`UPDATE users SET password_hash = ${hashed} WHERE id = ${l.user_id} RETURNING phone`
    await t`DELETE FROM auth_sessions WHERE user_id = ${l.user_id}`
    await t`DELETE FROM login_failures WHERE phone = ${u.phone}`
  })
}

/** اسم مفهوم للجهاز من الـ user agent */
export function deviceLabel(ua: string) {
  const os = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'أندرويد'
    : /Windows/.test(ua) ? 'Windows' : /Mac OS/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : 'جهاز'
  const browser = /Edg\//.test(ua) ? 'Edge' : /SamsungBrowser/.test(ua) ? 'Samsung' : /Firefox|FxiOS/.test(ua) ? 'Firefox'
    : /Chrome|CriOS/.test(ua) ? 'Chrome' : /Safari/.test(ua) ? 'Safari' : 'متصفح'
  return `${browser} على ${os}`
}

/** متصفح جوه واتساب أو فيسبوك: الدخول منه بيضيع جهاز من الاتنين */
export const isInAppBrowser = (ua: string) => /FBAN|FBAV|Instagram|WhatsApp|; wv\)/.test(ua)
