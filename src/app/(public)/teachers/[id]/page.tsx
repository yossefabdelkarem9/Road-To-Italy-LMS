import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { cache } from 'react'
import { Cover } from '@/components/cover'
import { Rating } from '@/components/stars'
import { Avatar } from '@/components/ui'
import { count } from '@/lib/format'
import { teacherPage } from '@/modules/auth'
import { currentCohort } from '@/modules/enrollment'
import { ratings } from '@/modules/reviews'

const load = cache(async (id: string) => {
  const cohort = await currentCohort().catch(() => null)
  return cohort && /^\d{1,15}$/.test(id) ? teacherPage(Number(id), cohort.id) : undefined
})
export async function generateMetadata({ params }: PageProps<'/teachers/[id]'>): Promise<Metadata> { return { title: (await load((await params).id))?.name } }

export default async function Teacher({ params }: PageProps<'/teachers/[id]'>) {
  const t = await load((await params).id)
  if (!t) notFound()
  const rate = await ratings()
  return <div className="wrap grid max-w-5xl gap-12 py-10 lg:py-16">
    <header className="flex flex-wrap items-center gap-6"><Avatar name={t.name} className="size-24 !text-4xl" /><div className="min-w-0"><h1 className="!text-4xl">{t.name}</h1>{t.headline && <p className="mt-1 text-lg text-soft">{t.headline}</p>}{t.classes > 0 && <p className="num mt-1 text-sm text-soft">{count(t.classes, 'class', 'classes')} taught on Road to Italy</p>}</div></header>
    {t.bio && <section className="grid gap-3"><h2 className="!text-2xl">About</h2><p className="max-w-prose whitespace-pre-wrap text-lg" dir="auto">{t.bio}</p></section>}
    <section className="grid gap-5"><h2 className="!text-2xl">Courses</h2><ul className="grid gap-5 sm:grid-cols-2">{t.courses.map((c) => <li key={c.id}><Link href={`/courses/${c.code}`} className="group grid overflow-hidden rounded-lg border border-line text-ink no-underline hover:border-azure"><Cover section={c.section} className="h-32" /><span className="grid gap-1 p-5"><b className="font-display text-lg font-semibold group-hover:text-azure">{c.name}</b><Rating r={rate.get(c.id)} /></span></Link></li>)}</ul></section>
  </div>
}
