'use server'
import { redirect, unstable_rethrow } from 'next/navigation'
import { failure, read, run, type ActionState } from '@/lib/action'
import { requireRole } from '@/lib/session'
import { saveImage } from '@/lib/storage'
import { setGoal } from '@/modules/activity'
import { issueCertificate } from '@/modules/certificates'
import { changeTeacher, openEnrollment } from '@/modules/enrollment'
import { declineRetry, markStudied } from '@/modules/exams/attempts'
import { deleteNote, saveNote, seconds } from '@/modules/notes'
import { addTask, removeTask, setTaskDone } from '@/modules/plan'
import { ask } from '@/modules/qa'
import { saveReview } from '@/modules/reviews'
import { setSaved } from '@/modules/saved'

export async function askAction(_: ActionState, form: FormData) {
  return run(['student'], async (u) => {
    const f = read(form)
    await openEnrollment(u.id)
    await ask(f.id('session'), u, f.opt('body', 4000) ?? '', await saveImage(form, 'image'))
    return 'Your question reached the teacher'
  })
}
export async function studiedAction(_: ActionState, form: FormData) {
  return run(['student'], async (u) => { await markStudied(u.id, read(form).id('lesson')); return 'The hard quiz is open' })
}
export async function declineAction(_: ActionState, form: FormData) {
  return run(['student'], (u) => declineRetry(u.id, read(form).id('attempt')))
}
export async function changeTeacherAction(_: ActionState, form: FormData) {
  return run(['student'], async (u) => {
    const f = read(form)
    const e = await openEnrollment(u.id)
    await changeTeacher(e.id, f.id('subject'), f.id('teacher'), u)
    return 'Teacher switched'
  })
}
export async function saveNoteAction(_: ActionState, form: FormData) {
  return run(['student'], async (u) => {
    const f = read(form)
    await openEnrollment(u.id)
    await saveNote(u.id, { id: f.optId('id'), lesson: f.id('lesson'), session: f.optId('session'), at: seconds(f.opt('at', 9)), body: f.str('body', 'your note', 4000) })
    return 'Note saved'
  })
}
export async function deleteNoteAction(_: ActionState, form: FormData) {
  return run(['student'], async (u) => { await deleteNote(u.id, read(form).id('id')) })
}
export async function goalAction(_: ActionState, form: FormData) {
  return run(['student'], async (u) => { await setGoal(u.id, read(form).int('goal', 'your goal', 1, 7)); return 'Goal saved' })
}
export async function reviewAction(_: ActionState, form: FormData) {
  return run(['student'], async (u) => {
    const f = read(form)
    await openEnrollment(u.id)
    await saveReview(u.id, f.id('subject'), f.int('stars', 'the rating', 1, 5), f.opt('body', 1000))
    return 'Thank you. Your review is saved'
  })
}
export async function certificateAction(_: ActionState, form: FormData) {
  return run(['student'], async (u) => { redirect(`/certificates/${await issueCertificate(u.id, (await openEnrollment(u.id)).cohort_id, read(form).id('subject'))}`) })
}
export async function saveQuestionAction(_: ActionState, form: FormData) {
  // من غير run عشان تحديث الصفحة كان هيغير أسئلة التدريب وهو لسه بيحل
  try { const u = await requireRole('student'); const f = read(form); await setSaved(u.id, f.str('code', 'the question', 60), f.on('on')); return null } catch (e) { unstable_rethrow(e); return failure(e) }
}

// ===== خطة المذاكرة =====
export async function taskAction(_: ActionState, form: FormData) {
  return run(['student'], async (u) => { const f = read(form); await openEnrollment(u.id); await addTask(u.id, f.str('title', 'the task', 160), f.date('due_on', 'the date')); return 'Task added' })
}
export async function taskDoneAction(_: ActionState, form: FormData) {
  return run(['student'], async (u) => { const f = read(form); await setTaskDone(u.id, f.id('id'), f.on('on')) })
}
export async function removeTaskAction(_: ActionState, form: FormData) {
  return run(['student'], (u) => removeTask(u.id, read(form).id('id')))
}
