import { NextResponse } from 'next/server'
import { apiError } from '@/lib/api'
import { AppError } from '@/lib/errors'
import { getUser } from '@/lib/session'
import { search } from '@/modules/search'

export async function GET(req: Request) {
  try {
    const user = await getUser()
    if (!user) throw new AppError('unauthenticated', 'Log in again to continue.')
    return NextResponse.json({ groups: await search(user, new URL(req.url).searchParams.get('q') ?? '') })
  } catch (e) { return apiError(e) }
}
