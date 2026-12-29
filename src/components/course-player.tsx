import { Check, ChevronDown, Lock } from 'lucide-react'
import Link from 'next/link'
import { isDone, courseProgress } from '@/lib/progress'
import { lessonStates, steps, type LessonState } from '@/modules/exams/journey'
import { Meter } from './ui'

/** شكل الكورس وقت المذاكرة: الدرس في النص، ومحتوى الكورس كله على الجنب */
export async function CoursePlayer({ lesson, studentId, cohortId, children }: { lesson: Pick<LessonState, 'id' | 'subject_id'>; studentId: number; cohortId: number; children: React.ReactNode }) {
  const lessons = await lessonStates(studentId, cohortId, { subjectId: lesson.subject_id })
  const at = lessons.findIndex((l) => l.id === lesson.id)
  const me = lessons[at], prev = lessons[at - 1], next = lessons[at + 1]
  const p = courseProgress(lessons)
  const outline = <nav aria-label="محتوى الكورس" className="grid">{[...Map.groupBy(lessons, (l) => l.chapter_id).values()].map((list) => <details key={list[0].chapter_id} className="acc border-t border-line" open={list[0].chapter_id === me.chapter_id}>
    <summary className="px-4 py-3.5 font-medium">{list[0].chapter}<ChevronDown aria-hidden className="chev size-4 text-soft" /></summary>
    <ol className="pb-2">{list.map((l) => { const st = steps(l), on = l.id === me.id; return <li key={l.id}><Link href={`/lessons/${l.id}`} aria-current={on ? 'page' : undefined} className={`flex items-center gap-3 border-s-4 px-4 py-2.5 text-sm no-underline ${on ? 'border-azure bg-sky font-medium text-azure' : `border-transparent hover:bg-paper ${l.taught || l.live ? 'text-ink' : 'text-soft'}`}`}>
      {isDone(st) ? <span className="grid size-5 shrink-0 place-items-center rounded-full bg-azure text-white"><Check aria-label="خلص" className="size-3" strokeWidth={3.5} /></span> : l.taught || l.live ? <span className="size-5 shrink-0 rounded-full border-2 border-azure" /> : <Lock aria-label="لسه ماتشرحش" className="size-4 shrink-0" />}
      <span className="min-w-0 flex-1">{l.title}</span>{l.live && <span className="tag bg-rosso text-white">لايف</span>}</Link></li> })}</ol></details>)}</nav>
  return (
    <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_21rem]">
      <div className="grid min-w-0 gap-8">{children}
        <nav aria-label="باقي الدروس" className="grid gap-3 border-t border-line pt-6 sm:grid-cols-2">
          {prev ? <Link className="grid rounded-md border border-line bg-white px-4 py-3 text-ink no-underline hover:border-azure" href={`/lessons/${prev.id}`}><span className="text-sm text-soft">الدرس اللي قبله</span>{prev.title}</Link> : <span />}
          {next && <Link className="grid rounded-md border border-line bg-white px-4 py-3 text-ink no-underline hover:border-azure sm:text-end" href={`/lessons/${next.id}`}><span className="text-sm text-soft">الدرس اللي بعده</span>{next.title}</Link>}</nav>
      </div>
      <aside className="overflow-hidden rounded-lg border border-line bg-white lg:sticky lg:top-24 lg:max-h-[calc(100dvh-7.5rem)] lg:overflow-y-auto">
        <div className="grid gap-2 p-4"><Link className="font-display font-semibold text-ink no-underline hover:text-azure" href={`/subjects/${me.subject_code}`}>{me.subject}</Link><Meter value={p.percent} label="تقدمك في الكورس" /><p className="num text-sm text-soft">خلصت {p.percent}%</p></div>
        {outline}
      </aside>
    </div>
  )
}
