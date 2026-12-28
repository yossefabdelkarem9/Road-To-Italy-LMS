import { SideShell } from '@/components/shell'
import { requireRole } from '@/lib/session'

export default async function Layout({ children }: { children: React.ReactNode }) {
  const user = await requireRole('staff')
  return <SideShell user={user} root="/staff" items={[
    { href: '/staff', label: 'محتاج تصرف' }, { href: '/staff/students', label: 'الطلبة' }, { href: '/staff/sessions', label: 'الحصص' }, { href: '/staff/curriculum', label: 'المنهج والملفات' },
    { href: '/staff/questions', label: 'بنك الأسئلة' }, { href: '/staff/exams', label: 'الامتحانات' }, { href: '/staff/reports', label: 'المتابعة' }, { href: '/staff/parents', label: 'أولياء الأمور' },
    { href: '/staff/statements', label: 'حساب المدرسين' }, { href: '/staff/team', label: 'المدرسين والفريق' }, { href: '/staff/settings', label: 'الإعدادات' },
  ]}>{children}</SideShell>
}
