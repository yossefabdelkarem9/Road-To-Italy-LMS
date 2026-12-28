import { rmSync } from 'node:fs'
import postgres from 'postgres'
import { STATES } from './env'

// بيعمل قاعدة الاختبار من الأول، وبيرفض أي اسم مفيهوش e2e
const url = new URL(process.env.DATABASE_URL!)
const name = url.pathname.slice(1)
if (!/^\w*e2e\w*$/.test(name)) throw new Error(`refusing to recreate database "${name}"`)
url.pathname = '/postgres'
const admin = postgres(url.toString(), { max: 1, onnotice: () => {} })
await admin.unsafe(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`)
await admin.unsafe(`CREATE DATABASE ${name}`)
await admin.end()
rmSync(STATES, { force: true })
const { migrate } = await import('../scripts/migrate')
await migrate()
await import('../scripts/seed')
