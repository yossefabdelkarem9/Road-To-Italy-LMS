import Link from 'next/link'
import { ExamCard } from '@/components/exam-card'
import { Empty, Page, Score, Table, tabOf, Tabs, Tag } from '@/components/ui'
import { dateTime } from '@/lib/format'
import { openStudent } from '@/lib/student'
import { KIND_NAME, type Kind } from '@/modules/exams/catalog'
import { cardState, studentExams, type ExamCard as E } from '@/modules/exams/list'

export const metadata = { title: 'Exams' }
const KINDS: Kind[] = ['full', 'subject', 'checkpoint', 'chapter', 'daily_review']
export default async function Exams({ searchParams }: PageProps<'/exams'>) {
  const { user, cohort } = await openStudent()
  const sp = await searchParams
  const all = (await studentExams(user.id, cohort.id)).map((e) => ({ e, s: cardState(e) }))
  const now = all.filter((x) => ['running', 'open', 'retry'].includes(x.s)).toSorted((a, b) => Number(b.s === 'running') - Number(a.s === 'running')), soon = all.filter((x) => x.s === 'soon').reverse(), past = all.filter((x) => x.e.attempts.some((a) => a.done) || x.s === 'missed')
  const tab = tabOf(sp.tab, ['open', 'soon', 'results'])
  const kinds = KINDS.filter((k) => past.some((x) => x.e.kind === k)), kind = kinds.find((k) => k === sp.kind)
  const cards = (list: { e: E }[], empty: string) => list.length ? <ul className="grid gap-4 md:grid-cols-2">{list.map(({ e }) => <ExamCard key={e.id} e={e} />)}</ul> : <div className="card"><Empty>{empty}</Empty></div>
  return (
    <Page title="Exams" sub="Chapter, cumulative, subject and full exams. The quizzes of each lesson are on the lesson page.">
      <Tabs base="/exams" now={tab} items={[{ key: 'open', label: 'Open now', count: now.length }, { key: 'soon', label: 'Coming up', count: soon.length }, { key: 'results', label: 'Results', count: past.length }]} />
      {tab === 'open' && cards(now, 'No exam is open right now. New ones open as chapters are finished.')}
      {tab === 'soon' && cards(soon, 'Nothing is scheduled yet. Dates appear here and in your calendar.')}
      {tab === 'results' && <>{kinds.length > 1 && <nav aria-label="Exam type" className="flex flex-wrap gap-2">{[undefined, ...kinds].map((k) => <Link key={k ?? 'all'} href={`/exams?tab=results${k ? `&kind=${k}` : ''}`} aria-current={k === kind ? 'true' : undefined} className={`btn btn-sm ${k === kind ? '' : 'btn-line'}`}>{k ? KIND_NAME[k] : 'All types'}</Link>)}</nav>}
        <div className="card"><Table head={['Exam', 'First attempt', 'Second attempt', 'Date']} empty="Your results appear here after your first exam.">{past.filter((x) => !kind || x.e.kind === kind).map(({ e, s }) => <tr key={e.id}><td className="min-w-44"><b className="font-medium">{e.title}</b><br /><span className="text-soft">{KIND_NAME[e.kind]}{e.subject && `, ${e.subject}`}</span></td>
          {[1, 2].map((n) => { const a = e.attempts.find((x) => x.number === n && x.done); return <td key={n}>{a ? <span className="flex flex-wrap items-center gap-x-3 gap-y-1"><Score value={a.score!} max={a.max!} /><Link className="link" href={`/attempts/${a.id}/result`}>Review</Link></span> : n === 1 && s === 'missed' ? <Tag>Missed</Tag> : <span className="text-soft">-</span>}</td> })}
          <td className="whitespace-nowrap">{e.attempts[0]?.at ? dateTime(new Date(e.attempts[0].at)) : e.closes_at ? dateTime(e.closes_at) : '-'}</td></tr>)}</Table></div></>}
    </Page>
  )
}
