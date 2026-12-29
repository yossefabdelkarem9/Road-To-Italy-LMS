import Link from 'next/link'
import { subjectAction, subjectTeacherAction } from '@/app/actions/staff'
import { ActionForm } from '@/components/action-form'
import { Area, Fold, Input, Page, Section, Select } from '@/components/ui'
import { courseInfo } from '@/lib/courses'
import { cohortContext } from '@/lib/staff'
import { listSubjects } from '@/modules/curriculum'
import { subjectOptions } from '@/modules/enrollment'
import { listMembers } from '@/modules/students'

export const metadata = { title: 'المنهج' }
const SECTION = { reading: 'قراءة ومعلومات', logic: 'منطق', biology: 'أحياء', chemistry: 'كيميا', physics_math: 'فيزيا ورياضة' }
const Fields = ({ s }: { s?: { code: string; name_ar: string; section: string | null; summary: string | null; outcomes: string | null } }) => <><Input label="الاسم" name="name" defaultValue={s?.name_ar} required /><Input label="الكود" name="code" dir="ltr" defaultValue={s?.code} hint="زي BIO، وبيتكتب في الإكسل" required /><Select label="القسم في الشامل" name="section" defaultValue={s?.section ?? ''}><option value="">مش داخلة في الشامل</option>{Object.entries(SECTION).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select><Area label="وصف الكورس (اختياري)" hint="بيظهر للطلبة قبل التسجيل. فاضي = الوصف الجاهز" name="summary" rows={3} maxLength={400} defaultValue={s?.summary ?? ''} placeholder={courseInfo({ section: s?.section ?? null }).summary} /><Area label="هتتعلم إيه (اختياري)" hint="كل نقطة في سطر" name="outcomes" rows={4} maxLength={1500} defaultValue={s?.outcomes ?? ''} placeholder={courseInfo({ section: s?.section ?? null }).outcomes.join('\n')} /></>
export default async function Curriculum() {
  const { cohort } = await cohortContext('staff')
  const [subjects, options, members] = await Promise.all([listSubjects(), subjectOptions(cohort.id), listMembers(cohort.id)])
  const teachers = members.filter((m) => m.role === 'teacher' && !m.disabled_at)
  return <Page title="المنهج والملفات" sub="ادخل على المادة عشان تضيف الشابترات والدروس وملفات المذاكرة.">
    <div className="grid items-start gap-4 lg:grid-cols-2 [&>*]:min-w-0">{subjects.map((s) => { const mine = options.find((o) => o.id === s.id)?.teachers ?? []; const free = teachers.filter((t) => !mine.some((m) => m.id === t.id)); return <Section key={s.id} title={s.name_ar} note={s.section ? `في الشامل: ${SECTION[s.section as keyof typeof SECTION]}` : 'مش داخلة في الشامل'}>
      <Link className="btn btn-line w-fit" href={`/staff/curriculum/${s.id}`}>الدروس والملفات</Link>
      <ul className="grid gap-2">{mine.length === 0 && <li className="text-rosso">من غير مدرس، فمش هتظهر في التسجيل</li>}{mine.map((t) => <li key={t.id} className="flex items-center justify-between gap-3"><span>{t.full_name}</span><ActionForm action={subjectTeacherAction} submit="شيل" button="btn btn-line btn-sm" hidden={{ subject: s.id, teacher: t.id, on: 0 }} /></li>)}</ul>
      {free.length > 0 && <Fold title="ضيف مدرس"><ActionForm action={subjectTeacherAction} submit="ضيف" button="btn btn-line btn-sm" hidden={{ subject: s.id, on: 1 }}><Select label="المدرس" name="teacher">{free.map((t) => <option key={t.id} value={t.id}>{t.full_name}</option>)}</Select></ActionForm></Fold>}
      <Fold title="عدّل المادة"><ActionForm action={subjectAction} submit="احفظ" hidden={{ id: s.id }}><Fields s={s} /></ActionForm></Fold></Section> })}</div>
    <Section title="مادة جديدة"><ActionForm action={subjectAction} submit="ضيف المادة" reset className="grid gap-4 sm:grid-cols-3"><Fields /></ActionForm></Section></Page>
}
