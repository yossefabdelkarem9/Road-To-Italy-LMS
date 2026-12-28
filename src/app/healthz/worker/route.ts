import { workerHealthy } from '@/modules/exams/attempts'

export const dynamic = 'force-dynamic'
export async function GET() {
  const ok = await workerHealthy().catch(() => false)
  return Response.json({ ok }, { status: ok ? 200 : 503 })
}
