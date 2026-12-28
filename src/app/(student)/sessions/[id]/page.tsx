import Link from 'next/link'
import { SessionView } from '@/components/session-view'
import { Page } from '@/components/ui'
import { or404 } from '@/lib/page'
import { openStudent } from '@/lib/student'
import { visibleSession } from '@/modules/sessions'

export default async function SessionPage({ params }: PageProps<'/sessions/[id]'>) {
  const { user } = await openStudent()
  const s = await or404(visibleSession(Number((await params).id) || 0, user))
  return <Page title={s.lesson} sub={<>{s.subject} · {s.teacher} · <Link className="link" href={`/lessons/${s.lesson_id}`}>خطوات الدرس</Link></>}><SessionView s={s} user={user} /></Page>
}
