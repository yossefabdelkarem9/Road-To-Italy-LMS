import Link from 'next/link'
import { Cover } from '@/components/cover'
import { Practice } from '@/components/practice'
import { Page } from '@/components/ui'
import { openStudent } from '@/lib/student'
import { practiceCounts, practiceSet, savedCount } from '@/modules/exams/practice'

export const metadata = { title: 'Practice' }
export default async function PracticePage({ searchParams }: PageProps<'/practice'>) {
  const { user, cohort } = await openStudent()
  const q = await searchParams
  if (q.subject) {
    const only = q.only === 'all' || q.only === 'saved' ? q.only : 'wrong'
    const items = await practiceSet(user.id, cohort.id, { code: q.subject === 'all' ? undefined : String(q.subject), only })
    if (items.length) return <Practice key={items.map((i) => i.id).join()} items={items} />
  }
  const [counts, saved] = await Promise.all([practiceCounts(user.id, cohort.id), savedCount(user.id, cohort.id)])
  const total = counts.reduce((n, c) => n + c.total, 0), wrong = counts.reduce((n, c) => n + c.wrong, 0)
  return <Page title="Practice" sub="A 10-question quiz with instant answers and explanations. It does not affect your scores.">
    {q.subject && <p className="rounded-md bg-sand px-4 py-3 text-ochre">{q.only === 'saved' ? 'No saved questions to practise here yet.' : 'No mistakes to practise here so far.'}</p>}
    {total === 0 ? <div className="card grid justify-items-start gap-4"><p>Practice uses questions whose answers you have seen. Finish your first exam, look at its review, and its questions appear here.</p><Link className="btn" href="/subjects">Go to my courses</Link></div> : <>
      <section className="grid items-center gap-5 rounded-lg bg-navy p-6 text-white sm:grid-cols-[1fr_auto] sm:p-8"><div><h2 className="!text-2xl">{wrong ? 'Practise your mistakes in every course' : 'Review questions from every course'}</h2><p className="num text-white/85">{wrong ? `You have ${wrong} questions you got wrong or left blank.` : `You have ${total} questions whose answers you have seen.`}</p></div><Link className="btn btn-white" href={`/practice?subject=all${wrong ? '' : '&only=all'}`}>Start practice</Link></section>
      <section className="card flex flex-wrap items-center justify-between gap-4"><div><h2>Saved questions</h2><p className="num text-soft">{saved ? `${saved} saved and ready to practise` : 'Press “Save question” in an exam review or here to keep a question for later.'}</p></div>{saved > 0 && <Link className="btn btn-line" href="/practice?subject=all&only=saved">Practise saved</Link>}</section>
      <ul className="courses">{counts.map((c) => <li key={c.code} className="flex flex-col overflow-hidden rounded-lg border border-line bg-surface"><Cover section={c.section} className="h-24" />
        <div className="grid flex-1 content-between gap-4 p-5"><div><h2>{c.name}</h2><p className="num text-sm text-soft">{c.total ? `${c.total} questions, ${c.wrong} to review` : 'No questions from this course yet'}</p></div>
          {c.total > 0 && <div className="flex flex-wrap gap-2">{c.wrong > 0 && <Link className="btn btn-sm" href={`/practice?subject=${c.code}`}>Your mistakes</Link>}<Link className="btn btn-line btn-sm" href={`/practice?subject=${c.code}&only=all`}>All questions</Link></div>}</div></li>)}</ul></>}
  </Page>
}
