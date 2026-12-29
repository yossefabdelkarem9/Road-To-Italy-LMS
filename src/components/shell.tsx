import Link from 'next/link'
import { logoutAction } from '@/app/actions/auth'
import type { User } from '@/modules/auth'
import { unreadCount } from '@/modules/notifications'
import { Icon } from './icon'
import { SideNav, type Item } from './nav'
import { Avatar, Brand } from './ui'

export async function Bell({ user }: { user: User }) {
  const n = await unreadCount(user.id)
  return <Link href="/notifications" className="icon-btn" aria-label={n ? `التنبيهات، ${n} جديد` : 'التنبيهات'}><Icon name="bell" />{n > 0 && <span className="num absolute end-0.5 top-0.5 grid h-4.5 min-w-4.5 place-items-center rounded-full bg-rosso px-1 text-[0.7rem] font-medium leading-none text-white">{n > 99 ? '+99' : n}</span>}</Link>
}
export const Logout = () => <form action={logoutAction}><button className="icon-btn" aria-label="خروج" title="خروج"><Icon name="logout" className="size-5 -scale-x-100" /></button></form>

export function SideShell({ user, role, items, root, children }: { user: User; role: string; items: Item[]; root: string; children: React.ReactNode }) {
  return (
    <div className="md:grid md:min-h-dvh md:grid-cols-[15.5rem_minmax(0,1fr)]">
      <aside className="bg-white md:sticky md:top-0 md:flex md:h-dvh md:flex-col md:border-e md:border-line">
        <div className="flex h-16 items-center justify-between px-4 md:px-6"><Brand href={root} /><div className="flex md:hidden"><Bell user={user} /><Logout /></div></div>
        <div className="min-h-0 md:flex-1 md:overflow-y-auto md:py-2"><SideNav items={items} root={root} /></div>
        <div className="hidden items-center gap-2 border-t border-line p-3 md:flex"><Avatar name={user.full_name} /><span className="min-w-0 flex-1 leading-tight"><b className="block truncate text-sm font-medium">{user.full_name}</b><span className="text-xs text-soft">{role}</span></span><Bell user={user} /><Logout /></div>
      </aside>
      <main className="mx-auto w-full max-w-6xl px-4 py-6 md:px-10 md:py-10">{children}</main>
    </div>
  )
}
