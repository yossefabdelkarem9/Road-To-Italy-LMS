import { NextResponse } from 'next/server'
import type { User } from '@/modules/auth'
import { AppError, notFound } from './errors'
import { getUser } from './session'

type Ctx = { params: Promise<{ id: string }> }

/** غلاف مسارات الـ API: دخول، وحماية من مواقع تانية، وشكل خطأ واحد */
export function api(fn: (user: User, id: number, req: Request) => Promise<unknown>) {
  return async (req: Request, ctx: Ctx) => {
    try {
      const user = await getUser()
      if (!user) throw new AppError('unauthenticated', 'Log in again to continue.')
      if (req.method !== 'GET') {
        const origin = req.headers.get('origin')
        if (origin && new URL(origin).host !== (req.headers.get('x-forwarded-host') ?? req.headers.get('host'))) throw notFound()
      }
      const id = Number((await ctx.params).id)
      if (!Number.isSafeInteger(id) || id <= 0) throw notFound()
      const r = await fn(user, id, req)
      return r instanceof Response ? r : NextResponse.json(r ?? { ok: true })
    } catch (e) {
      return apiError(e)
    }
  }
}

export function apiError(e: unknown) {
  if (e instanceof AppError) return NextResponse.json({ error: { code: e.code, message: e.message } }, { status: e.status })
  console.error(e)
  return NextResponse.json({ error: { code: 'server_error', message: 'Something went wrong on our side. Try again.' } }, { status: 500 })
}
