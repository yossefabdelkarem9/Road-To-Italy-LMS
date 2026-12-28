import { SideShell } from '@/components/shell'
import { requireRole } from '@/lib/session'
import { teacherQuestions } from '@/modules/qa'

export default async function Layout({ children }: { children: React.ReactNode }) {
  const user = await requireRole('teacher')
  const open = await teacherQuestions(user.id, true)
  return <SideShell user={user} root="/teacher" items={[
    { href: '/teacher', label: 'الأسئلة', badge: open.length, match: ['/teacher/questions'] }, { href: '/teacher/sessions', label: 'الحصص' }, { href: '/teacher/students', label: 'طلبتي' },
    { href: '/teacher/hard-questions', label: 'أغلبهم غلط فيها' }, { href: '/teacher/response-times', label: 'أوقات ردودي' },
  ]}>{children}</SideShell>
}
