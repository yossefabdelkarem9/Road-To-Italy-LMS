import { SideShell } from '@/components/shell'
import { requireRole } from '@/lib/session'

export default async function Layout({ children }: { children: React.ReactNode }) {
  const user = await requireRole('staff')
  return <SideShell user={user} role={user.is_owner ? 'Platform owner' : 'Admin'} root="/staff" items={[
    { href: '/staff', label: 'Dashboard', icon: 'dash' }, { href: '/staff/actions', label: 'Needs action', icon: 'timer' }, { href: '/staff/calendar', label: 'Calendar', icon: 'calendar' }, { href: '/staff/announcements', label: 'Announcements', icon: 'horn' },
    { group: 'Teaching', href: '/staff/sessions', label: 'Classes', icon: 'video' }, { group: 'Teaching', href: '/staff/curriculum', label: 'Curriculum and files', icon: 'book' }, { group: 'Teaching', href: '/staff/questions', label: 'Question bank', icon: 'bank' }, { group: 'Teaching', href: '/staff/exams', label: 'Exams', icon: 'exam' },
    { group: 'People', href: '/staff/students', label: 'Students', icon: 'users' }, { group: 'People', href: '/staff/parents', label: 'Parents', icon: 'chat' }, { group: 'People', href: '/staff/team', label: 'Teachers and admins', icon: 'team' },
    { group: 'Results', href: '/staff/reports', label: 'Reports', icon: 'chart' }, { group: 'Results', href: '/staff/reviews', label: 'Course reviews', icon: 'star' }, { group: 'Results', href: '/staff/statements', label: 'Teacher statements', icon: 'money' },
    { group: 'Platform', href: '/staff/activity', label: 'Activity log', icon: 'log' }, { group: 'Platform', href: '/staff/settings', label: 'Settings', icon: 'settings' }, { group: 'Platform', href: '/staff/profile', label: 'My profile', icon: 'user' },
  ]}>{children}</SideShell>
}
