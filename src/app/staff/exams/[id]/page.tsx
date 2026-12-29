import Link from 'next/link'
import { notFound } from 'next/navigation'
import * as A from '@/app/actions/staff'
import { ActionForm } from '@/components/action-form'
import { Stats } from '@/components/bars'
import { ColumnChart } from '@/components/charts'
import { Download, Fold, Html, Input, Page, Section, Score, Table, tabOf, Tabs, Tag } from '@/components/ui'
import { sql } from '@/lib/db'
import { dateTime, duration, percent } from '@/lib/format'
import { renderText } from '@/lib/math'
import { requireRole } from '@/lib/session'
import { getExam, KIND_NAME } from '@/modules/exams/catalog'
import { examResults, spread } from '@/modules/tracking'

export default async function ExamPage({ params, searchParams }: PageProps<'/staff/exams/[id]'>) {
  await requireRole('staff')
  const e = await getExam(Number((await params).id) || 0)
  if (!e) notFound()
  const [form, res] = await Promise.all([
    sql<{ position: number; code: string; stem: string; subject: string; answer: string }[]>`SELECT f.position, q.code, q.stem, s.name AS subject, (SELECT body FROM question_options o WHERE o.question_id = q.id AND is_correct) AS answer FROM full_exam_questions f JOIN questions q ON q.id = f.question_id JOIN lessons l ON l.id = q.lesson_id JOIN chapters c ON c.id = l.chapter_id JOIN subjects s ON s.id = c.subject_id WHERE f.exam_id = ${e.id} ORDER BY 1`,
    examResults(e.id, e.cohort_id)])
  const attempts = res.rows
  const tab = tabOf((await searchParams).tab, e.published_at ? ['results', 'missing', 'paper'] : ['paper', 'results'])
  const running = attempts.filter((a) => a.status === 'in_progress').length
  return <Page title={e.title} sub={`${KIND_NAME[e.kind]}, ${e.question_count} questions, ${duration(e.duration_seconds)}${e.opens_at ? `, from ${dateTime(e.opens_at)} to ${dateTime(e.closes_at)}` : ''}`} back={{ href: '/staff/exams', label: 'Exams' }} actions={e.published_at ? attempts.length > 0 && <Download href={`/api/export/exam?id=${e.id}`} /> : <Tag tone="amber">Draft, hidden from students</Tag>}>
    {!e.published_at && <Section title="Paper" note="Generate the paper, review the questions below, then publish it."><div className="flex flex-wrap gap-3"><ActionForm action={A.generateFullAction} submit={form.length ? 'Generate again' : 'Generate paper'} button={form.length ? 'btn btn-line' : 'btn'} hidden={{ id: e.id }} />{form.length > 0 && <ActionForm action={A.publishFullAction} submit="Publish" hidden={{ id: e.id }} confirm="You cannot change the paper after publishing. Are you sure?" />}</div></Section>}
    {running > 0 && <Section title={`${running} students are taking it now`}><Fold title="Extend for everyone"><ActionForm action={A.extendAllAction} submit="Extend all running attempts" hidden={{ id: e.id }}><Input label="Extra minutes" name="minutes" type="number" min={1} max={180} required /><Input label="Reason" name="reason" required /></ActionForm></Fold></Section>}
    {e.published_at && <Tabs base={`/staff/exams/${e.id}`} now={tab} items={[{ key: 'results', label: 'Results', count: attempts.length }, { key: 'missing', label: 'Not taken yet', count: res.missing.length }, ...(form.length ? [{ key: 'paper', label: 'Paper' }] : [])]} />}
    {tab === 'results' && e.published_at && <>{res.first.length > 0 && <><Stats items={[{ label: 'Students', value: new Set(attempts.map((a) => a.student_id)).size, note: `${res.missing.length} have not taken it` }, { label: 'Average', value: `${res.average}%`, note: 'First attempts' }, { label: 'Reached 70%', value: res.passed, note: `${percent(res.passed, res.first.length)}% of students` }, { label: 'Highest', value: `${Math.max(...res.first)}%`, note: `Lowest ${Math.min(...res.first)}%` }]} />
      <Section title="Spread of scores" note="Students in each score band, first attempts"><ColumnChart unit="count" head="Students" first="Score" label={`Number of students in each score band. The average is ${res.average}%.`} data={spread(res.first).map((b) => ({ short: `${b.from}%`, full: `${b.from} to ${b.to}%`, value: b.n }))} /></Section></>}
      <Section title="Results"><Table head={['Student', 'Attempt', 'Score', 'Started']} empty="Nobody has started yet.">{attempts.map((a) => <tr key={a.id}><td><Link className="link" href={`/staff/students/${a.student_id}`}>{a.student}</Link></td><td className="num">{a.number}</td><td>{a.score === null ? <Tag tone="red">In progress</Tag> : <Score value={a.score} max={a.max!} />}</td><td className="whitespace-nowrap">{dateTime(a.started_at)}</td></tr>)}</Table></Section></>}
    {tab === 'missing' && <Section title="Not taken yet" note="Active students without an attempt">{res.missing.length === 0 ? <p className="text-soft">Every student has taken it.</p> : <ul className="grid gap-x-6 gap-y-2 sm:grid-cols-2 lg:grid-cols-3">{res.missing.map((m) => <li key={m.id}><Link className="link" href={`/staff/students/${m.id}`}>{m.full_name}</Link></li>)}</ul>}</Section>}
    {tab === 'paper' && form.length > 0 && <Section title={`${form.length} questions`}><ol className="-my-3 divide-y divide-line">{form.map((q) => <li key={q.position} className="grid gap-1 py-3"><p className="text-sm text-soft"><b className="num">{q.position}</b>, {q.subject}, <bdi>{q.code}</bdi></p><Html html={renderText(q.stem)} /><Html html={'✓ ' + renderText(q.answer)} className="text-ok" /></li>)}</ol></Section>}
    {(e.kind === 'full' || e.kind === 'subject') && attempts.length === 0 && <Fold title="Delete exam"><ActionForm action={A.deleteExamAction} submit="Delete" button="btn btn-red" hidden={{ id: e.id }} confirm="Are you sure?" /></Fold>}</Page>
}
