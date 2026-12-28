import Link from 'next/link'
import { ResponseStats } from '@/components/response-stats'
import { Page, Table, Tag } from '@/components/ui'
import { dateTime } from '@/lib/format'
import { cohortContext } from '@/lib/staff'
import { responseStats, teacherQuestions } from '@/modules/qa'

export const metadata = { title: 'أوقات ردودي' }
export default async function Times() {
  const { user, cohort } = await cohortContext('teacher')
  const [stats, done] = await Promise.all([responseStats(cohort.id, user.id), teacherQuestions(user.id, false)])
  return <Page title="أوقات ردودي" sub="الوقت بيتسجل من السيرفر، من لحظة السؤال لأول رد منك، ومش بيتعدل.">
    <div className="card"><ResponseStats rows={stats} /></div>
    <div className="card"><Table head={['السؤال', 'اتسأل', 'رديت', '']} empty="لسه مارديتش على أسئلة.">{done.map((q) => <tr key={q.id}><td className="max-w-72"><Link className="link line-clamp-1" href={`/teacher/questions/${q.id}`} dir="auto">{q.body || 'صورة'}</Link></td><td className="whitespace-nowrap">{dateTime(q.asked_at)}</td><td className="whitespace-nowrap">{dateTime(q.first_reply_at)}</td><td><Tag tone={q.is_late ? 'red' : 'green'}>{q.is_late ? 'متأخر' : 'في الميعاد'}</Tag></td></tr>)}</Table></div></Page>
}
