import Link from 'next/link'
import { scheduleExamAction } from '@/app/actions/staff'
import { ActionForm } from '@/components/action-form'
import { Input, Page, Pager, Section, Select, Table, tabOf, Tabs, Tag } from '@/components/ui'
import { sql } from '@/lib/db'
import { dateTime } from '@/lib/format'
import { cohortContext } from '@/lib/staff'
import { listSubjects } from '@/modules/curriculum'
import { FULL_SECTIONS, KIND_NAME, type Exam, type Kind } from '@/modules/exams/catalog'

export const metadata = { title: 'Exams' }
const GROUPS: Record<string, Kind[]> = { scheduled: ['subject', 'full'], chapters: ['chapter', 'checkpoint'], lessons: ['simple', 'hard', 'cumulative'], daily: ['daily_review'] }
const SIZE = 30
export default async function Exams({ searchParams }: PageProps<'/staff/exams'>) {
  const { cohort } = await cohortContext('staff')
  const sp = await searchParams
  const tab = tabOf(sp.tab, ['scheduled', 'chapters', 'lessons', 'daily', 'schedule'])
  const page = Math.max(1, Number(sp.page) || 1)
  const [subjects, exams, pool] = await Promise.all([listSubjects(),
    sql<(Exam & { subject: string | null; taken: number; total: number })[]>`SELECT e.*, s.name AS subject, count(*) OVER ()::int AS total, (SELECT count(DISTINCT student_id)::int FROM attempts a WHERE a.exam_id = e.id) AS taken FROM exams e LEFT JOIN lessons l ON l.id = e.lesson_id LEFT JOIN chapters c ON c.id = coalesce(e.chapter_id, l.chapter_id) LEFT JOIN subjects s ON s.id = coalesce(e.subject_id, c.subject_id)
      WHERE e.cohort_id = ${cohort.id} AND e.kind::text IN ${sql(GROUPS[tab] ?? GROUPS.scheduled)} ORDER BY e.opens_at DESC NULLS LAST, e.id DESC LIMIT ${SIZE} OFFSET ${(page - 1) * SIZE}`,
    sql<{ section: string; n: number }[]>`SELECT s.section, count(*)::int AS n FROM questions q JOIN lessons l ON l.id = q.lesson_id JOIN chapters c ON c.id = l.chapter_id JOIN subjects s ON s.id = c.subject_id WHERE q.pool = 'full_exam' AND q.retired_at IS NULL AND NOT EXISTS (SELECT 1 FROM full_exam_questions f JOIN questions o ON o.id = f.question_id WHERE o.code = q.code) GROUP BY 1`])
  return <Page title="Exams" sub="Lesson quizzes, chapter exams, cumulative exams and the daily review are created automatically. Here you schedule subject exams and full mocks.">
    <Tabs base="/staff/exams" now={tab} items={[{ key: 'scheduled', label: 'Subject and full mocks' }, { key: 'chapters', label: 'Chapter and cumulative' }, { key: 'lessons', label: 'Lesson quizzes' }, { key: 'daily', label: 'Daily review' }, { key: 'schedule', label: 'Schedule' }]} />
    {tab === 'schedule' && <><Section title="Unused full-mock questions" note="Every full mock takes questions that have never appeared before."><ul className="grid gap-2 sm:grid-cols-5">{FULL_SECTIONS.map((s) => { const n = pool.find((p) => p.section === s.section)?.n ?? 0; return <li key={s.section} className="rounded-lg border border-line p-3"><span className="text-sm text-soft">{s.name}</span><p className="num text-lg font-semibold">{n}</p><Tag tone={n >= s.count * 2 ? 'green' : n >= s.count ? 'amber' : 'red'}>Enough for {Math.floor(n / s.count)}</Tag></li> })}</ul></Section>
    <Section title="Schedule an exam"><ActionForm action={scheduleExamAction} submit="Add" className="grid gap-4 sm:grid-cols-2"><Select label="Type" name="kind"><option value="full">Full mock (60 questions)</option><option value="subject">Subject</option></Select><Select label="Subject" hint="For a subject exam only" name="subject"><option value="">-</option>{subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select><Input label="Name" name="title" placeholder="Full mock" required /><span className="hidden sm:block" /><Input label="Opens" name="opens_at" type="datetime-local" required /><Input label="Last time to start" name="closes_at" type="datetime-local" required /><Input label="Repeat how many times" name="repeat" type="number" min={1} max={20} defaultValue={1} required /><Select label="How often" name="every"><option value="14">Two weeks</option><option value="7">One week</option></Select></ActionForm></Section></>}
    {tab !== 'schedule' && <><div className="card"><Table head={['Exam', 'Type', 'Opens', 'Students', '']} empty="No exams yet.">{exams.map((e) => <tr key={e.id}><td><Link className="link" href={`/staff/exams/${e.id}`}>{e.title}</Link></td><td>{KIND_NAME[e.kind]}{e.subject && `, ${e.subject}`}</td><td className="whitespace-nowrap">{e.opens_at ? dateTime(e.opens_at) : 'With the lesson'}</td><td className="num">{e.taken}</td><td>{!e.published_at && <Tag tone="amber">Draft</Tag>}</td></tr>)}</Table></div><Pager base={`/staff/exams${tab === 'scheduled' ? '' : `?tab=${tab}`}`} page={page} pages={Math.ceil((exams[0]?.total ?? 0) / SIZE)} /></>}</Page>
}
