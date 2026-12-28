import { sql } from '../src/lib/db'
import { createPasswordLink, normalizePhone } from '../src/modules/auth'

// npm run db:owner -- "الاسم" 01012345678
const [name, phoneArg] = process.argv.slice(2)
if (!name || !phoneArg) {
  console.error('الاستخدام: npm run db:owner -- "الاسم" 01012345678')
  process.exit(1)
}
const phone = normalizePhone(phoneArg)
const [old] = await sql<{ id: number; is_owner: boolean }[]>`SELECT id, is_owner FROM users WHERE phone = ${phone}`
if (old && !old.is_owner) throw new Error('الرقم ده متسجل لحساب تاني مش صاحب المنصة.')
const id = old?.id ?? (await sql<{ id: number }[]>`INSERT INTO users (role, is_owner, full_name, phone) VALUES ('staff', true, ${name}, ${phone}) RETURNING id`)[0].id
console.log('افتح اللينك ده خلال 24 ساعة واختار كلمة السر:')
console.log((process.env.APP_URL ?? 'http://localhost:3000') + (await createPasswordLink(id, id)))
await sql.end()
