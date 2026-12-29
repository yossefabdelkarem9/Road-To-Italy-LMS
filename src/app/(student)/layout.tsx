import { StudentShell } from '@/components/role-shell'
import { studentContext } from '@/lib/student'

export default async function Layout({ children }: { children: React.ReactNode }) {
  return <StudentShell user={(await studentContext()).user}>{children}</StudentShell>
}
