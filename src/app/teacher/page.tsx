import Link from 'next/link'
import { QuestionItem } from '@/components/qa'
import { Empty, Page } from '@/components/ui'
import { dateTime } from '@/lib/format'
import { cohortContext } from '@/lib/staff'
import { teacherQuestions } from '@/modules/qa'
import { upcoming } from '@/modules/sessions'

export const metadata = { title: 'Questions' }
export default async function Teacher() {
  const { user, cohort } = await cohortContext('teacher')
  const [open, done, next] = await Promise.all([teacherQuestions(user.id, true), teacherQuestions(user.id, false), upcoming(cohort.id, { teacherId: user.id, limit: 1 })])
  return (
    <Page title="Questions waiting for you" sub={`Closest to its deadline first. Reply within ${cohort.qa_hours} hours of the question.`}>
      {next[0] && <p className="card">Your next class: <Link className="link" href={`/teacher/sessions/${next[0].id}`}>{next[0].lesson}</Link>, {dateTime(next[0].scheduled_start)}</p>}
      {open.length === 0 ? <Empty>You have replied to every question.</Empty> : <ul className="grid gap-3">{open.map((q) => <li key={q.id} className="grid gap-1"><p className="text-sm text-soft">{q.subject}, {q.lesson}</p><ul><QuestionItem q={q} viewer={user} /></ul></li>)}</ul>}
      {done.length > 0 && <section className="grid gap-3"><h2>Answered</h2><ul className="card divide-y divide-line !py-0">{done.slice(0, 20).map((q) => <li key={q.id}><Link className="block py-3 text-ink no-underline" href={`/teacher/questions/${q.id}`}><span className="line-clamp-2" dir="auto">{q.body || 'Image'}</span><span className="text-sm text-soft">{q.student}, {q.lesson}, {dateTime(q.asked_at)}</span></Link></li>)}</ul></section>}
    </Page>
  )
}
