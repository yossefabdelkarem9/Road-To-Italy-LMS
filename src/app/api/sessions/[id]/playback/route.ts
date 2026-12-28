import { api } from '@/lib/api'
import { startPlayback } from '@/modules/sessions'

export const POST = api((user, id) => startPlayback(id, user))
