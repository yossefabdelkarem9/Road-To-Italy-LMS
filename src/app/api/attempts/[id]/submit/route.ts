import { api } from '@/lib/api'
import { submitAttempt } from '@/modules/exams/attempts'

export const POST = api((user, id) => submitAttempt(user.id, id))
