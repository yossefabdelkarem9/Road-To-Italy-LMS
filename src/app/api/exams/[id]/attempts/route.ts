import { api } from '@/lib/api'
import { notFound } from '@/lib/errors'
import { startAttempt } from '@/modules/exams/attempts'

export const POST = api(async (user, id) => {
  if (user.role !== 'student') throw notFound()
  return { id: await startAttempt(user.id, id) }
})
