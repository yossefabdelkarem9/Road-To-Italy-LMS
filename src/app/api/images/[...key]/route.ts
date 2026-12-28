import { apiError } from '@/lib/api'
import { notFound } from '@/lib/errors'
import { getUser } from '@/lib/session'
import { load, TYPES } from '@/lib/storage'

/** صور الأسئلة. الاسم عشوائي ومش بيظهر غير لما السؤال نفسه يظهر */
export async function GET(_req: Request, ctx: { params: Promise<{ key: string[] }> }) {
  try {
    const key = (await ctx.params).key.join('/')
    if (!(await getUser()) || !key.startsWith('images/')) throw notFound()
    const data = await load(key)
    if (!data) throw notFound()
    return new Response(new Uint8Array(data), { headers: { 'Content-Type': TYPES[key.split('.').pop()!], 'Cache-Control': 'private, max-age=31536000, immutable' } })
  } catch (e) {
    return apiError(e)
  }
}
