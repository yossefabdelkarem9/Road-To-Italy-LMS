import { TeacherShell } from '@/components/role-shell'
import { requireRole } from '@/lib/session'

export default async function Layout({ children }: { children: React.ReactNode }) {
  return <TeacherShell user={await requireRole('teacher')}>{children}</TeacherShell>
}
