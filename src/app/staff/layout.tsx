import { SideShell } from '@/components/shell'
import { requireRole } from '@/lib/session'

export default async function Layout({ children }: { children: React.ReactNode }) {
  const user = await requireRole('staff')
  return <SideShell user={user} role={user.is_owner ? 'صاحب المنصة' : 'الفريق'} root="/staff" items={[
    { href: '/staff', label: 'محتاج تصرف', icon: 'dash' }, { href: '/staff/students', label: 'الطلبة', icon: 'users' }, { href: '/staff/sessions', label: 'الحصص', icon: 'video' }, { href: '/staff/curriculum', label: 'المنهج والملفات', icon: 'book' },
    { href: '/staff/questions', label: 'بنك الأسئلة', icon: 'bank' }, { href: '/staff/exams', label: 'الامتحانات', icon: 'exam' }, { href: '/staff/reports', label: 'المتابعة', icon: 'chart' }, { href: '/staff/parents', label: 'أولياء الأمور', icon: 'chat' },
    { href: '/staff/statements', label: 'حساب المدرسين', icon: 'money' }, { href: '/staff/team', label: 'المدرسين والفريق', icon: 'team' }, { href: '/staff/settings', label: 'الإعدادات', icon: 'settings' },
  ]}>{children}</SideShell>
}
