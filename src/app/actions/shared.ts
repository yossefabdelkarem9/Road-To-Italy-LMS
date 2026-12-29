'use server'
import { redirect } from 'next/navigation'
import { after } from 'next/server'
import { failure, read, run, type ActionState } from '@/lib/action'
import { invalid } from '@/lib/errors'
import { saveImage } from '@/lib/storage'
import * as N from '@/modules/announcements'
import { changeEmail, changePassword, requestReset, saveProfile } from '@/modules/auth'
import { currentCohort } from '@/modules/enrollment'
import { hideGuide } from '@/modules/onboarding'
import { hide, reply } from '@/modules/qa'
import * as H from '@/modules/support'

const ALL = ['student', 'teacher', 'staff'] as const

export async function replyAction(_: ActionState, form: FormData) {
  return run(['teacher', 'staff'], async (u) => {
    const f = read(form)
    await reply(f.id('question'), u, f.opt('body', 8000) ?? '', await saveImage(form, 'image'))
    return 'Reply sent'
  })
}
export async function hideAction(_: ActionState, form: FormData) {
  return run(['staff'], async (u) => {
    const f = read(form)
    await hide({ question: f.optId('question') ?? undefined, reply: f.optId('reply') ?? undefined }, f.str('reason', 'the reason'), u.id)
  })
}

// ===== الإعلانات =====
export async function announceAction(_: ActionState, form: FormData) {
  return run(['teacher', 'staff'], async (u) => {
    const f = read(form)
    await N.publish({ cohort_id: (await currentCohort()).id, subject_id: f.optId('subject'), title: f.str('title', 'a title', 120), body: f.str('body', 'the announcement', 4000), pinned: f.on('pinned') }, u)
    return 'Announcement published'
  })
}
export async function pinAnnouncementAction(_: ActionState, form: FormData) {
  return run(['teacher', 'staff'], async (u) => { const f = read(form); await N.setPinned(f.id('id'), f.on('on'), u); return f.on('on') ? 'Pinned' : 'Unpinned' })
}
export async function removeAnnouncementAction(_: ActionState, form: FormData) {
  return run(['teacher', 'staff'], (u) => N.remove(read(form).id('id'), u))
}

// ===== الحساب =====
export async function passwordAction(_: ActionState, form: FormData) {
  return run([...ALL], async (u) => {
    if (form.get('password') !== form.get('again')) throw invalid('The two passwords do not match.')
    await changePassword(u, String(form.get('current') ?? ''), String(form.get('password') ?? ''))
    return 'Password changed. Your other devices were logged out'
  })
}
export async function emailAction(_: ActionState, form: FormData) {
  return run([...ALL], async (u) => {
    const email = read(form).email('email')
    if (!email) throw invalid('Enter your email.')
    await changeEmail(u.id, email, String(form.get('current') ?? ''))
    return 'Email changed. Use it the next time you log in'
  })
}
export async function profileAction(_: ActionState, form: FormData) {
  return run(['teacher'], async (u) => { const f = read(form); await saveProfile(u.id, f.opt('headline', 80), f.opt('bio', 1200)); return 'Profile saved' })
}
/** من غير دخول. الشغل بعد الرد عشان وقت الرد مايقولش الإيميل موجود ولا لأ */
export async function forgotAction(_: ActionState, form: FormData): Promise<ActionState> {
  try {
    const email = read(form).email('email')
    if (!email) throw invalid('Enter your email.')
    after(() => requestReset(email).catch(console.error))
    return { ok: 'If an account uses this email, a link is on its way. It works for 24 hours.' }
  } catch (e) { return failure(e) }
}

// ===== المساعدة والدعم =====
export async function newTicketAction(_: ActionState, form: FormData) {
  return run(['student', 'teacher'], async (u) => {
    const f = read(form)
    const id = await H.openTicket(u, { category: f.one('category', Object.keys(H.CATEGORY) as H.Category[]), subject: f.str('subject', 'a title', 120), body: f.str('body', 'what happened', 4000), image: await saveImage(form, 'image') })
    redirect(`/support/${id}`)
  })
}
export async function ticketReplyAction(_: ActionState, form: FormData) {
  return run([...ALL], async (u) => { const f = read(form); await H.replyTicket(f.id('id'), u, f.str('body', 'your message', 4000), await saveImage(form, 'image')); return 'Sent' })
}
export async function closeTicketAction(_: ActionState, form: FormData) {
  return run([...ALL], async (u) => { await H.closeTicket(read(form).id('id'), u); return 'Request closed' })
}
export async function hideGuideAction() {
  await run([...ALL], async (u) => { await hideGuide(u.id) })
}
