import { ChevronDown } from 'lucide-react'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { CourseCard } from '@/components/course-parts'
import { Icon, type IconName } from '@/components/icon'
import { TryQuestion } from '@/components/try-question'
import { courseInfo, FULL_TOTAL } from '@/lib/courses'
import { date, egp } from '@/lib/format'
import { getUser, HOME } from '@/lib/session'
import { courses, lessonCount } from '@/modules/courses'
import { currentCohort, splitPrice } from '@/modules/enrollment'
import { FULL_SECTIONS } from '@/modules/exams/catalog'
import { ratings } from '@/modules/reviews'

const STEPS: [IconName, string, string][] = [
  ['video', 'Live class', 'Attend with your teacher. If you miss it, the recording follows.'],
  ['exam', 'Quick quiz', 'Opens when the class ends, to check that you understood the basics.'],
  ['file', 'Study file', 'The lesson summary, to study once you know your weak points.'],
  ['target', 'Hard quiz', 'IMAT-level questions, with a second attempt on what you missed.'],
  ['chart', 'Cumulative quiz', 'This lesson mixed with the ones before it, so nothing is forgotten.'],
]
const FAQ = [
  ['What if I miss a live class?', 'The recording appears on the class page, and you can go back to it any time until exam day.'],
  ['How do I choose a teacher?', 'When you sign up you choose a main teacher for each course. They answer your questions and follow your progress, and the other teachers’ classes stay open to you.'],
  ['How do I pay?', 'By bank transfer or InstaPay, in two payments. The team activates your account as soon as the first one arrives.'],
  ['Can I use both my phone and my computer?', 'Yes. Your account works on two devices, and the platform is built for phones as much as computers.'],
  ['How do parents follow progress?', 'They get a weekly WhatsApp report with attendance and scores.'],
]

export default async function Landing() {
  const user = await getUser()
  if (user) redirect(HOME[user.role])
  const cohort = await currentCohort().catch(() => null)
  const list = cohort ? await courses(cohort.id) : []
  const rate = await ratings()
  const lessons = list.reduce((n, c) => n + lessonCount(c), 0)
  return <>
    <section className="bg-navy text-white">
      <div className="wrap grid items-center gap-10 py-12 lg:grid-cols-[1.1fr_1fr] lg:gap-16 lg:py-20">
        <div className="grid justify-items-start gap-6">
          <h1 className="!text-[2.1rem] !leading-tight sm:!text-5xl lg:!text-[3.4rem]"><span className="block">Study medicine in Italy.</span> <span className="block">Start with the IMAT.</span></h1>
          <p className="max-w-xl text-lg text-white/85">One complete course for every section of the exam: live classes, IMAT-style questions after each lesson, and a teacher who answers you.</p>
          <div className="flex flex-wrap gap-3"><Link className="btn btn-white btn-lg" href="/register">Create an account</Link><a className="btn btn-lg border-white/50 bg-transparent hover:bg-white/10" href="#courses">Browse courses</a></div>
          {cohort && <p className="text-white/85">Classes run from {date(cohort.starts_on)} until exam day, {date(cohort.ends_on)}.</p>}
        </div>
        <TryQuestion />
      </div>
    </section>

    <section id="courses" className="wrap grid gap-8 py-16 lg:py-20">
      <div className="grid gap-2"><h2 className="!text-3xl">Available courses</h2>{list.length > 0 && <p className="text-lg text-soft">{list.length} courses and {lessons} lessons, all in one subscription.</p>}</div>
      {list.length === 0 ? <p>Enrolment is closed right now. Courses appear here as soon as the next intake opens.</p> : <ul className="courses">{list.map((c) => <CourseCard key={c.id} c={c} rating={rate.get(c.id)} />)}</ul>}
    </section>

    <section id="how" className="border-y border-line bg-paper py-16 lg:py-20">
      <div className="wrap grid gap-10"><div className="grid gap-2"><h2 className="!text-3xl">Every lesson follows 5 steps</h2><p className="text-lg text-soft">Each step unlocks the next one, so you always know what to do now.</p></div>
        <ol className="grid gap-x-6 lg:grid-cols-5">{STEPS.map(([icon, t, d], i) => <li key={t} className="relative grid grid-cols-[3.5rem_1fr] gap-x-4 pb-8 last:pb-0 lg:grid-cols-1 lg:gap-y-4 lg:pb-0">
          {i < 4 && <span aria-hidden className="absolute start-7 top-14 h-full w-0.5 bg-azure/25 lg:start-14 lg:top-7 lg:h-0.5 lg:w-full" />}
          <span className="relative grid size-14 place-items-center rounded-full bg-azure text-white"><Icon name={icon} className="size-6" /></span><div className="grid content-start gap-1"><h3 className="!text-lg">{t}</h3><p className="text-soft">{d}</p></div></li>)}</ol></div>
    </section>

    <section id="imat" className="wrap grid gap-10 py-16 lg:py-20">
      <div className="grid gap-2"><h2 className="!text-3xl">What the IMAT looks like</h2><p className="max-w-prose text-lg text-soft">60 questions in 100 minutes. A correct answer earns 1.5, a wrong one costs 0.4, and a blank scores zero. Our full mocks use the same distribution and timing.</p></div>
      <div className="grid gap-5"><div className="flex h-24 gap-1 overflow-hidden rounded-lg" aria-hidden>{FULL_SECTIONS.map((s) => <span key={s.section} className="num grid min-w-0 place-items-center font-display text-xl font-semibold text-white sm:text-3xl" style={{ flexGrow: s.count, flexBasis: 0, background: courseInfo({ section: s.section }).color }}>{s.count}</span>)}</div>
        <ul className="flex flex-wrap gap-x-8 gap-y-3">{FULL_SECTIONS.map((s) => <li key={s.section} className="flex items-center gap-2"><span aria-hidden className="size-3.5 rounded-sm" style={{ background: courseInfo({ section: s.section }).color }} />{s.name}<b className="num font-semibold">{s.count} of {FULL_TOTAL}</b></li>)}</ul></div>
    </section>

    <section id="join" className="border-t border-line bg-paper py-16 lg:py-20">
      <div className="wrap grid items-start gap-10 lg:grid-cols-[1fr_1.2fr] lg:gap-16">
        <div className="grid gap-6 rounded-lg bg-navy p-6 text-white sm:p-8">
          <h2 className="!text-2xl">One subscription for every course</h2>
          {cohort?.price_piastres ? <p><span className="num font-display text-4xl font-semibold">{egp(cohort.price_piastres)}</span><br /><span className="text-white/85">In two payments, the first {egp(splitPrice(cohort.price_piastres)[0])}</span></p> : <p className="text-white/85">Ask the team for the price of the current intake.</p>}
          <ul className="grid gap-3">{['Every class live and recorded until exam day', 'Exams after every lesson, chapter and course', 'Full mocks in the real IMAT format', 'A main teacher in each course who answers your questions', 'A weekly report for your parents'].map((x) => <li key={x} className="flex gap-3"><Tick />{x}</li>)}</ul>
          <Link className="btn btn-white btn-lg" href="/register">Create an account</Link>
        </div>
        <div className="grid gap-4"><h2 className="!text-2xl">Common questions</h2><div className="divide-y divide-line border-y border-line">{FAQ.map(([q, a]) => <details key={q} className="acc"><summary className="py-4 font-medium">{q}<ChevronDown aria-hidden className="chev size-5 text-soft" /></summary><p className="max-w-prose pb-5 text-soft">{a}</p></details>)}</div></div>
      </div>
    </section>
  </>
}
const Tick = () => <svg viewBox="0 0 20 20" className="mt-1 size-5 shrink-0" aria-hidden><path d="m4 10.500 4 4 8-9" fill="none" stroke="currentColor" strokeWidth="2.500" strokeLinecap="round" strokeLinejoin="round" /></svg>
