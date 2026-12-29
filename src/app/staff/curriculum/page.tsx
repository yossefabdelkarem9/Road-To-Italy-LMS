import Link from 'next/link'
import { subjectAction, subjectTeacherAction } from '@/app/actions/staff'
import { ActionForm } from '@/components/action-form'
import { Area, Fold, Input, Page, Section, Select } from '@/components/ui'
import { courseInfo } from '@/lib/courses'
import { cohortContext } from '@/lib/staff'
import { listSubjects } from '@/modules/curriculum'
import { subjectOptions } from '@/modules/enrollment'
import { listMembers } from '@/modules/students'

export const metadata = { title: 'Curriculum' }
const SECTION = { reading: 'Reading and general knowledge', logic: 'Logic', biology: 'Biology', chemistry: 'Chemistry', physics_math: 'Physics and maths' }
const Fields = ({ s }: { s?: { code: string; name: string; section: string | null; summary: string | null; outcomes: string | null } }) => <><Input label="Name" name="name" defaultValue={s?.name} required /><Input label="Code" name="code" defaultValue={s?.code} hint="For example BIO. It is used in the Excel file" required /><Select label="Section in the full mock" name="section" defaultValue={s?.section ?? ''}><option value="">Not in the full mock</option>{Object.entries(SECTION).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select><Area label="Course description (optional)" hint="Students see it before signing up. Empty = the default text" name="summary" rows={3} maxLength={400} defaultValue={s?.summary ?? ''} placeholder={courseInfo({ section: s?.section ?? null }).summary} /><Area label="What you will learn (optional)" hint="One point per line" name="outcomes" rows={4} maxLength={1500} defaultValue={s?.outcomes ?? ''} placeholder={courseInfo({ section: s?.section ?? null }).outcomes.join('\n')} /></>
export default async function Curriculum() {
  const { cohort } = await cohortContext('staff')
  const [subjects, options, members] = await Promise.all([listSubjects(), subjectOptions(cohort.id), listMembers(cohort.id)])
  const teachers = members.filter((m) => m.role === 'teacher' && !m.disabled_at)
  return <Page title="Curriculum and files" sub="Open a subject to add chapters, lessons and study files.">
    <div className="grid items-start gap-4 lg:grid-cols-2 [&>*]:min-w-0">{subjects.map((s) => { const mine = options.find((o) => o.id === s.id)?.teachers ?? []; const free = teachers.filter((t) => !mine.some((m) => m.id === t.id)); return <Section key={s.id} title={s.name} note={s.section ? `In the full mock: ${SECTION[s.section as keyof typeof SECTION]}` : 'Not in the full mock'}>
      <Link className="btn btn-line w-fit" href={`/staff/curriculum/${s.id}`}>Lessons and files</Link>
      <ul className="grid gap-2">{mine.length === 0 && <li className="text-rosso">No teacher, so it will not appear at sign-up</li>}{mine.map((t) => <li key={t.id} className="flex items-center justify-between gap-3"><span>{t.full_name}</span><ActionForm action={subjectTeacherAction} submit="Remove" button="btn btn-line btn-sm" hidden={{ subject: s.id, teacher: t.id, on: 0 }} /></li>)}</ul>
      {free.length > 0 && <Fold title="Add teacher"><ActionForm action={subjectTeacherAction} submit="Add" button="btn btn-line btn-sm" hidden={{ subject: s.id, on: 1 }}><Select label="Teacher" name="teacher">{free.map((t) => <option key={t.id} value={t.id}>{t.full_name}</option>)}</Select></ActionForm></Fold>}
      <Fold title="Edit subject"><ActionForm action={subjectAction} submit="Save" hidden={{ id: s.id }}><Fields s={s} /></ActionForm></Fold></Section> })}</div>
    <div className="card"><Fold title="Add a subject" open={subjects.length === 0}><ActionForm action={subjectAction} submit="Add subject" reset className="grid gap-4 sm:grid-cols-3"><Fields /></ActionForm></Fold></div></Page>
}
