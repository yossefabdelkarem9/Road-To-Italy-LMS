import { sql } from '../src/lib/db'
import { createPasswordLink, normalizePhone } from '../src/modules/auth'

// npm run db:owner -- "الاسم" 01012345678
const [name, phoneArg] = process.argv.slice(2)
if (!name || !phoneArg) {
  console.error('Usage: npm run db:owner -- "الاسم" 01012345678')
  process.exit(1)
}
const phone = normalizePhone(phoneArg)
const [old] = await sql<{ id: number; is_owner: boolean }[]>`SELECT id, is_owner FROM users WHERE phone = ${phone}`
if (old && !old.is_owner) throw new Error('This number already belongs to an account that is not the owner.')
const id = old?.id ?? (await sql<{ id: number }[]>`INSERT INTO users (role, is_owner, full_name, phone) VALUES ('staff', true, ${name}, ${phone}) RETURNING id`)[0].id
console.log('Open this link within 24 hours and choose a password:')
console.log((process.env.APP_URL ?? 'http://localhost:3000') + (await createPasswordLink(id, id)))
await sql.end()
