import { sql } from '@/lib/db'
import { cairoDay } from '@/lib/format'
import { currentCohort, paymentReminders } from '@/modules/enrollment'
import { ensureDailyReview } from '@/modules/exams/catalog'
import { beat, finishExpired } from '@/modules/exams/attempts'
import { sendPendingEmails } from '@/modules/notifications'
import { alertOverdue } from '@/modules/qa'
import { prepareParentReports } from '@/modules/reports'
import { closeForgotten, refreshRecordings, remindYoutubeCleanup } from '@/modules/sessions'

const APP_URL = process.env.APP_URL ?? 'http://localhost:3000'

async function heartbeat() {
  // بننادي الموقع من عنوانه العام. لو مردش، مفيش نبضة، والوقت الضايع بيتحسب لما يرجع
  const res = await fetch(`${APP_URL}/healthz`, { signal: AbortSignal.timeout(10_000) }).catch(() => null)
  if (!res?.ok) return void console.warn('healthz failed, no heartbeat')
  const { extended } = await beat()
  if (extended) console.warn(`outage recorded, extended ${extended} attempts`)
}

/** الجمعة من 10 الصبح. لو الـ worker كان واقف، بيلحقها في أي وقت من نفس اليوم */
async function weeklyParents() {
  const now = new Date()
  const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Cairo', hour: '2-digit', hourCycle: 'h23' }).format(now))
  if (new Date(cairoDay(now) + 'T00:00:00Z').getUTCDay() === 5 && hour >= 10) await prepareParentReports(await currentCohort())
}

async function cleanup() {
  await sql`DELETE FROM auth_sessions WHERE expires_at < now()`
  await sql`DELETE FROM login_failures WHERE at < now() - interval '1 day'`
  await sql`DELETE FROM playback_grants WHERE granted_at < now() - interval '90 days'`
}

/** كل مهمة آمنة للتكرار: قيد UNIQUE أو dedupe_key بيمنع التكرار */
const JOBS: [name: string, everySeconds: number, run: () => Promise<unknown>][] = [
  ['heartbeat', 30, heartbeat],
  ['finish-attempts', 30, finishExpired],
  ['emails', 30, sendPendingEmails],
  ['daily-review', 60, ensureDailyReview],
  ['qa-overdue', 300, alertOverdue],
  ['close-sessions', 300, closeForgotten],
  ['recording-status', 300, refreshRecordings],
  ['youtube-cleanup', 3600, remindYoutubeCleanup],
  ['payment-reminders', 3600, paymentReminders],
  ['parent-reports', 1800, weeklyParents],
  ['cleanup', 86400, cleanup],
]

let stopping = false
const next = new Map(JOBS.map(([name]) => [name, 0]))
process.on('SIGTERM', () => { stopping = true })
process.on('SIGINT', () => { stopping = true })

// نسخة واحدة بس تشتغل. القفل مربوط باتصال محجوز، فبيتفك لو العملية ماتت
const lock = await sql.reserve()
while (!stopping && !(await lock`SELECT pg_try_advisory_lock(7000) AS ok`)[0].ok) await new Promise((r) => setTimeout(r, 5000))
console.log('worker started')
while (!stopping) {
  for (const [name, every, run] of JOBS) {
    if (stopping || Date.now() < next.get(name)!) continue
    next.set(name, Date.now() + every * 1000)
    await run().catch((e) => console.error(`job ${name} failed:`, e))
  }
  await new Promise((r) => setTimeout(r, 1000))
}
lock.release()
await sql.end({ timeout: 5 })
