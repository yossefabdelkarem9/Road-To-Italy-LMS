import { sessionAction } from '@/app/actions/staff'
import { cairoInput } from '@/lib/format'
import { sql } from '@/lib/db'
import type { Session } from '@/modules/sessions'
import { ActionForm } from './action-form'
import { Input, Select } from './ui'

export async function SessionForm({ cohortId, s }: { cohortId: number; s?: Session }) {
  const [lessons, teachers] = await Promise.all([
    sql<{ id: number; code: string; title: string; subject: string }[]>`SELECT l.id, l.code, l.title, s.name AS subject FROM lessons l JOIN chapters c ON c.id = l.chapter_id JOIN subjects s ON s.id = c.subject_id ORDER BY s.sort, c.sort, l.sort`,
    sql<{ id: number; full_name: string; subjects: string }[]>`SELECT u.id, u.full_name, string_agg(s.name, ', ') AS subjects FROM subject_teachers t JOIN users u ON u.id = t.teacher_id JOIN subjects s ON s.id = t.subject_id WHERE t.cohort_id = ${cohortId} GROUP BY u.id ORDER BY min(s.sort)`,
  ])
  return (
    <ActionForm action={sessionAction} submit={s ? 'Save' : 'Add class'} className="grid gap-4 sm:grid-cols-2" hidden={s ? { id: s.id, lesson: s.lesson_id, teacher: s.teacher_id } : {}}>
      {!s && <><Select label="Lesson" name="lesson" required>{[...Map.groupBy(lessons, (l) => l.subject)].map(([sub, list]) => <optgroup key={sub} label={sub}>{list.map((l) => <option key={l.id} value={l.id}>{l.code} {l.title}</option>)}</optgroup>)}</Select>
        <Select label="Teacher" name="teacher" required>{teachers.map((t) => <option key={t.id} value={t.id}>{t.full_name} ({t.subjects})</option>)}</Select></>}
      <Input label="Start (Cairo time)" name="start" type="datetime-local" defaultValue={cairoInput(s?.scheduled_start ?? null)} required />
      <Input label="Duration in minutes" name="minutes" type="number" min={15} max={480} defaultValue={s ? Math.round((s.scheduled_end.getTime() - s.scheduled_start.getTime()) / 60000) : 120} required />
      <Input label="YouTube link" hint="Unlisted stream. You can add it later" name="youtube" defaultValue={s?.youtube_id ? `https://youtu.be/${s.youtube_id}` : ''} />
    </ActionForm>
  )
}
