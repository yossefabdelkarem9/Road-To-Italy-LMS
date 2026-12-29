import Link from 'next/link'
import { Cover } from '@/components/cover'
import { Practice } from '@/components/practice'
import { Page } from '@/components/ui'
import { openStudent } from '@/lib/student'
import { practiceCounts, practiceSet } from '@/modules/exams/practice'

export const metadata = { title: 'تدريب' }
export default async function PracticePage({ searchParams }: PageProps<'/practice'>) {
  const { user, cohort } = await openStudent()
  const q = await searchParams
  if (q.subject) {
    const wrong = q.only !== 'all'
    const items = await practiceSet(user.id, cohort.id, { code: q.subject === 'all' ? undefined : String(q.subject), wrong })
    if (items.length) return <Practice key={items.map((i) => i.id).join()} items={items} />
  }
  const counts = await practiceCounts(user.id, cohort.id)
  const total = counts.reduce((n, c) => n + c.total, 0), wrong = counts.reduce((n, c) => n + c.wrong, 0)
  return <Page title="تدريب" sub="كويز من 10 أسئلة بيصحح فورًا ويوريك الشرح. مش بيأثر على درجاتك.">
    {q.subject && <p className="rounded-md bg-sand px-4 py-3 text-ochre">مفيش غلطات تتدرب عليها هنا لحد دلوقتي.</p>}
    {total === 0 ? <div className="card grid justify-items-start gap-4"><p>التدريب بيستخدم أسئلة شفت إجاباتها. خلص أول امتحان وشوف مراجعته، وأسئلته هتظهر هنا.</p><Link className="btn" href="/subjects">روح لكورساتي</Link></div> : <>
      <section className="grid items-center gap-5 rounded-lg bg-navy p-6 text-white sm:grid-cols-[1fr_auto] sm:p-8"><div><h2 className="!text-2xl">{wrong ? 'اتدرب على غلطاتك في كل المواد' : 'راجع أسئلة كل المواد'}</h2><p className="num text-white/85">{wrong ? `عندك ${wrong} سؤال جاوبته غلط أو سبته فاضي.` : `عندك ${total} سؤال شفت إجابته.`}</p></div><Link className="btn btn-white" href={`/practice?subject=all${wrong ? '' : '&only=all'}`}>ابدأ التدريب</Link></section>
      <ul className="courses">{counts.map((c) => <li key={c.code} className="flex flex-col overflow-hidden rounded-lg border border-line bg-white"><Cover section={c.section} className="h-24" />
        <div className="grid flex-1 content-between gap-4 p-5"><div><h2>{c.name_ar}</h2><p className="num text-sm text-soft">{c.total ? `${c.total} سؤال، منهم ${c.wrong} محتاج تراجعه` : 'لسه مفيش أسئلة من المادة دي'}</p></div>
          {c.total > 0 && <div className="flex flex-wrap gap-2">{c.wrong > 0 && <Link className="btn btn-sm" href={`/practice?subject=${c.code}`}>غلطاتك</Link>}<Link className="btn btn-line btn-sm" href={`/practice?subject=${c.code}&only=all`}>كل الأسئلة</Link></div>}</div></li>)}</ul></>}
  </Page>
}
