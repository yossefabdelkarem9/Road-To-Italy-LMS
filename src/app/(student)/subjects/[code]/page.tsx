import Link from 'next/link'
import { notFound } from 'next/navigation'
import { MiniLine } from '@/components/line'
import { Page, Tag } from '@/components/ui'
import { openStudent } from '@/lib/student'
import { listSubjects } from '@/modules/curriculum'
import { lessonStates, steps } from '@/modules/exams/journey'

export default async function Subject({ params }: PageProps<'/subjects/[code]'>) {
  const { user, cohort } = await openStudent()
  const code = decodeURIComponent((await params).code)
  const subject = (await listSubjects()).find((s) => s.code === code)
  if (!subject) notFound()
  const lessons = await lessonStates(user.id, cohort.id, { subjectId: subject.id })
  const chapters = [...new Map(lessons.map((l) => [l.chapter_id, l.chapter]))]
  return (
    <Page title={subject.name_ar} sub={<Link className="link" href="/subjects">كل المواد</Link>}>
      {chapters.length === 0 && <p>الدروس لسه بتتجهز.</p>}
      {chapters.map(([id, title]) => <section key={id} className="grid gap-2"><h2>{title}</h2><ul className="card divide-y divide-line !py-0">{lessons.filter((l) => l.chapter_id === id).map((l) => (
        <li key={l.id}><Link href={`/lessons/${l.id}`} className={`flex min-h-14 items-center justify-between gap-3 py-2 no-underline ${l.taught || l.live ? 'text-ink' : 'text-soft'}`}><span className="min-w-0">{l.title}</span>
          {l.live ? <Tag tone="red">لايف</Tag> : l.taught ? <MiniLine states={steps(l).map((s) => s.state)} /> : <span className="text-sm">لسه</span>}</Link></li>))}</ul></section>)}
    </Page>
  )
}
