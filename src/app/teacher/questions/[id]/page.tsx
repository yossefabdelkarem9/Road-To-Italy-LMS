import { QuestionItem } from '@/components/qa'
import { Page } from '@/components/ui'
import { or404 } from '@/lib/page'
import { requireRole } from '@/lib/session'
import { getQuestionFor } from '@/modules/qa'

export default async function QuestionPage({ params }: PageProps<'/teacher/questions/[id]'>) {
  const user = await requireRole('teacher')
  const q = await or404(getQuestionFor(Number((await params).id) || 0, user))
  return <Page title={q.lesson} sub={q.subject} back={{ href: '/teacher/questions', label: 'Questions' }}><ul><QuestionItem q={q} viewer={user} /></ul></Page>
}
