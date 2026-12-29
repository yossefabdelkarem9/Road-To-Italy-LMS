import { z } from 'zod'
import { api } from '@/lib/api'
import { invalid } from '@/lib/errors'
import { act, feed, send, setChat } from '@/modules/chat'

const Body = z.union([
  z.object({ body: z.string().max(2000), replyTo: z.int().positive().nullable() }),
  z.object({ act: z.enum(['like', 'pin', 'remove', 'mute']), message: z.int().positive() }),
  z.object({ on: z.boolean() }),
])

export const GET = api((user, id, req) => feed(id, user, Math.max(0, Number(new URL(req.url).searchParams.get('after')) || 0)))

export const POST = api(async (user, id, req) => {
  const b = Body.safeParse(await req.json().catch(() => null))
  if (!b.success) throw invalid('The message is not valid.')
  if ('body' in b.data) return send(id, user, b.data.body, b.data.replyTo)
  if ('act' in b.data) return act(id, b.data.message, user, b.data.act)
  return setChat(id, user, b.data.on)
})
