import Link from 'next/link'
import { Empty, Page, Section, Tag } from '@/components/ui'
import { date, dateTime, egp } from '@/lib/format'
import { cohortContext } from '@/lib/staff'
import { lessonCoverage, TARGET } from '@/modules/bank'
import { overdueQuestions } from '@/modules/qa'
import { latePayments } from '@/modules/reports'
import { allSessions } from '@/modules/sessions'
import { listStudents } from '@/modules/students'

export const metadata = { title: 'محتاج تصرف' }
export default async function Staff() {
  const { cohort } = await cohortContext('staff')
  const [pending, qa, pay, sessions, cover] = await Promise.all([listStudents(cohort.id, { access: 'pending' }), overdueQuestions(), latePayments(cohort.id), allSessions(cohort.id), lessonCoverage()])
  const now = Date.now()
  const live = sessions.filter((s) => s.status === 'live')
  const soon = sessions.filter((s) => s.status === 'scheduled' && s.scheduled_start.getTime() < now + 36 * 3600_000).reverse()
  const noRecording = sessions.filter((s) => s.status === 'ended' && ['none', 'failed'].includes(s.recording_status))
  const youtube = sessions.filter((s) => s.status === 'ended' && s.recording_status === 'ready' && s.youtube_id && !s.youtube_removed_at)
  const short = cover.filter((l) => l.next && l.next.getTime() < now + 28 * 86400_000 && (l.easy < TARGET.easy || l.hard < TARGET.hard))
  const groups: { title: string; items: { key: string; href: string; main: string; side: React.ReactNode }[] }[] = [
    { title: 'لايف دلوقتي', items: live.map((s) => ({ key: `l${s.id}`, href: `/staff/sessions/${s.id}`, main: s.lesson, side: <Tag tone="red">افتكر تدوس «انتهت»</Tag> })) },
    { title: 'مستنيين التفعيل', items: pending.map((s) => ({ key: `p${s.id}`, href: `/staff/students/${s.id}`, main: s.full_name, side: dateTime(s.created_at) })) },
    { title: 'أسئلة عدت ميعاد الرد', items: qa.map((q) => ({ key: `q${q.id}`, href: `/staff/sessions/${q.session_id}#q${q.id}`, main: q.teacher, side: dateTime(q.asked_at) })) },
    { title: 'حصص قريبة', items: soon.map((s) => ({ key: `s${s.id}`, href: `/staff/sessions/${s.id}`, main: `${s.lesson}، ${s.teacher}`, side: <>{dateTime(s.scheduled_start)} {!s.youtube_id && <Tag tone="red">من غير لينك</Tag>}</> })) },
    { title: 'حصص ناقصها التسجيل', items: noRecording.map((s) => ({ key: `r${s.id}`, href: `/staff/sessions/${s.id}`, main: `${s.lesson}، ${s.teacher}`, side: dateTime(s.ended_at) })) },
    { title: 'نسخ يوتيوب لازم تتمسح', items: youtube.map((s) => ({ key: `y${s.id}`, href: `/staff/sessions/${s.id}`, main: `${s.lesson}، ${s.teacher}`, side: dateTime(s.ended_at) })) },
    { title: 'دفعات متأخرة', items: pay.map((p) => ({ key: `d${p.student_id}${p.due_on}`, href: `/staff/students/${p.student_id}`, main: p.full_name, side: <>{egp(p.remaining)} من {date(p.due_on)} {p.blocked && <Tag tone="red">واقف</Tag>}</> })) },
    { title: 'دروس جاية أسئلتها ناقصة', items: short.map((l) => ({ key: `c${l.id}`, href: `/staff/questions?lesson=${l.id}`, main: `${l.subject}: ${l.title}`, side: <span className="num">سهل {l.easy}/{TARGET.easy}، صعب {l.hard}/{TARGET.hard}</span> })) },
  ].filter((g) => g.items.length)
  const stats: [string, number, string][] = [['مستنيين التفعيل', pending.length, '/staff/students?access=pending'], ['أسئلة متأخرة', qa.length, '/staff/reports'], ['حصص في يوم ونص', soon.length, '/staff/sessions'], ['دفعات متأخرة', pay.length, '/staff/students']]
  return <Page title="محتاج تصرف" sub={cohort.name}>
    <ul className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-4">{stats.map(([t, n, href]) => <li key={t}><Link href={href} className="block bg-white p-4 text-ink no-underline hover:bg-sky sm:p-5"><span className="num font-display text-3xl font-semibold">{n}</span><br /><span className="text-sm text-soft">{t}</span></Link></li>)}</ul>
    {groups.length === 0 ? <Empty>كله تمام. مفيش حاجة مستنياكم.</Empty> : <div className="grid items-start gap-4 lg:grid-cols-2 [&>*]:min-w-0">{groups.map((g) => <Section key={g.title} title={`${g.title} (${g.items.length})`}><ul className="-my-2 divide-y divide-line">{g.items.slice(0, 8).map((i) => <li key={i.key}><Link href={i.href} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2.5 text-ink no-underline"><span className="font-medium">{i.main}</span><span className="text-sm text-soft">{i.side}</span></Link></li>)}</ul></Section>)}</div>}
  </Page>
}
