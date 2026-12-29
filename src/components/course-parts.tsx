import { ChevronDown } from 'lucide-react'
import Link from 'next/link'
import { courseInfo, FULL_TOTAL } from '@/lib/courses'
import { count } from '@/lib/format'
import { lessonCount, type Course } from '@/modules/courses'
import { Cover } from './cover'
import { Avatar } from './ui'

export const lessonsText = (n: number) => count(n, 'درس', 'درسين', 'دروس')
export const chaptersText = (n: number) => count(n, 'شابتر', 'شابترين', 'شابترات')

export function CourseCard({ c }: { c: Course }) {
  const info = courseInfo(c)
  return <li className="flex"><Link href={`/courses/${c.code}`} className="group flex w-full flex-col overflow-hidden rounded-lg border border-line bg-white text-ink no-underline hover:border-azure">
    <Cover section={c.section} className="h-40 sm:h-48" />
    <span className="flex flex-1 flex-col gap-3 p-5">
      <h3 className="!text-xl group-hover:text-azure">{c.name_ar}</h3>
      <span className="text-soft">{info.summary}</span>
      <span className="mt-auto grid gap-1 border-t border-line pt-3 text-sm"><span>{c.teachers.map((t) => t.name).join('، ') || 'المدرس بيتحدد قريب'}</span>
        <span className="num text-soft">{chaptersText(c.chapters.length)}، {lessonsText(lessonCount(c))}{info.imat > 0 && `، و${info.imat} من ${FULL_TOTAL} سؤال في IMAT`}</span></span>
    </span></Link></li>
}

export const Teachers = ({ list }: { list: Course['teachers'] }) => <ul className="grid gap-3 sm:grid-cols-2">{list.map((t) => <li key={t.id} className="flex items-center gap-3"><Avatar name={t.name} className="size-12 text-lg" /><b className="font-medium">{t.name}</b></li>)}</ul>

export function Outline({ chapters }: { chapters: Course['chapters'] }) {
  return <div className="divide-y divide-line rounded-lg border border-line bg-white">{chapters.map((c, i) => <details key={c.id} className="acc" open={i === 0}>
    <summary className="px-5 py-4"><h3>{c.title}</h3><span className="num text-sm text-soft">{lessonsText(c.lessons.length)}</span><ChevronDown aria-hidden className="chev size-5 text-soft" /></summary>
    <ol className="border-t border-line bg-paper px-5 py-2">{c.lessons.map((l) => <li key={l.id} className="border-b border-line py-3 last:border-0">{l.title}</li>)}</ol></details>)}</div>
}
