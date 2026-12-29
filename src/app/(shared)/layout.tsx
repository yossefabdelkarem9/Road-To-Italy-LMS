import { PublicShell } from '@/components/public-shell'
import { RoleShell } from '@/components/role-shell'
import { getUser } from '@/lib/session'

/** صفحات لكل الأدوار: كل واحد بيشوفها جوه شكل صفحاته هو. المساعدة مفتوحة للزوار كمان */
export default async function Layout({ children }: { children: React.ReactNode }) {
  const user = await getUser()
  return user ? <RoleShell user={user}>{children}</RoleShell> : <PublicShell><div className="wrap max-w-5xl py-10">{children}</div></PublicShell>
}
