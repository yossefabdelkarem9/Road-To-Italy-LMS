import Link from 'next/link'
import { CourseTile } from '@/components/course-tile'
import { Cover } from '@/components/cover'
import { ExamCard } from '@/components/exam-card'
import { Icon } from '@/components/icon'
import { StartGuide } from '@/components/start-guide'
import { WeekGoal } from '@/components/study'
import { daysLeft, Empty, Meter } from '@/components/ui'
import { cairoDay, date, day, time } from '@/lib/format'
import { STEP_DO, courseProgress } from '@/lib/progress'
import { openStudent } from '@/lib/student'
import { sql } from '@/lib/db'
import { study } from '@/modules/activity'
import { announcements } from '@/modules/announcements'
import { listSubjects } from '@/modules/curriculum'
import { primaryTeachers } from '@/modules/enrollment'
import { lessonStates, steps } from '@/modules/exams/journey'
import { cardState, studentExams } from '@/modules/exams/list'
import { gettingStarted } from '@/modules/onboarding'
import { bucket, plan } from '@/modules/plan'
import { upcoming } from '@/modules/sessions'

export const metadata = { title: 'Home' }
export default async function Home() {
  const { user, enrollment, cohort } = await openStudent()
  const [sessions, lessons, exams, teachers, subjects, week, news, start, todoPlan, [due]] = await Promise.all([
    upcoming(cohort.id, { limit: 5 }), lessonStates(user.id, cohort.id), studentExams(user.id, cohort.id), primaryTeachers(enrollment.id), listSubjects(), study(user.id), announcements(cohort.id, { limit: 3 }), gettingStarted(user, cohort.id), plan(user.id, enrollment.id, cohort.id),
    sql<{ due_on: string }[]>`SELECT i.due_on FROM installments i WHERE i.enrollment_id = ${enrollment.id} AND i.amount_piastres > coalesce((SELECT sum(amount_piastres) FROM payments p WHERE p.installment_id = i.id), 0)
      AND (now() AT TIME ZONE 'Africa/Cairo')::date >= i.due_on - ${cohort.reminder_days}::int ORDER BY i.due_on LIMIT 1`,
  ])
  const section = (id: number) => subjects.find((s) => s.id === id)?.section ?? null
  const live = sessions.filter((s) => s.status === 'live')
  const next = sessions.filter((s) => s.status !== 'live')
  const todo = lessons.filter((l) => l.taught).map((l) => ({ l, st: steps(l) })).map((x) => ({ ...x, now: x.st.find((s) => s.state === 'current') })).filter((x) => x.now)
  // اللي بدأه وماخلصوش الأول، وبعده أقدم درس
  const [main] = todo.toSorted((a, b) => Number(b.l.simple.finished > 0) - Number(a.l.simple.finished > 0))
  const open = exams.filter((e) => ['open', 'running', 'retry'].includes(cardState(e)))
  const mine = todoPlan.items.filter((i) => i.kind !== 'payment' && i.key !== `lesson-${main?.l.id}` && ['Overdue', 'Today', 'Next 7 days'].includes(bucket(i.day, todoPlan.today)))
  const left = daysLeft(cohort.ends_on, cairoDay())
  return (
    <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_21rem]">
      <div className="grid min-w-0 gap-8">
        <h1>Welcome back, {user.full_name.split(' ')[0]}</h1>
        {due && <p className="rounded-md bg-sand px-4 py-3 text-ochre">Your next payment is due {date(due.due_on)}. <Link className="font-medium underline" href="/account?tab=payments">Details</Link></p>}
        {live.map((s) => <Link key={s.id} href={`/sessions/${s.id}`} className="flex flex-wrap items-center gap-x-5 gap-y-3 rounded-lg bg-rosso p-5 text-white no-underline hover:bg-rosso-deep">
          <span className="relative flex size-3"><span className="absolute size-full animate-ping rounded-full bg-white/70" /><span className="size-3 rounded-full bg-white" /></span>
          <span className="min-w-0 flex-1"><b className="font-display text-lg font-semibold">{s.lesson}</b><br /><span>Live now with {s.teacher}</span></span><span className="rounded-md bg-white px-4 py-2 font-medium text-[#a32a21]">Join the class</span></Link>)}
        {main ? <Link href={`/lessons/${main.l.id}`} className="grid overflow-hidden rounded-lg bg-navy text-white no-underline sm:grid-cols-[15rem_1fr]">
          <Cover section={section(main.l.subject_id)} className="h-32 sm:h-full" />
          <span className="grid justify-items-start gap-4 p-5 sm:p-7"><span><span className="text-white/80">{main.l.subject}</span><br /><b className="font-display text-2xl font-semibold">{main.l.title}</b></span>
            <span className="grid w-full max-w-sm gap-2"><Meter light label="Lesson progress" value={(100 * main.st.filter((s) => s.state === 'done').length) / main.st.length} /><span className="num text-sm text-white/80">{main.st.filter((s) => s.state === 'done').length} of {main.st.length} steps</span></span>
            <span className="btn btn-white">{STEP_DO[main.now!.key]}</span></span></Link>
          : <p className="card">{lessons.some((l) => l.taught) ? 'You are up to date with every lesson taught so far. You can go over your mistakes in Practice.' : 'Your next steps appear here as soon as the first class ends.'}</p>}
        <StartGuide items={start} />
        {mine.length > 0 && <section className="grid gap-4"><div className="flex items-baseline justify-between"><h2 className="!text-xl">Next in your study plan</h2><Link className="link" href="/plan">Open plan</Link></div>
          <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface">{mine.slice(0, 4).map((i) => { const b = bucket(i.day, todoPlan.today); return <li key={i.key}><Link href={i.href ?? '/plan'} className="flex items-center justify-between gap-4 px-5 py-3 text-ink no-underline hover:bg-sky"><span className="min-w-0"><span className="font-medium" dir="auto">{i.title}</span><br /><span className="text-sm text-soft">{i.sub}</span></span><span className={`shrink-0 text-sm ${b === 'Overdue' ? 'text-rosso' : 'text-soft'}`}>{b === 'Next 7 days' ? day(new Date(i.day + 'T12:00:00Z')) : b}</span></Link></li> })}</ul></section>}
        <section className="grid gap-4"><div className="flex items-baseline justify-between"><h2 className="!text-xl">My courses</h2><Link className="link" href="/subjects">All courses</Link></div>
          <ul className="courses">{teachers.map((t) => <CourseTile key={t.subject_id} code={t.code} name={t.name} teacher={t.teacher} section={section(t.subject_id)} p={courseProgress(lessons.filter((l) => l.subject_id === t.subject_id))} />)}</ul></section>
        {open.length > 0 && <section className="grid gap-4"><div className="flex items-baseline justify-between"><h2 className="!text-xl">Open exams</h2><Link className="link" href="/exams">All exams</Link></div><ul className="grid gap-4 md:grid-cols-2">{open.slice(0, 4).map((e) => <ExamCard key={e.id} e={e} />)}</ul></section>}
      </div>
      <aside className="grid gap-6 lg:sticky lg:top-24">
        {left.n > 0 && <div className="rounded-lg border border-line bg-surface p-5"><p className="text-soft">Until the IMAT</p><p className="num font-display text-4xl font-semibold text-azure">{left.text}</p><p className="text-sm text-soft">{date(cohort.ends_on)}</p></div>}
        <WeekGoal s={week} />
        <section className="rounded-lg border border-line bg-surface p-5"><div className="flex items-baseline justify-between"><h2>Upcoming classes</h2><Link className="link text-sm" href="/calendar">Calendar</Link></div>
          {next.length === 0 ? <div className="mt-2"><Empty>No classes scheduled yet.</Empty></div> : <ol className="mt-2 divide-y divide-line">{next.map((s) => <li key={s.id} className="py-3 last:pb-0"><b className="font-medium">{s.lesson}</b><br /><span className="text-sm text-soft">{s.teacher}</span><br /><span className="flex items-center gap-2 text-sm"><Icon name="calendar" className="size-4 text-azure" />{day(s.scheduled_start)}, {time(s.scheduled_start)}</span></li>)}</ol>}</section>
        {news.length > 0 && <section className="rounded-lg border border-line bg-surface p-5"><div className="flex items-baseline justify-between"><h2>Announcements</h2><Link className="link text-sm" href="/announcements">See all</Link></div><ul className="mt-2 divide-y divide-line">{news.map((a) => <li key={a.id} className="py-3 last:pb-0"><b className="font-medium" dir="auto">{a.title}</b><p className="line-clamp-2 text-sm text-soft" dir="auto">{a.body}</p></li>)}</ul></section>}
      </aside>
    </div>
  )
}
