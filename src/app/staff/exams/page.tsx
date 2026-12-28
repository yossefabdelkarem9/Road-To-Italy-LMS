import Link from 'next/link'
import { scheduleExamAction } from '@/app/actions/staff'
import { ActionForm } from '@/components/action-form'
import { Input, Page, Section, Select, Table, Tag } from '@/components/ui'
import { sql } from '@/lib/db'
import { dateTime } from '@/lib/format'
import { cohortContext } from '@/lib/staff'
import { listSubjects } from '@/modules/curriculum'
import { FULL_SECTIONS, KIND_AR, type Exam } from '@/modules/exams/catalog'

export const metadata = { title: 'الامتحانات' }
export default async function Exams() {
  const { cohort } = await cohortContext('staff')
  const [subjects, exams, pool] = await Promise.all([listSubjects(),
    sql<(Exam & { subject: string | null; taken: number })[]>`SELECT e.*, s.name_ar AS subject, (SELECT count(DISTINCT student_id)::int FROM attempts a WHERE a.exam_id = e.id) AS taken FROM exams e LEFT JOIN subjects s ON s.id = e.subject_id WHERE e.cohort_id = ${cohort.id} ORDER BY e.kind IN ('subject', 'full') DESC, e.opens_at DESC NULLS LAST, e.id DESC LIMIT 200`,
    sql<{ section: string; n: number }[]>`SELECT s.section, count(*)::int AS n FROM questions q JOIN lessons l ON l.id = q.lesson_id JOIN chapters c ON c.id = l.chapter_id JOIN subjects s ON s.id = c.subject_id WHERE q.pool = 'full_exam' AND q.retired_at IS NULL AND NOT EXISTS (SELECT 1 FROM full_exam_questions f JOIN questions o ON o.id = f.question_id WHERE o.code = q.code) GROUP BY 1`])
  return <Page title="الامتحانات" sub="البسيط والصعب والتراكمي والشابتر والمراجعة بيتعملوا لوحدهم. هنا بتحدد مواعيد المادة والشامل.">
    <Section title="أسئلة الشامل الفاضلة" note="كل شامل بياخد أسئلة عمرها ما ظهرت قبل كده."><ul className="grid gap-2 sm:grid-cols-5">{FULL_SECTIONS.map((s) => { const n = pool.find((p) => p.section === s.section)?.n ?? 0; return <li key={s.section} className="rounded-lg border border-line p-3"><span className="text-sm text-soft">{s.name}</span><p className="num text-lg font-semibold">{n}</p><Tag tone={n >= s.count * 2 ? 'green' : n >= s.count ? 'amber' : 'red'}>تكفي {Math.floor(n / s.count)}</Tag></li> })}</ul></Section>
    <Section title="ميعاد جديد"><ActionForm action={scheduleExamAction} submit="ضيف" className="grid gap-4 sm:grid-cols-2"><Select label="النوع" name="kind"><option value="full">شامل (60 سؤال)</option><option value="subject">مادة</option></Select><Select label="المادة" hint="لامتحان المادة بس" name="subject"><option value="">-</option>{subjects.map((s) => <option key={s.id} value={s.id}>{s.name_ar}</option>)}</Select><Input label="الاسم" name="title" placeholder="الشامل" required /><span className="hidden sm:block" /><Input label="بيفتح" name="opens_at" type="datetime-local" required /><Input label="آخر ميعاد للبداية" name="closes_at" type="datetime-local" required /><Input label="كرره كام مرة" name="repeat" type="number" min={1} max={20} defaultValue={1} required /><Select label="كل قد إيه" name="every"><option value="14">أسبوعين</option><option value="7">أسبوع</option></Select></ActionForm></Section>
    <div className="card"><Table head={['الامتحان', 'النوع', 'بيفتح', 'طلبة', '']} empty="لسه مفيش امتحانات.">{exams.map((e) => <tr key={e.id}><td><Link className="link" href={`/staff/exams/${e.id}`}>{e.title}</Link></td><td>{KIND_AR[e.kind]}{e.subject && ` · ${e.subject}`}</td><td className="whitespace-nowrap">{e.opens_at ? dateTime(e.opens_at) : 'مع الدرس'}</td><td className="num">{e.taken}</td><td>{!e.published_at && <Tag tone="amber">مسودة</Tag>}</td></tr>)}</Table></div></Page>
}
