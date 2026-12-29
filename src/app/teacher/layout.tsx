import { SideShell } from '@/components/shell'
import { requireRole } from '@/lib/session'
import { teacherQuestions } from '@/modules/qa'

export default async function Layout({ children }: { children: React.ReactNode }) {
  const user = await requireRole('teacher')
  const open = await teacherQuestions(user.id, true)
  return <SideShell user={user} role="Teacher" root="/teacher" items={[
    { href: '/teacher', label: 'Questions', icon: 'question', badge: open.length, match: ['/teacher/questions'] }, { href: '/teacher/sessions', label: 'Classes', icon: 'video' }, { href: '/teacher/students', label: 'My students', icon: 'users' },
    { href: '/teacher/hard-questions', label: 'Most got it wrong', icon: 'target' }, { href: '/teacher/response-times', label: 'My reply times', icon: 'timer' },
  ]}>{children}</SideShell>
}
