import { Check } from 'lucide-react'
import Link from 'next/link'
import { Rating, Stars } from '@/components/stars'
import { Empty, Meter, Page, Section, Tag } from '@/components/ui'
import { count, dateTime } from '@/lib/format'
import { cohortContext } from '@/lib/staff'
import { courseCoverage } from '@/modules/analytics'
import { courseReviews, ratings } from '@/modules/reviews'

export const metadata = { title: 'My courses' }
export default async function Courses() {
  const { user, cohort } = await cohortContext('teacher')
  const [rows, rate] = await Promise.all([courseCoverage(cohort.id, user.id), ratings()])
  const courses = await Promise.all([...Map.groupBy(rows, (r) => r.subject_id).values()].map(async (list) => ({ list, reviews: await courseReviews(list[0].subject_id, 3) })))
  return <Page title="My courses" sub="What you have taught, what is next, and what is ready for each lesson.">
    {courses.length === 0 && <Empty>The team has not assigned you to a course yet.</Empty>}
    {courses.map(({ list, reviews }) => { const done = list.filter((l) => l.session?.status === 'ended').length; return <Section key={list[0].subject_id} title={list[0].subject} note={`${done} of ${count(list.length, 'lesson', 'lessons')} taught by you`}>
      <Meter value={(100 * done) / list.length} label={`${list[0].subject} taught`} />
      <div className="grid gap-6">{[...Map.groupBy(list, (l) => l.chapter_id).values()].map((ch, i) => <div key={ch[0].chapter_id}><h3 className="border-b border-line pb-2"><span className="num font-normal text-soft">Chapter {i + 1}</span> {ch[0].chapter}</h3><ul className="divide-y divide-line">{ch.map((l) => <li key={l.id} className="grid gap-x-4 gap-y-1 py-3 sm:grid-cols-[1fr_auto] sm:items-center"><span className="flex items-start gap-3"><span className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border-2 ${l.session?.status === 'ended' ? 'border-ok bg-ok text-white' : 'border-line'}`}>{l.session?.status === 'ended' && <Check aria-label="Taught" className="size-3" strokeWidth={4} />}</span><span>{l.session ? <Link className="font-medium text-ink hover:text-azure" href={`/teacher/sessions/${l.session.id}`}>{l.title}</Link> : <span className="font-medium">{l.title}</span>}<br /><span className="num text-sm text-soft">{l.questions} questions, {l.files ? count(l.files, 'study file', 'study files') : 'no study file yet'}</span></span></span>
        <span className="flex items-center gap-2 text-sm text-soft max-sm:ps-8">{!l.session ? 'No class scheduled' : l.session.status === 'live' ? <Tag tone="red">Live now</Tag> : <>{dateTime(new Date(l.session.start))}{l.session.status === 'ended' && (l.session.recording ? <Tag tone="green">Recording ready</Tag> : <Tag tone="amber">No recording yet</Tag>)}</>}</span></li>)}</ul>
        {ch[0].checkpoint && <p className="border-s-4 border-s-ochre bg-sand/45 px-4 py-2 text-sm">Cumulative exam on every chapter up to here</p>}</div>)}</div>
      {rate.has(list[0].subject_id) && <div className="grid gap-3 border-t border-line pt-4"><p className="flex flex-wrap items-center gap-3"><b className="font-medium">Student reviews</b><Rating r={rate.get(list[0].subject_id)} /></p><ul className="grid gap-3">{reviews.filter((r) => r.body).map((r) => <li key={r.id}><Stars value={r.stars} /> <span className="text-sm text-soft">{r.name}</span><p dir="auto">{r.body}</p></li>)}</ul></div>}
    </Section> })}</Page>
}
