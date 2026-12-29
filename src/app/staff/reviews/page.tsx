import Link from 'next/link'
import { reviewHiddenAction } from '@/app/actions/staff'
import { ActionForm } from '@/components/action-form'
import { Rating, Stars } from '@/components/stars'
import { Page, Section, Table, Tag } from '@/components/ui'
import { dateTime } from '@/lib/format'
import { requireRole } from '@/lib/session'
import { listSubjects } from '@/modules/curriculum'
import { allReviews, ratings } from '@/modules/reviews'

export const metadata = { title: 'Course reviews' }
export default async function Reviews() {
  await requireRole('staff')
  const [rows, rate, subjects] = await Promise.all([allReviews(), ratings(), listSubjects()])
  return <Page title="Course reviews" sub="Reviews appear on the public course page as soon as a student writes them. Hidden ones do not count in the average.">
    <Section title="Average by course"><ul className="grid gap-x-10 gap-y-3 sm:grid-cols-2">{subjects.map((s) => <li key={s.id} className="flex items-center justify-between gap-3"><span>{s.name}</span>{rate.has(s.id) ? <Rating r={rate.get(s.id)} /> : <span className="text-sm text-soft">No reviews yet</span>}</li>)}</ul></Section>
    <div className="card"><Table head={['Student', 'Course', 'Review', '']} empty="No reviews yet.">{rows.map((r) => <tr key={r.id}><td className="whitespace-nowrap"><Link className="link" href={`/staff/students/${r.student_id}`}>{r.student}</Link><br /><span className="text-soft">{dateTime(r.created_at)}</span></td><td>{r.subject}</td><td className="min-w-60"><Stars value={r.stars} /> {r.hidden && <Tag tone="red">Hidden</Tag>}{r.body && <p className="mt-1 max-w-prose" dir="auto">{r.body}</p>}</td><td><ActionForm action={reviewHiddenAction} submit={r.hidden ? 'Show' : 'Hide'} button="btn btn-line btn-sm" hidden={{ id: r.id, on: r.hidden ? 0 : 1 }} /></td></tr>)}</Table></div></Page>
}
