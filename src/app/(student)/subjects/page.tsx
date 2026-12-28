import Link from 'next/link'
import { Page } from '@/components/ui'
import { count } from '@/lib/format'
import { openStudent } from '@/lib/student'
import { primaryTeachers } from '@/modules/enrollment'
import { lessonStates, steps } from '@/modules/exams/journey'

export const metadata = { title: 'المواد' }
export default async function Subjects() {
  const { user, enrollment, cohort } = await openStudent()
  const [teachers, lessons] = await Promise.all([primaryTeachers(enrollment.id), lessonStates(user.id, cohort.id)])
  return (
    <Page title="المواد">
      <ul className="grid gap-3 sm:grid-cols-2">{teachers.map((t) => {
        const mine = lessons.filter((l) => l.subject_id === t.subject_id)
        const taught = mine.filter((l) => l.taught)
        const done = taught.filter((l) => steps(l).every((s) => s.state === 'done')).length
        return <li key={t.subject_id}><Link href={`/subjects/${t.code}`} className="card grid h-full gap-3 text-ink no-underline hover:border-pine">
          <span><b className="font-display text-lg font-semibold">{t.name_ar}</b><br /><span className="text-sm text-soft">مدرسك: {t.teacher}</span></span>
          <span className="text-sm">{taught.length ? <>خلصت <b className="num">{done}</b> من {count(taught.length, 'درس اتشرح', 'درسين اتشرحوا', 'دروس اتشرحت')}</> : 'لسه مابدأتش'}</span>
          <span className="h-1.5 overflow-hidden rounded-full bg-line"><span className="block h-full bg-pine" style={{ width: `${taught.length ? (100 * done) / taught.length : 0}%` }} /></span>
        </Link></li>
      })}</ul>
    </Page>
  )
}
