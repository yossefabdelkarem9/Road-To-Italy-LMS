import Link from 'next/link'
import { ResponseStats } from '@/components/response-stats'
import { Page, Section, Table, Tag } from '@/components/ui'
import { date, dateTime, egp, percent } from '@/lib/format'
import { cohortContext } from '@/lib/staff'
import { responseStats } from '@/modules/qa'
import { attendanceReport, belowPass, latePayments, lateStudents } from '@/modules/reports'

export const metadata = { title: 'المتابعة' }
const S = ({ id, name }: { id: number; name: string }) => <Link className="link" href={`/staff/students/${id}`}>{name}</Link>
export default async function Reports() {
  const { cohort } = await cohortContext('staff')
  const [att, late, below, pay, qa] = await Promise.all([attendanceReport(cohort.id), lateStudents(cohort.id), belowPass(cohort.id), latePayments(cohort.id), responseStats(cohort.id)])
  return <Page title="المتابعة">
    <Section title={`أقل من 70% في شابتر (${below.length})`} note="من المحاولة الأولى بخصم الغلط. الطالب مش بيتمنع من الدروس اللي بعدها."><Table head={['الطالب', 'الشابتر', 'الأولى', 'التانية']} empty="مفيش حد.">{below.map((r, i) => <tr key={i}><td><S id={r.student_id} name={r.full_name} /></td><td>{r.chapter}<br /><span className="text-soft">{r.subject}</span></td><td><Tag tone="red">{r.pct}%</Tag></td><td>{r.retry_pct === null ? '-' : <Tag tone={r.retry_pct >= 70 ? 'green' : 'red'}>{r.retry_pct}%</Tag>}</td></tr>)}</Table></Section>
    <Section title={`متأخرين في الامتحانات (${late.length})`} note="عدى 48 ساعة على حصة مدرسهم وماسلموش"><Table head={['الطالب', 'الدرس', 'ناقص', 'الحصة كانت']} empty="مفيش حد متأخر.">{late.map((r, i) => <tr key={i}><td><S id={r.student_id} name={r.full_name} /></td><td>{r.lesson}<br /><span className="text-soft">{r.subject}</span></td><td>{r.missing}</td><td className="whitespace-nowrap">{dateTime(r.since)}</td></tr>)}</Table></Section>
    <Section title="الحضور" note="حصص المدرس الأساسي بس. الأقل حضورًا الأول."><Table head={['الطالب', 'حضر لايف', 'شاف التسجيل بدالها', 'النسبة']} empty="لسه.">{att.map((r) => { const p = percent(r.attended, r.total); return <tr key={r.student_id}><td><S id={r.student_id} name={r.full_name} /></td><td className="num">{r.attended} من {r.total}</td><td className="num">{r.watched}</td><td>{r.total ? <Tag tone={p >= 70 ? 'green' : 'red'}>{p}%</Tag> : '-'}</td></tr> })}</Table></Section>
    <Section title={`متأخرين في الدفع (${pay.length})`}><Table head={['الطالب', 'الباقي', 'الميعاد', '']} empty="مفيش حد.">{pay.map((r, i) => <tr key={i}><td><S id={r.student_id} name={r.full_name} /></td><td className="num whitespace-nowrap">{egp(r.remaining)}</td><td className="whitespace-nowrap">{date(r.due_on)}</td><td>{r.blocked && <Tag tone="red">الحساب واقف</Tag>}</td></tr>)}</Table></Section>
    <Section title="رد المدرسين على الأسئلة" note={`الميعاد ${cohort.qa_hours} ساعة متواصلة`}><ResponseStats rows={qa} /></Section></Page>
}
