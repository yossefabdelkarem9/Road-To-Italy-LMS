import { SideShell } from '@/components/shell'
import { requireRole } from '@/lib/session'
import { teacherQuestions } from '@/modules/qa'

export default async function Layout({ children }: { children: React.ReactNode }) {
  const user = await requireRole('teacher')
  const open = await teacherQuestions(user.id, true)
  return <SideShell user={user} role="Teacher" root="/teacher" items={[
    { href: '/teacher', label: 'Dashboard', icon: 'dash' }, { href: '/teacher/questions', label: 'Questions', icon: 'question', badge: open.length }, { href: '/teacher/calendar', label: 'Calendar', icon: 'calendar' }, { href: '/teacher/announcements', label: 'Announcements', icon: 'horn' },
    { group: 'Teaching', href: '/teacher/sessions', label: 'Classes', icon: 'video' }, { group: 'Teaching', href: '/teacher/courses', label: 'My courses', icon: 'book' }, { group: 'Teaching', href: '/teacher/students', label: 'My students', icon: 'users' },
    { group: 'Results', href: '/teacher/hard-questions', label: 'Most got it wrong', icon: 'target' }, { group: 'Results', href: '/teacher/response-times', label: 'My reply times', icon: 'timer' }, { group: 'Account', href: '/teacher/profile', label: 'My profile', icon: 'user' },
  ]}>{children}</SideShell>
}
