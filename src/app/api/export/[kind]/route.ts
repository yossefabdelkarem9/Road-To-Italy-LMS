import { apiError } from '@/lib/api'
import { AppError, notFound } from '@/lib/errors'
import { cairoInput, percent } from '@/lib/format'
import { getUser } from '@/lib/session'
import { TYPES } from '@/lib/storage'
import { ACCESS_AR } from '@/components/access-tag'
import { toExcel } from '@/modules/bank'
import { currentCohort } from '@/modules/enrollment'
import { getExam } from '@/modules/exams/catalog'
import { attendanceReport, belowPass, latePayments, lateStudents } from '@/modules/reports'
import { listStudents } from '@/modules/students'
import { examResults, LEVELS, tracking } from '@/modules/tracking'

type Cell = string | number
const at = (d: Date | null) => cairoInput(d).replace('T', ' ')
/** تحميل أي جدول Excel. المدرس مسموحله بمتابعة طلبته بس */
export async function GET(req: Request, ctx: { params: Promise<{ kind: string }> }) {
  try {
    const user = await getUser()
    if (!user) throw new AppError('unauthenticated', 'Log in again to continue.')
    const { kind } = await ctx.params
    if (user.role === 'student' || (user.role === 'teacher' && kind !== 'tracking')) throw notFound()
    const c = await currentCohort()
    const make: Record<string, () => Promise<Cell[][]>> = {
      tracking: async () => [['Student', 'Status', 'Reasons', 'Last active', 'Study days in 14', 'Live classes attended', 'Recordings watched', 'Classes', 'Quizzes done', 'Quizzes', 'Overdue quizzes', 'Average %'],
        ...(await tracking(c.id, user.role === 'teacher' ? { teacherId: user.id } : {})).map((r) => [r.full_name, LEVELS[r.level], r.reasons.join(', '), at(r.last_at), r.days, r.attended, r.watched, r.classes, r.quizzes_done, r.quizzes, r.late, r.avg ?? ''])],
      students: async () => [['Student', 'Mobile', 'Status', 'Signed up', 'Devices'], ...(await listStudents(c.id, {})).map((r) => [r.full_name, r.phone, ACCESS_AR[r.access], at(r.created_at), r.devices])],
      chapters: async () => [['Student', 'Course', 'Chapter', 'First attempt %', 'Second attempt %'], ...(await belowPass(c.id)).map((r) => [r.full_name, r.subject, r.chapter, r.pct, r.retry_pct ?? ''])],
      quizzes: async () => [['Student', 'Course', 'Lesson', 'Missing', 'Class ended'], ...(await lateStudents(c.id)).map((r) => [r.full_name, r.subject, r.lesson, r.missing, at(r.since)])],
      attendance: async () => [['Student', 'Attended live', 'Watched instead', 'Classes', 'Live rate %'], ...(await attendanceReport(c.id)).map((r) => [r.full_name, r.attended, r.watched, r.total, r.total ? percent(r.attended, r.total) : ''])],
      payments: async () => [['Student', 'Mobile', 'Due', 'Remaining (EGP)', 'Paused'], ...(await latePayments(c.id)).map((r) => [r.full_name, r.phone, r.due_on, r.remaining / 100, r.blocked ? 'Yes' : 'No'])],
      exam: async () => {
        const e = await getExam(Number(new URL(req.url).searchParams.get('id')) || 0)
        if (!e) throw notFound()
        const r = await examResults(e.id, e.cohort_id)
        return [['Student', 'Attempt', 'Score', 'Out of', '%', 'Started', 'Finished'], ...r.rows.filter((a) => a.score !== null).map((a) => [a.student, a.number, a.score! / 10, a.max! / 10, percent(a.score!, a.max!), at(a.started_at), at(a.finished_at)]), ...r.missing.map((m) => [m.full_name, 'Not taken', '', '', '', '', ''])]
      },
    }
    if (!Object.hasOwn(make, kind)) throw notFound()
    return new Response(new Uint8Array(await toExcel(await make[kind]())), { headers: { 'Content-Type': TYPES.xlsx, 'Content-Disposition': `attachment; filename="${kind}.xlsx"`, 'Cache-Control': 'no-store' } })
  } catch (e) { return apiError(e) }
}
