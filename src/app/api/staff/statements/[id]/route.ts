import { api } from '@/lib/api'
import { notFound } from '@/lib/errors'
import { TYPES } from '@/lib/storage'
import { toExcel } from '@/modules/bank'
import { getStatement } from '@/modules/reports'

export const GET = api(async (user, id) => {
  const s = user.role === 'staff' ? await getStatement(id) : null
  if (!s) throw notFound()
  const rows = s.snapshot.map((r) => [r.rank || '-', r.student, r.subject, r.paid_at, r.amount / 100, r.installment, r.counts ? 'أيوه' : 'لأ'])
  const file = await toExcel([['ترتيب الدفع', 'الطالب', 'المادة', 'تاريخ الدفع', 'المبلغ (ج.م)', 'الدفعة', 'داخل في النسبة'], ...rows])
  return new Response(new Uint8Array(file), { headers: { 'Content-Type': TYPES.xlsx, 'Content-Disposition': `attachment; filename="statement-${s.period_start}.xlsx"` } })
})
