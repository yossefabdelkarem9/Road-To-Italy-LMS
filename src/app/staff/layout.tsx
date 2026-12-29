import { StaffShell } from '@/components/role-shell'
import { requireRole } from '@/lib/session'

export default async function Layout({ children }: { children: React.ReactNode }) {
  return <StaffShell user={await requireRole('staff')}>{children}</StaffShell>
}
