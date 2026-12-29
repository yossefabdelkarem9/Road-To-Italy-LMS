import { ChevronDown, Trophy } from 'lucide-react'
import { Fragment } from 'react'
import Link from 'next/link'
import { courseInfo, FULL_TOTAL } from '@/lib/courses'
import { count } from '@/lib/format'
import { coversText, lessonCount, type Course } from '@/modules/courses'
import { Cover } from './cover'
import { Rating } from './stars'
import { Avatar } from './ui'

export const lessonsText = (n: number) => count(n, 'lesson', 'lessons')
export const chaptersText = (n: number) => count(n, 'chapter', 'chapters')

export function CourseCard({ c, rating }: { c: Course; rating?: { stars: number; n: number } }) {
  const info = courseInfo(c)
  return <li className="flex"><Link href={`/courses/${c.code}`} className="group flex w-full flex-col overflow-hidden rounded-lg border border-line bg-surface text-ink no-underline hover:border-azure">
    <Cover section={c.section} className="h-40 sm:h-48" />
    <span className="flex flex-1 flex-col gap-3 p-5">
      <h3 className="!text-xl group-hover:text-azure">{c.name}</h3>
      <span className="text-soft">{info.summary}</span>
      {rating && <Rating r={rating} />}<span className="mt-auto grid gap-1 border-t border-line pt-3 text-sm"><span>{c.teachers.map((t) => t.name).join(', ') || 'Teacher to be announced'}</span>
        <span className="num text-soft">{chaptersText(c.chapters.length)}, {lessonsText(lessonCount(c))}{info.imat > 0 && `, ${info.imat} of ${FULL_TOTAL} IMAT questions`}</span></span>
    </span></Link></li>
}

export const Teachers = ({ list }: { list: Course['teachers'] }) => <ul className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,14rem),1fr))] gap-4">{list.map((t) => <li key={t.id}><Link href={`/teachers/${t.id}`} className="group flex items-center gap-3 text-ink no-underline"><Avatar name={t.name} className="size-12 text-lg" /><span><b className="font-medium group-hover:text-azure">{t.name}</b>{t.headline && <><br /><span className="text-sm text-soft">{t.headline}</span></>}</span></Link></li>)}</ul>

export function Outline({ chapters }: { chapters: Course['chapters'] }) {
  return <div className="divide-y divide-line rounded-lg border border-line bg-surface">{chapters.map((c, i) => <Fragment key={c.id}><details className="acc" open={i === 0}>
    <summary className="px-5 py-4"><span className="min-w-0"><span className="num text-sm text-soft">Chapter {i + 1}</span><h3>{c.title}</h3></span><span className="num ms-auto text-sm text-soft">{lessonsText(c.lessons.length)}</span><ChevronDown aria-hidden className="chev !ms-0 size-5 text-soft" /></summary>
    <ol className="border-t border-line bg-paper px-5 py-2">{c.lessons.map((l) => <li key={l.id} className="border-b border-line py-3 last:border-0">{l.title}</li>)}</ol></details>
    {c.checkpoint && <div className="flex items-center gap-4 border-s-4 border-s-ochre bg-sand/45 px-5 py-4"><Trophy aria-hidden className="size-5 shrink-0 text-ochre" /><span><b className="font-medium">Cumulative exam</b><br /><span className="num text-sm text-soft">{coversText(i)}</span></span></div>}</Fragment>)}</div>
}
