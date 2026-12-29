import { Check } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { cache } from 'react'
import { chaptersText, lessonsText, Outline, Teachers } from '@/components/course-parts'
import { Cover } from '@/components/cover'
import { Icon, type IconName } from '@/components/icon'
import { Rating, Stars } from '@/components/stars'
import { courseInfo, FULL_TOTAL } from '@/lib/courses'
import { date, egp } from '@/lib/format'
import { getUser } from '@/lib/session'
import { courses, lessonCount } from '@/modules/courses'
import { currentCohort } from '@/modules/enrollment'
import { courseReviews, ratings } from '@/modules/reviews'

const load = cache(async (code: string) => {
  const cohort = await currentCohort().catch(() => null)
  const [course] = cohort ? await courses(cohort.id, decodeURIComponent(code)) : []
  return course ? { cohort: cohort!, course } : null
})
export async function generateMetadata({ params }: PageProps<'/courses/[code]'>): Promise<Metadata> { return { title: (await load((await params).code))?.course.name } }

export default async function CoursePage({ params }: PageProps<'/courses/[code]'>) {
  const data = await load((await params).code)
  if (!data) notFound()
  const { cohort, course: c } = data
  const user = await getUser()
  const [rate, reviews] = await Promise.all([ratings().then((r) => r.get(c.id)), courseReviews(c.id)])
  const info = courseInfo(c)
  const facts: [IconName, string][] = [
    ['book', `${chaptersText(c.chapters.length)}, ${lessonsText(lessonCount(c))}`], ['video', 'Live classes and their recordings'], ['exam', 'Exams after every lesson and chapter'], ['file', 'A study file for every lesson'],
    ...(info.imat ? [['target', `${info.imat} of the ${FULL_TOTAL} questions on the IMAT`] as [IconName, string]] : []), ['calendar', `Starts ${date(cohort.starts_on)}`],
  ]
  return <>
    <section className="text-white" style={{ background: info.color }}>
      <div className="wrap grid gap-5 py-10 lg:py-14"><Link href="/#courses" className="w-fit text-white/85">All courses</Link><div className="grid gap-4 lg:max-w-[calc(100%-26rem)]"><h1 className="!text-4xl lg:!text-5xl">{c.name}</h1><p className="max-w-2xl text-lg text-white/90">{info.summary}</p><Rating r={rate} />{c.teachers.length > 0 && <p>With {c.teachers.map((t) => t.name).join(' and ')}</p>}</div></div>
    </section>
    <div className="wrap grid items-start gap-10 py-10 lg:grid-cols-[minmax(0,1fr)_23rem] lg:gap-12">
      <aside className="overflow-hidden rounded-lg border border-line bg-surface lg:sticky lg:top-20 lg:order-last lg:-mt-52">
        <Cover section={c.section} className="hidden aspect-video lg:block" />
        <div className="grid gap-5 p-5 sm:p-6">
          <div><p className="font-display text-xl font-semibold">Included in the IMAT subscription</p>{cohort.price_piastres && <p className="text-soft">{egp(cohort.price_piastres)} for all courses, in two payments</p>}</div>
          {user?.role === 'student' ? <Link className="btn btn-lg" href={`/subjects/${c.code}`}>Go to the course</Link> : !user && <Link className="btn btn-lg" href="/register">Create an account</Link>}
          <ul className="grid gap-3">{facts.map(([i, t]) => <li key={t} className="num flex items-center gap-3"><Icon name={i} className="size-5 text-soft" />{t}</li>)}</ul>
        </div>
      </aside>
      <div className="grid min-w-0 gap-12">
        {info.outcomes.length > 0 && <section className="grid gap-5"><h2 className="!text-2xl">What you will learn</h2><ul className="grid gap-x-8 gap-y-3 sm:grid-cols-2">{info.outcomes.map((o) => <li key={o} className="flex gap-3"><Check aria-hidden className="mt-1 size-5 shrink-0 text-azure" />{o}</li>)}</ul></section>}
        <section className="grid gap-5"><h2 className="!text-2xl">Course content</h2>{c.chapters.length ? <Outline chapters={c.chapters} /> : <p className="text-soft">Lessons are being prepared.</p>}</section>
        {c.teachers.length > 0 && <section className="grid gap-5"><h2 className="!text-2xl">Teachers</h2><Teachers list={c.teachers} /><p className="text-soft">{c.teachers.length > 1 ? 'You choose your main teacher when you sign up, and every teacher’s classes are open to you.' : 'Teaches, answers your questions and follows your scores.'}</p></section>}
        {reviews.length > 0 && <section className="grid gap-5"><div className="flex flex-wrap items-baseline gap-4"><h2 className="!text-2xl">Student reviews</h2><Rating r={rate} /></div><ul className="divide-y divide-line border-y border-line">{reviews.map((r) => <li key={r.id} className="grid gap-1.5 py-5"><p className="flex flex-wrap items-center gap-3"><b className="font-medium">{r.name}</b><Stars value={r.stars} /></p>{r.body && <p className="max-w-prose text-soft" dir="auto">{r.body}</p>}</li>)}</ul></section>}
      </div>
    </div>
  </>
}
