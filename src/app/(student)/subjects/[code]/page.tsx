import { Award, Check, ChevronDown } from 'lucide-react'
import { Fragment } from 'react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { certificateAction } from '@/app/actions/student'
import { ActionForm } from '@/components/action-form'
import { chaptersText, lessonsText, Teachers } from '@/components/course-parts'
import { Cover } from '@/components/cover'
import { ExamRow } from '@/components/exam-row'
import { StepDots } from '@/components/line'
import { Accuracy } from '@/components/progress'
import { Rating, ReviewForm } from '@/components/stars'
import { Meter, Tag } from '@/components/ui'
import { courseInfo, FULL_TOTAL } from '@/lib/courses'
import { day, time } from '@/lib/format'
import { courseProgress, isDone, STEP_DO } from '@/lib/progress'
import { openStudent } from '@/lib/student'
import { courses, coversText } from '@/modules/courses'
import { myCertificates } from '@/modules/certificates'
import { lessonStates, steps } from '@/modules/exams/journey'
import { studentExams } from '@/modules/exams/list'
import { subjectAccuracy } from '@/modules/reports'
import { canReview, myReview, ratings } from '@/modules/reviews'
import { upcoming } from '@/modules/sessions'

export default async function Subject({ params }: PageProps<'/subjects/[code]'>) {
  const { user, cohort } = await openStudent()
  const [c] = await courses(cohort.id, decodeURIComponent((await params).code))
  if (!c) notFound()
  const [lessons, sessions, acc, exams] = await Promise.all([lessonStates(user.id, cohort.id, { subjectId: c.id }), upcoming(cohort.id), subjectAccuracy(user.id, cohort.id), studentExams(user.id, cohort.id)])
  const [cert, mine, may, rate] = await Promise.all([myCertificates(user.id, cohort.id).then((r) => r.find((x) => x.subject_id === c.id)), myReview(user.id, c.id), canReview(user.id, c.id), ratings().then((r) => r.get(c.id))])
  const info = courseInfo(c)
  const p = courseProgress(lessons)
  const byChapter = Map.groupBy(lessons, (l) => l.chapter_id)
  const chapters = c.chapters.map((x, i) => ({ ...x, i, list: byChapter.get(x.id) ?? [] })).filter((x) => x.list.length)
  const exam = (kind: string, chapter: number) => exams.find((e) => e.kind === kind && e.chapter_id === chapter)
  const openAt = p.next?.l.chapter_id ?? chapters[0]?.id
  const next = sessions.filter((s) => s.subject_id === c.id).slice(0, 3)
  return (
    <div className="grid gap-8">
      <section className="grid overflow-hidden rounded-lg text-white lg:grid-cols-[1fr_24rem]" style={{ background: info.color }}>
        <div className="grid justify-items-start gap-5 p-6 sm:p-9"><Link href="/subjects" className="text-white/85">My courses</Link><div className="grid gap-2"><h1 className="!text-4xl">{c.name}</h1><p className="max-w-xl text-white/90">{info.summary}</p><Rating r={rate} /></div>
          <div className="grid w-full max-w-md gap-2"><Meter light value={p.percent} label="Course progress" /><p className="num text-white/90">{p.percent}% complete, {p.lessonsDone} of {lessonsText(lessons.length)}</p></div>
          {p.next && <Link className="btn btn-white" href={`/lessons/${p.next.l.id}`}>Continue: {p.next.l.title}</Link>}</div>
        <Cover section={c.section} className="hidden lg:block" />
      </section>
      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <section className="grid gap-4"><div><h2 className="!text-xl">Course content</h2><p className="num text-soft">{chaptersText(chapters.length)}, {lessonsText(lessons.length)}</p></div>
          {chapters.length === 0 ? <p>Lessons are being prepared.</p> : <div className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface">{chapters.map(({ id, i, title, checkpoint, list }) => {
            const done = list.filter((l) => isDone(steps(l))).length
            return <Fragment key={id}><details id={`chapter-${id}`} className="acc" open={id === openAt || list.some((l) => l.live)}><summary className="px-5 py-4"><span className="min-w-0"><span className="num text-sm text-soft">Chapter {i + 1}</span><h3>{title}</h3><span className="num text-sm text-soft">{done} of {lessonsText(list.length)}</span></span><ChevronDown aria-hidden className="chev size-5 text-soft" /></summary>
              <ol className="border-t border-line">{list.map((l) => { const st = steps(l), now = st.find((s) => s.state === 'current'), done = isDone(st), on = l.taught || l.live; return <li key={l.id} className="border-b border-line last:border-0"><Link href={`/lessons/${l.id}`} className={`flex min-h-16 items-center gap-4 px-5 py-3 no-underline hover:bg-sky ${on ? 'text-ink' : 'text-soft'}`}>
                <span className={`grid size-7 shrink-0 place-items-center rounded-full border-2 ${done ? 'border-azure bg-azure text-white' : on ? 'border-azure' : 'border-line'}`}>{done && <Check aria-label="Done" className="size-4" strokeWidth={3} />}</span>
                <span className="min-w-0 flex-1"><b className="font-medium">{l.title}</b>{on && !done && now && <><br /><span className="text-sm text-soft">{STEP_DO[now.key]}</span></>}</span>
                {l.live ? <Tag tone="red">Live</Tag> : l.taught ? <span className="max-sm:hidden"><StepDots states={st.map((s) => s.state)} /></span> : <span className="text-sm">Not taught yet</span>}</Link></li> })}</ol>
              <div className="border-t border-line bg-paper"><ExamRow e={exam('chapter', id)} title="Chapter exam" covers={`Covers chapter ${i + 1}`} locked="Opens when the whole chapter is taught" /></div></details>
              {(checkpoint || exam('checkpoint', id)) && <ExamRow big e={exam('checkpoint', id)} title="Cumulative exam" covers={coversText(i)} locked="Opens when these chapters are taught" />}</Fragment>
          })}</div>}
        </section>
        <aside className="grid gap-6">
          <section className="grid gap-3 rounded-lg border border-line bg-surface p-5"><h2 className="flex items-center gap-2"><Award aria-hidden className={`size-6 ${p.percent === 100 ? 'text-ochre' : 'text-soft'}`} strokeWidth={1.75} />Certificate</h2>{cert ? <Link className="btn btn-line" href={`/certificates/${cert.code}`}>Open certificate</Link> : p.percent === 100 ? <><p className="text-soft">You finished every lesson in this course.</p><ActionForm action={certificateAction} submit="Get your certificate" hidden={{ subject: c.id }} /></> : <p className="num text-sm text-soft">Finish every step of all {lessonsText(lessons.length)} to get it. You are at {p.percent}%.</p>}</section>
          {next.length > 0 && <section className="rounded-lg border border-line bg-surface p-5"><h2>Upcoming classes</h2><ol className="mt-2 divide-y divide-line">{next.map((s) => <li key={s.id} className="py-3 last:pb-0"><Link className="font-medium text-ink no-underline hover:text-azure" href={`/sessions/${s.id}`}>{s.lesson}</Link><br /><span className="text-sm text-soft">{s.teacher}</span><br /><span className="text-sm">{s.status === 'live' ? <Tag tone="red">Live now</Tag> : `${day(s.scheduled_start)}, ${time(s.scheduled_start)}`}</span></li>)}</ol></section>}
          <section className="grid gap-4 rounded-lg border border-line bg-surface p-5"><h2>Your level in this course</h2><Accuracy rows={acc.filter((r) => r.subject_id === c.id)} /><Link className="link text-sm" href={`/practice?subject=${c.code}`}>Practise your mistakes</Link></section>
          <section className="grid gap-4 rounded-lg border border-line bg-surface p-5"><h2>Teachers</h2><Teachers list={c.teachers} />{info.imat > 0 && <p className="num border-t border-line pt-4 text-sm text-soft">This course is worth {info.imat} out of {FULL_TOTAL} questions on the IMAT.</p>}</section>
          {may && <section className="grid gap-4 rounded-lg border border-line bg-surface p-5"><h2>Rate this course</h2><ReviewForm subject={c.id} mine={mine && { ...mine }} /></section>}
        </aside>
      </div>
    </div>
  )
}
