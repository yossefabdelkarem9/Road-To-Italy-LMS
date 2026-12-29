'use server'
import { read, run, type ActionState } from '@/lib/action'
import { saveImage } from '@/lib/storage'
import { changeTeacher, openEnrollment } from '@/modules/enrollment'
import { declineRetry, markStudied } from '@/modules/exams/attempts'
import { deleteNote, saveNote, seconds } from '@/modules/notes'
import { ask } from '@/modules/qa'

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
