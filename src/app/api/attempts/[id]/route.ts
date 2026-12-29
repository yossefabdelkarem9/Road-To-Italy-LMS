import { api } from '@/lib/api'
import { AppError } from '@/lib/errors'
import { attemptForRunner } from '@/modules/exams/attempts'

export const GET = api(async (user, id) => {
  const a = await attemptForRunner(user.id, id)
  if (!a) throw new AppError('attempt_finished', 'This attempt has ended.')
  return a
})
