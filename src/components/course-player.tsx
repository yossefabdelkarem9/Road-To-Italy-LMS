import { Check, ChevronDown, Lock, Trophy } from 'lucide-react'
import { Fragment } from 'react'
import Link from 'next/link'
import { isDone, courseProgress } from '@/lib/progress'
import { lessonStates, steps, type LessonState } from '@/modules/exams/journey'
import { Meter } from './ui'

/** محتوى الكورس على الجنب: الشابترات ودروسها والامتحانات التراكمية */
export function CourseOutline({ lessons, me }: { lessons: LessonState[]; me: LessonState }) {
  return <nav aria-label="Course content" className="grid">{[...Map.groupBy(lessons, (l) => l.chapter_id).values()].map((list, i) => <Fragment key={list[0].chapter_id}><details className="acc border-t border-line" open={list[0].chapter_id === me.chapter_id}>
    <summary className="px-4 py-3.5 font-medium"><span><span className="num text-xs font-normal text-soft">Chapter {i + 1}</span><br />{list[0].chapter}</span><ChevronDown aria-hidden className="chev size-4 text-soft" /></summary>
    <ol className="pb-2">{list.map((l) => { const st = steps(l), on = l.id === me.id; return <li key={l.id}><Link href={`/lessons/${l.id}`} aria-current={on ? 'page' : undefined} className={`flex items-center gap-3 border-s-4 px-4 py-2.5 text-sm no-underline ${on ? 'border-azure bg-sky font-medium text-azure' : `border-transparent hover:bg-paper ${l.taught || l.live ? 'text-ink' : 'text-soft'}`}`}>
      {isDone(st) ? <span className="grid size-5 shrink-0 place-items-center rounded-full bg-azure text-white"><Check aria-label="Done" className="size-3" strokeWidth={3.5} /></span> : l.taught || l.live ? <span className="size-5 shrink-0 rounded-full border-2 border-azure" /> : <Lock aria-label="Not taught yet" className="size-4 shrink-0" />}
      <span className="min-w-0 flex-1">{l.title}</span>{l.live && <span className="tag bg-rosso text-white">Live</span>}</Link></li> })}</ol></details>
    {list[0].checkpoint && <Link href={`/subjects/${me.subject_code}#chapter-${list[0].chapter_id}`} className="flex items-center gap-3 border-t border-line bg-sand/45 px-4 py-3 text-sm font-medium text-ink no-underline hover:bg-sand"><Trophy aria-hidden className="size-4 text-ochre" />Cumulative exam</Link>}</Fragment>)}</nav>
}

export function OtherLessons({ prev, next }: { prev?: LessonState; next?: LessonState }) {
  return <nav aria-label="Other lessons" className="grid gap-3 border-t border-line pt-6 sm:grid-cols-2">
          {prev ? <Link className="grid rounded-md border border-line bg-surface px-4 py-3 text-ink no-underline hover:border-azure" href={`/lessons/${prev.id}`}><span className="text-sm text-soft">Previous lesson</span>{prev.title}</Link> : <span />}
          {next && <Link className="grid rounded-md border border-line bg-surface px-4 py-3 text-ink no-underline hover:border-azure sm:text-end" href={`/lessons/${next.id}`}><span className="text-sm text-soft">Next lesson</span>{next.title}</Link>}</nav>
}

/** شكل الكورس وقت المذاكرة: الدرس في النص، ومحتوى الكورس كله على الجنب */
export async function CoursePlayer({ lesson, studentId, cohortId, children }: { lesson: Pick<LessonState, 'id' | 'subject_id'>; studentId: number; cohortId: number; children: React.ReactNode }) {
  const lessons = await lessonStates(studentId, cohortId, { subjectId: lesson.subject_id })
  const at = lessons.findIndex((l) => l.id === lesson.id)
  const me = lessons[at], prev = lessons[at - 1], next = lessons[at + 1]
  const p = courseProgress(lessons)
  const outline = <CourseOutline lessons={lessons} me={me} />
  return (
    <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_21rem]">
      <div className="grid min-w-0 gap-8">{children}
        <OtherLessons prev={prev} next={next} />
      </div>
      <aside className="overflow-hidden rounded-lg border border-line bg-surface lg:sticky lg:top-24 lg:max-h-[calc(100dvh-7.5rem)] lg:overflow-y-auto">
        <div className="grid gap-2 p-4"><Link className="font-display font-semibold text-ink no-underline hover:text-azure" href={`/subjects/${me.subject_code}`}>{me.subject}</Link><Meter value={p.percent} label="Course progress" /><p className="num text-sm text-soft">{p.percent}% complete</p></div>
        {outline}
      </aside>
    </div>
  )
}
