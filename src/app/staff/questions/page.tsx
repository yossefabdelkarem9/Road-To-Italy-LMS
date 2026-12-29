import { renderText } from '@/lib/math'
import Form from 'next/form'
import Link from 'next/link'
import { Input, Page, Pager, Section, Select, Table, tabOf, Tabs, Tag } from '@/components/ui'
import { cohortContext } from '@/lib/staff'
import { lessonCoverage, searchQuestions, TARGET } from '@/modules/bank'

export const metadata = { title: 'Question bank' }
const SIZE = 25
export default async function Questions({ searchParams }: PageProps<'/staff/questions'>) {
  await cohortContext('staff')
  const sp = await searchParams
  const q = typeof sp.q === 'string' ? sp.q.trim() : ''
  const lesson = Number(sp.lesson) || undefined
  const pool = sp.pool === 'practice' || sp.pool === 'full_exam' ? sp.pool : undefined
  const tab = tabOf(sp.tab, ['questions', 'coverage']), page = Math.max(1, Number(sp.page) || 1)
  const [cover, rows] = await Promise.all([lessonCoverage(), searchQuestions({ q, lessonId: lesson, pool }, SIZE, (page - 1) * SIZE)])
  const cell = (n: number, t: number) => <Tag tone={n >= t ? 'green' : n >= t * (2 / 3) ? 'amber' : 'red'}>{n} of {t}</Tag>
  return <Page title="Question bank" actions={<Link className="btn" href="/staff/questions/import">Upload Excel</Link>}>
    <Tabs base="/staff/questions" now={tab} items={[{ key: 'questions', label: 'Questions' }, { key: 'coverage', label: 'Lesson coverage', count: cover.filter((l) => l.easy < TARGET.easy || l.hard < TARGET.hard).length }]} />
    {tab === 'questions' && <Section title={`${rows[0]?.total ?? 0} questions`}><Form action="/staff/questions" className="flex flex-wrap items-end gap-3"><Input label="Code or word" name="q" type="search" dir="auto" defaultValue={q} /><Select label="Lesson" name="lesson" defaultValue={lesson ?? ''}><option value="">All</option>{cover.map((l) => <option key={l.id} value={l.id}>{l.code} {l.title}</option>)}</Select><Select label="Bank" name="pool" defaultValue={pool ?? ''}><option value="">All</option><option value="practice">Practice</option><option value="full_exam">Reserved for full mocks</option></Select><button className="btn btn-line">Search</button></Form>
      <Table head={['Code', 'Question', 'Lesson', '']} empty="No questions match.">{rows.map((r) => <tr key={r.id}><td><Link className="link num whitespace-nowrap" href={`/staff/questions/${r.id}`}>{r.code}</Link></td><td className="max-w-80"><span className="question line-clamp-2" dangerouslySetInnerHTML={{ __html: renderText(r.stem) }} /></td><td>{r.lesson}</td><td><Tag tone={r.pool === 'full_exam' ? 'dark' : 'gray'}>{r.pool === 'full_exam' ? 'Full mock' : r.level === 'easy' ? 'Easy' : 'Hard'}</Tag></td></tr>)}</Table><Pager base={`/staff/questions?${new URLSearchParams({ ...(q && { q }), ...(lesson && { lesson: String(lesson) }), ...(pool && { pool }) })}`} page={page} pages={Math.ceil((rows[0]?.total ?? 0) / SIZE)} /></Section>}
    {tab === 'coverage' && <Section title="Lesson coverage" note={`The target per lesson is ${TARGET.easy} easy and ${TARGET.hard} hard, so the second attempt has new questions.`}><Table head={['Lesson', 'Easy', 'Hard', 'Reserved for full mocks']} empty="Add lessons from the curriculum first.">{cover.map((l) => <tr key={l.id}><td>{l.title}<br /><span className="text-soft">{l.subject} <bdi>{l.code}</bdi></span></td><td>{cell(l.easy, TARGET.easy)}</td><td>{cell(l.hard, TARGET.hard)}</td><td className="num">{l.full}</td></tr>)}</Table></Section>}</Page>
}
