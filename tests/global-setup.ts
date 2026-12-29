import postgres from 'postgres'
import { TEST_DB } from './env'
import { sql } from '../src/lib/db'
import { migrate } from '../scripts/migrate'

export default async function setup() {
  // أول مرة على جهاز جديد: القاعدة لسه مش موجودة
  const url = new URL(TEST_DB)
  const name = url.pathname.slice(1)
  url.pathname = '/postgres'
  const admin = postgres(url.href, { max: 1 })
  if (!(await admin`SELECT 1 FROM pg_database WHERE datname = ${name}`).length) await admin`CREATE DATABASE ${admin(name)}`
  await admin.end()
  // بنمسح قاعدة الاختبار بس، والاسم لازم يقول كده
  const [{ name: current }] = await sql`SELECT current_database() AS name`
  if (!String(current).includes('test')) throw new Error(`refusing to wipe database "${current}"`)
  await sql`DROP SCHEMA public CASCADE`
  await sql`CREATE SCHEMA public`
  await migrate()
  await sql.end()
}
