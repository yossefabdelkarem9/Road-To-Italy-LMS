import Link from 'next/link'
import type { courseProgress } from '@/lib/progress'
import { Cover } from './cover'
import { Meter } from './ui'

/** كورس الطالب مشترك فيه: الغلاف والمدرس والتقدم */
export function CourseTile({ code, name, teacher, section, p }: { code: string; name: string; teacher: string; section: string | null; p: ReturnType<typeof courseProgress> }) {
  return <li className="flex"><Link href={`/subjects/${code}`} className="group flex w-full flex-col overflow-hidden rounded-lg border border-line bg-surface text-ink no-underline hover:border-azure">
    <Cover section={section} className="h-24 sm:h-36" />
    <span className="grid flex-1 content-between gap-4 p-4"><span><b className="font-display text-lg font-semibold group-hover:text-azure">{name}</b><br /><span className="text-sm text-soft">{teacher}</span></span>
      <span className="grid gap-1.5"><Meter value={p.percent} label={name} /><span className="num text-sm text-soft">{p.percent ? `${p.percent}% complete` : 'Not started yet'}</span></span></span></Link></li>
}
