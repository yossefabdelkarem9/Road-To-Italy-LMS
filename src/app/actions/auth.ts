'use server'
import { cookies, headers } from 'next/headers'
import { redirect, unstable_rethrow } from 'next/navigation'
import { failure, read, type ActionState } from '@/lib/action'
import { invalid } from '@/lib/errors'
import { HOME, requireRole, setLogin } from '@/lib/session'
import { deviceLabel, login, logout, setPassword } from '@/modules/auth'
import { register } from '@/modules/enrollment'
import { markAllRead } from '@/modules/notifications'

async function signIn(phone: string, password: string): Promise<never> {
  const r = await login({ phone, password, deviceToken: (await cookies()).get('did')?.value, deviceLabel: deviceLabel((await headers()).get('user-agent') ?? '') })
  await setLogin(r.session, r.deviceToken)
  redirect(HOME[r.role])
}

export async function loginAction(_: ActionState, form: FormData): Promise<ActionState> {
  try {
    const f = read(form)
    return await signIn(f.str('phone', 'رقم الموبايل'), String(form.get('password') ?? ''))
  } catch (e) { unstable_rethrow(e); return failure(e) }
}

export async function registerAction(_: ActionState, form: FormData): Promise<ActionState> {
  try {
    const f = read(form)
    if (!f.on('consent')) throw invalid('لازم توافق على استخدام البيانات عشان نسجلك.')
    const teachers = new Map<number, number>()
    for (const [k, v] of form) if (k.startsWith('teacher_') && v) teachers.set(Number(k.slice(8)), Number(v))
    const phone = f.str('phone', 'رقم الموبايل')
    const password = String(form.get('password') ?? '')
    await register({ full_name: f.str('full_name', 'اسمك', 100), phone, email: f.email('email'), password, parent_name: f.str('parent_name', 'اسم ولي الأمر', 100), parent_phone: f.str('parent_phone', 'رقم ولي الأمر'), teachers })
    return await signIn(phone, password)
  } catch (e) { unstable_rethrow(e); return failure(e) }
}

export async function setPasswordAction(_: ActionState, form: FormData): Promise<ActionState> {
  try {
    if (form.get('password') !== form.get('again')) throw invalid('الكلمتين مش زي بعض.')
    await setPassword(read(form).str('token', 'اللينك'), String(form.get('password') ?? ''))
  } catch (e) { return failure(e) }
  redirect('/login?done=1')
}

export async function logoutAction() {
  const jar = await cookies()
  const token = jar.get('sid')?.value
  if (token) await logout(token)
  jar.delete('sid')
  redirect('/login')
}

export async function readAllAction() {
  const u = await requireRole('student', 'teacher', 'staff')
  await markAllRead(u.id)
  redirect('/notifications')
}
