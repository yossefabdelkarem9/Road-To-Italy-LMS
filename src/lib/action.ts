import { revalidatePath } from 'next/cache'
import { unstable_rethrow } from 'next/navigation'
import type { Role, User } from '@/modules/auth'
import { AppError, invalid } from './errors'
import { cairoInput } from './format'
import { requireRole } from './session'

export type ActionState = { error?: string; ok?: string; link?: string } | null

/** غلاف كل Server Action: الدور، والأخطاء المفهومة، وتحديث الصفحات */
export async function run(roles: Role[], fn: (user: User) => Promise<string | ActionState | void>): Promise<ActionState> {
  try {
    const user = await requireRole(...roles)
    const r = await fn(user)
    revalidatePath('/', 'layout')
    return typeof r === 'string' ? { ok: r } : (r ?? { ok: 'Saved' })
  } catch (e) {
    unstable_rethrow(e)
    return failure(e)
  }
}

export function failure(e: unknown): ActionState {
  if (e instanceof AppError) return { error: e.message }
  console.error(e)
  return { error: 'Something went wrong on our side. Try again, and contact the team if it keeps happening.' }
}

/** وقت مكتوب بتوقيت القاهرة ← Date. بيحسب فرق التوقيت لليوم ده بالظبط (صيفي أو شتوي) */
export function fromCairo(v: string): Date {
  const wall = Date.parse(v + 'Z')
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(v) || Number.isNaN(wall)) throw invalid('The date or time is not valid.')
  let t = wall
  for (let i = 0; i < 2; i++) t += wall - Date.parse(cairoInput(new Date(t)) + 'Z')
  return new Date(t)
}

const cap = (s: string) => s[0].toUpperCase() + s.slice(1)

export function read(form: FormData) {
  const raw = (k: string) => { const v = form.get(k); return typeof v === 'string' ? v.trim() : '' }
  const digits = (v: string) => v.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660))
  const f = {
    opt: (k: string, max = 500) => raw(k).slice(0, max) || null,
    str: (k: string, label: string, max = 500) => {
      const v = raw(k)
      if (!v) throw invalid(`Enter ${label}.`)
      if (v.length > max) throw invalid(`${cap(label)} is too long.`)
      return v
    },
    id: (k: string) => { const n = Number(raw(k)); if (!Number.isSafeInteger(n) || n <= 0) throw invalid('That choice is not valid.'); return n },
    optId: (k: string) => (raw(k) ? f.id(k) : null),
    int: (k: string, label: string, min: number, max: number) => {
      const v = digits(raw(k)); const n = Number(v)
      if (!v || !Number.isInteger(n) || n < min || n > max) throw invalid(`${cap(label)} must be a number from ${min} to ${max}.`)
      return n
    },
    /** جنيه ← قروش */
    money: (k: string, label: string) => {
      const v = digits(raw(k)).replace(/,/g, '')
      if (!/^\d{1,9}(\.\d{1,2})?$/.test(v)) throw invalid(`${cap(label)} is not valid.`)
      return Math.round(Number(v) * 100)
    },
    date: (k: string, label: string) => { const v = raw(k); if (!/^\d{4}-\d\d-\d\d$/.test(v) || Number.isNaN(Date.parse(v))) throw invalid(`${cap(label)} is not valid.`); return v },
    time: (k: string) => fromCairo(raw(k).slice(0, 16)),
    one: <T extends string>(k: string, values: readonly T[]) => { const v = raw(k) as T; if (!values.includes(v)) throw invalid('That choice is not valid.'); return v },
    email: (k: string) => { const v = raw(k); if (v && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) throw invalid('The email is not valid.'); return v.toLowerCase() || null },
    on: (k: string) => raw(k) === 'on' || raw(k) === '1',
  }
  return f
}
