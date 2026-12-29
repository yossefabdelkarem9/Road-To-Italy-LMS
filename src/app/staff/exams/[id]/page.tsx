import { notFound } from 'next/navigation'
import * as A from '@/app/actions/staff'
import { ActionForm } from '@/components/action-form'
import { Fold, Html, Input, Page, Section, Score, Table, Tag } from '@/components/ui'
import { sql } from '@/lib/db'
import { dateTime, duration } from '@/lib/format'
import { renderText } from '@/lib/math'
import { requireRole } from '@/lib/session'
import { getExam, KIND_NAME } from '@/modules/exams/catalog'

export default async function ExamPage({ params }: PageProps<'/staff/exams/[id]'>) {
  await requireRole('staff')
  const e = await getExam(Number((await params).id) || 0)
  if (!e) notFound()
  const [form, attempts] = await Promise.all([
    sql<{ position: number; code: string; stem: string; subject: string; answer: string }[]>`SELECT f.position, q.code, q.stem, s.name AS subject, (SELECT body FROM question_options o WHERE o.question_id = q.id AND is_correct) AS answer FROM full_exam_questions f JOIN questions q ON q.id = f.question_id JOIN lessons l ON l.id = q.lesson_id JOIN chapters c ON c.id = l.chapter_id JOIN subjects s ON s.id = c.subject_id WHERE f.exam_id = ${e.id} ORDER BY 1`,
    sql<{ id: number; student: string; number: number; status: string; score: number | null; max: number | null; started_at: Date }[]>`SELECT a.id, u.full_name AS student, a.number, a.status, a.score_tenths AS score, a.max_tenths AS max, a.started_at FROM attempts a JOIN users u ON u.id = a.student_id WHERE a.exam_id = ${e.id} ORDER BY a.status = 'in_progress' DESC, a.score_tenths DESC NULLS LAST`])
  const running = attempts.filter((a) => a.status === 'in_progress').length
  return <Page title={e.title} sub={`${KIND_NAME[e.kind]}, ${e.question_count} questions, ${duration(e.duration_seconds)}${e.opens_at ? `, from ${dateTime(e.opens_at)} to ${dateTime(e.closes_at)}` : ''}`} actions={!e.published_at && <Tag tone="amber">Draft, hidden from students</Tag>}>
    {!e.published_at && <Section title="Paper" note="Generate the paper, review the questions below, then publish it."><div className="flex flex-wrap gap-3"><ActionForm action={A.generateFullAction} submit={form.length ? 'Generate again' : 'Generate paper'} button={form.length ? 'btn btn-line' : 'btn'} hidden={{ id: e.id }} />{form.length > 0 && <ActionForm action={A.publishFullAction} submit="Publish" hidden={{ id: e.id }} confirm="You cannot change the paper after publishing. Are you sure?" />}</div></Section>}
    {running > 0 && <Section title={`${running} students are taking it now`}><Fold title="Extend for everyone"><ActionForm action={A.extendAllAction} submit="Extend all running attempts" hidden={{ id: e.id }}><Input label="Extra minutes" name="minutes" type="number" min={1} max={180} required /><Input label="Reason" name="reason" required /></ActionForm></Fold></Section>}
    <Section title="Results"><Table head={['Student', 'Attempt', 'Score', 'Started']} empty="Nobody has started yet.">{attempts.map((a) => <tr key={a.id}><td>{a.student}</td><td className="num">{a.number}</td><td>{a.score === null ? <Tag tone="red">In progress</Tag> : <Score value={a.score} max={a.max!} />}</td><td className="whitespace-nowrap">{dateTime(a.started_at)}</td></tr>)}</Table></Section>
    {form.length > 0 && <Section title="Paper questions"><Fold title={`${form.length} questions`} open={!e.published_at}><ol className="divide-y divide-line">{form.map((q) => <li key={q.position} className="grid gap-1 py-3"><p className="text-sm text-soft"><b className="num">{q.position}</b>, {q.subject}, <bdi>{q.code}</bdi></p><Html html={renderText(q.stem)} /><Html html={'✓ ' + renderText(q.answer)} className="text-azure" /></li>)}</ol></Fold></Section>}
    {(e.kind === 'full' || e.kind === 'subject') && attempts.length === 0 && <Fold title="Delete exam"><ActionForm action={A.deleteExamAction} submit="Delete" button="btn btn-red" hidden={{ id: e.id }} confirm="Are you sure?" /></Fold>}</Page>
}
