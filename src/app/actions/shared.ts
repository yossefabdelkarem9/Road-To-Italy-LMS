'use server'
import { read, run, type ActionState } from '@/lib/action'
import { saveImage } from '@/lib/storage'
import { hide, reply } from '@/modules/qa'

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
