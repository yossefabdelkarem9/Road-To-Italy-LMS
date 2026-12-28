import { sql } from '@/lib/db'

export const dynamic = 'force-dynamic'
export async function GET() {
  const ok = await sql`SELECT 1`.then(() => true, () => false)
  return Response.json({ ok }, { status: ok ? 200 : 503 })
}
