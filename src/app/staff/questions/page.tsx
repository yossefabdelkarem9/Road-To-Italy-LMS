import { renderText } from '@/lib/math'
import Form from 'next/form'
import Link from 'next/link'
import { Fold, Input, Page, Section, Select, Table, Tag } from '@/components/ui'
import { cohortContext } from '@/lib/staff'
import { lessonCoverage, searchQuestions, TARGET } from '@/modules/bank'

export const metadata = { title: 'بنك الأسئلة' }
export default async function Questions({ searchParams }: PageProps<'/staff/questions'>) {
  await cohortContext('staff')
  const sp = await searchParams
  const q = typeof sp.q === 'string' ? sp.q.trim() : ''
  const lesson = Number(sp.lesson) || undefined
  const pool = sp.pool === 'practice' || sp.pool === 'full_exam' ? sp.pool : undefined
  const [cover, rows] = await Promise.all([lessonCoverage(), searchQuestions({ q, lessonId: lesson, pool })])
  const cell = (n: number, t: number) => <Tag tone={n >= t ? 'green' : n >= t * (2 / 3) ? 'amber' : 'red'}>{n} من {t}</Tag>
  return <Page title="بنك الأسئلة" actions={<Link className="btn" href="/staff/questions/import">ارفع ملف إكسل</Link>}>
    <Section title="الأسئلة"><Form action="/staff/questions" className="flex flex-wrap items-end gap-3"><Input label="كود أو كلمة" name="q" type="search" dir="auto" defaultValue={q} /><Select label="الدرس" name="lesson" defaultValue={lesson ?? ''}><option value="">الكل</option>{cover.map((l) => <option key={l.id} value={l.id}>{l.code} {l.title}</option>)}</Select><Select label="البنك" name="pool" defaultValue={pool ?? ''}><option value="">الكل</option><option value="practice">التدريب</option><option value="full_exam">محجوز للشامل</option></Select><button className="btn btn-line">دور</button></Form>
      <Table head={['الكود', 'السؤال', 'الدرس', '']} empty="مفيش أسئلة بالمواصفات دي.">{rows.map((r) => <tr key={r.id}><td><Link className="link num whitespace-nowrap" dir="ltr" href={`/staff/questions/${r.id}`}>{r.code}</Link></td><td className="max-w-80"><span className="question line-clamp-2" dangerouslySetInnerHTML={{ __html: renderText(r.stem) }} /></td><td>{r.lesson}</td><td><Tag tone={r.pool === 'full_exam' ? 'dark' : 'gray'}>{r.pool === 'full_exam' ? 'شامل' : r.level === 'easy' ? 'سهل' : 'صعب'}</Tag></td></tr>)}</Table>{rows.length === 50 && <p className="text-sm text-soft">أول 50 نتيجة. ضيّق البحث عشان تشوف الباقي.</p>}</Section>
    <Section title="تغطية الدروس" note={`المستهدف لكل درس ${TARGET.easy} سهل و${TARGET.hard} صعب، عشان المحاولة التانية يبقى فيها جديد.`}><Fold title={`${cover.length} درس`} open><Table head={['الدرس', 'سهل', 'صعب', 'محجوز للشامل']} empty="ضيف الدروس من المنهج الأول.">{cover.map((l) => <tr key={l.id}><td>{l.title}<br /><span className="text-soft">{l.subject} <bdi dir="ltr">{l.code}</bdi></span></td><td>{cell(l.easy, TARGET.easy)}</td><td>{cell(l.hard, TARGET.hard)}</td><td className="num">{l.full}</td></tr>)}</Table></Fold></Section></Page>
}
