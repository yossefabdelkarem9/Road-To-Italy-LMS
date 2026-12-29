import { cache } from 'react'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { userBySession, type Role, type User } from '@/modules/auth'

export const HOME: Record<Role, string> = { student: '/learn', teacher: '/teacher', staff: '/staff' }
const secure = () => (process.env.APP_URL ?? '').startsWith('https://')
const base = () => ({ httpOnly: true, sameSite: 'lax' as const, secure: secure(), path: '/' })

export const getUser = cache(async (): Promise<User | null> => {
  const token = (await cookies()).get('sid')?.value
  return token ? userBySession(token) : null
})

/** للصفحات والـ actions: لو الدور غلط بيرجع لصفحته هو */
export async function requireRole(...roles: Role[]): Promise<User> {
  const user = await getUser()
  if (!user) redirect('/login')
  if (!roles.includes(user.role)) redirect(HOME[user.role])
  return user
}

export async function setLogin(session: string, deviceToken?: string) {
  const jar = await cookies()
  jar.set('sid', session, { ...base(), maxAge: 60 * 86400 })
  if (deviceToken) jar.set('did', deviceToken, { ...base(), maxAge: 365 * 86400 })
}
