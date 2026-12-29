import { SideShell } from '@/components/shell'
import { requireRole } from '@/lib/session'
import { teacherQuestions } from '@/modules/qa'

export default async function Layout({ children }: { children: React.ReactNode }) {
  const user = await requireRole('teacher')
  const open = await teacherQuestions(user.id, true)
  return <SideShell user={user} role="مدرس" root="/teacher" items={[
    { href: '/teacher', label: 'الأسئلة', icon: 'question', badge: open.length, match: ['/teacher/questions'] }, { href: '/teacher/sessions', label: 'الحصص', icon: 'video' }, { href: '/teacher/students', label: 'طلبتي', icon: 'users' },
    { href: '/teacher/hard-questions', label: 'أغلبهم غلط فيها', icon: 'target' }, { href: '/teacher/response-times', label: 'أوقات ردودي', icon: 'timer' },
  ]}>{children}</SideShell>
}
