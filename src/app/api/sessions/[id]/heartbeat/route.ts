import { api } from '@/lib/api'
import { sessionHeartbeat } from '@/modules/sessions'

export const POST = api((user, id) => sessionHeartbeat(id, user))
