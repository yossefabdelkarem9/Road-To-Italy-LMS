import './env'
import { sql } from '../src/lib/db'
import { migrate } from '../scripts/migrate'

export default async function setup() {
  // بنمسح قاعدة الاختبار بس، والاسم لازم يقول كده
  const [{ name }] = await sql`SELECT current_database() AS name`
  if (!String(name).includes('test')) throw new Error(`refusing to wipe database "${name}"`)
  await sql`DROP SCHEMA public CASCADE`
  await sql`CREATE SCHEMA public`
  await migrate()
  await sql.end()
}
