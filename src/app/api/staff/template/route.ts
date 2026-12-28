import { requireRole } from '@/lib/session'
import { TYPES } from '@/lib/storage'
import { template } from '@/modules/bank'

export async function GET() {
  await requireRole('staff')
  return new Response(new Uint8Array(await template()), { headers: { 'Content-Type': TYPES.xlsx, 'Content-Disposition': 'attachment; filename="questions-template.xlsx"' } })
}
