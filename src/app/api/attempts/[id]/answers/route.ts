import { z } from 'zod'
import { api } from '@/lib/api'
import { invalid } from '@/lib/errors'
import { saveAnswers } from '@/modules/exams/attempts'

const Body = z.object({
  answers: z.array(z.object({
    position: z.int().min(1).max(60), optionId: z.int().positive().nullable(), seq: z.int().positive(),
  })).min(1).max(60),
})

export const PUT = api(async (user, id, req) => {
  const body = Body.safeParse(await req.json().catch(() => null))
  if (!body.success) throw invalid('The answers are not valid.')
  return saveAnswers(user.id, id, body.data.answers)
})
