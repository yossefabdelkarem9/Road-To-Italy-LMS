import { SessionView } from '@/components/session-view'
import { Page } from '@/components/ui'
import { or404 } from '@/lib/page'
import { requireRole } from '@/lib/session'
import { visibleSession } from '@/modules/sessions'

export default async function SessionPage({ params }: PageProps<'/teacher/sessions/[id]'>) {
  const user = await requireRole('teacher')
  const s = await or404(visibleSession(Number((await params).id) || 0, user))
  return <Page title={s.lesson} sub={`${s.subject}, ${s.teacher}`} back={{ href: '/teacher/sessions', label: 'Classes' }}><SessionView s={s} user={user} /></Page>
}
