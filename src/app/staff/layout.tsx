import { SideShell } from '@/components/shell'
import { requireRole } from '@/lib/session'

export default async function Layout({ children }: { children: React.ReactNode }) {
  const user = await requireRole('staff')
  return <SideShell user={user} role={user.is_owner ? 'Platform owner' : 'Admin'} root="/staff" items={[
    { href: '/staff', label: 'Needs action', icon: 'dash' }, { href: '/staff/students', label: 'Students', icon: 'users' }, { href: '/staff/sessions', label: 'Classes', icon: 'video' }, { href: '/staff/curriculum', label: 'Curriculum and files', icon: 'book' },
    { href: '/staff/questions', label: 'Question bank', icon: 'bank' }, { href: '/staff/exams', label: 'Exams', icon: 'exam' }, { href: '/staff/reports', label: 'Reports', icon: 'chart' }, { href: '/staff/parents', label: 'Parents', icon: 'chat' },
    { href: '/staff/statements', label: 'Teacher statements', icon: 'money' }, { href: '/staff/team', label: 'Teachers and admins', icon: 'team' }, { href: '/staff/settings', label: 'Settings', icon: 'settings' },
  ]}>{children}</SideShell>
}
