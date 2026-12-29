import { apiError } from '@/lib/api'
import { AppError } from '@/lib/errors'
import { getUser } from '@/lib/session'
import { events, ics } from '@/modules/calendar'
import { currentCohort, openEnrollment } from '@/modules/enrollment'

/** ملف للتقويم: من النهارده لآخر الكورس. class=12 لحصة واحدة */
export async function GET(req: Request) {
  try {
    const user = await getUser()
    if (!user) throw new AppError('unauthenticated', 'Log in again to continue.')
    const cohort = user.role === 'student' ? (await openEnrollment(user.id)).cohort_id : (await currentCohort()).id
    const only = new URL(req.url).searchParams.get('class')
    const list = await events(user, cohort, new Date(Date.now() - 86400_000), new Date(Date.now() + 400 * 86400_000))
    const body = ics(only ? list.filter((e) => e.key === `class-${only}`) : list, process.env.APP_URL ?? new URL(req.url).origin)
    return new Response(body, { headers: { 'Content-Type': 'text/calendar; charset=utf-8', 'Content-Disposition': 'attachment; filename="road-to-italy.ics"', 'Cache-Control': 'private, no-store' } })
  } catch (e) { return apiError(e) }
}
