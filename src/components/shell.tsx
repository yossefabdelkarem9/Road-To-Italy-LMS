import Link from 'next/link'
import { logoutAction } from '@/app/actions/auth'
import type { User } from '@/modules/auth'
import { unreadCount } from '@/modules/notifications'
import { SideNav, type Item } from './nav'
import { Brand } from './ui'

export async function Bell({ user }: { user: User }) {
  const n = await unreadCount(user.id)
  return <Link href="/notifications" className="relative rounded-lg px-2 py-1.5 text-white no-underline hover:bg-white/10">التنبيهات{n > 0 && <span className="num ms-1.5 rounded-md bg-rosso px-1.5 text-xs">{n}</span>}</Link>
}
export const Logout = () => <form action={logoutAction}><button className="rounded-lg px-2 py-1.5 text-white/85 hover:bg-white/10">خروج</button></form>

export function SideShell({ user, items, root, children }: { user: User; items: Item[]; root: string; children: React.ReactNode }) {
  return (
    <div className="md:grid md:min-h-dvh md:grid-cols-[14rem_minmax(0,1fr)]">
      <div className="bg-pine-deep text-white md:sticky md:top-0 md:h-dvh md:overflow-y-auto md:p-4">
        <div className="flex items-center justify-between gap-2 px-4 pt-3 md:mb-6 md:block md:px-2 md:pt-0">
          <Brand href={root} light />
          <div className="flex items-center text-sm md:mt-4 md:-ms-2"><Bell user={user} /><Logout /></div>
        </div>
        <SideNav items={items} root={root} />
      </div>
      <main className="mx-auto w-full max-w-6xl px-4 py-6 md:px-8 md:py-8">{children}</main>
    </div>
  )
}
