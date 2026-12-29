import Link from 'next/link'
import { logoutAction } from '@/app/actions/auth'
import type { User } from '@/modules/auth'
import { unreadCount } from '@/modules/notifications'
import { Icon } from './icon'
import type { HelpProps } from './help'
import { HelpButton } from './help'
import { SideNav, type Item } from './nav'
import { Search } from './search'
import { ThemeToggle } from './theme'
import { Avatar, Brand } from './ui'

export async function Bell({ user }: { user: User }) {
  const n = await unreadCount(user.id)
  return <Link href="/notifications" className="icon-btn" aria-label={n ? `Notifications, ${n} new` : 'Notifications'}><Icon name="bell" />{n > 0 && <span className="num absolute end-0.5 top-0.5 grid h-4.5 min-w-4.5 place-items-center rounded-full bg-rosso px-1 text-[0.7rem] font-medium leading-none text-white">{n > 99 ? '+99' : n}</span>}</Link>
}
export const Logout = ({ className }: { className?: string }) => <form action={logoutAction} className={className}><button className="icon-btn" aria-label="Log out" title="Log out"><Icon name="logout" className="size-5" /></button></form>

export function SideShell({ user, role, items, root, help, children }: { user: User; role: string; items: Item[]; root: string; help: HelpProps; children: React.ReactNode }) {
  const pages = items.map((i) => ({ href: i.href, label: i.label }))
  return (
    <div className="md:grid md:min-h-dvh md:grid-cols-[16rem_minmax(0,1fr)]">
      <aside className="bg-surface md:sticky md:top-0 md:flex md:h-dvh md:flex-col md:border-e md:border-line">
        <div className="flex h-16 items-center justify-between ps-4 pe-2 md:ps-5 md:pe-2"><Brand href={root} /><div className="flex [&_.icon-btn]:size-9"><span className="flex md:hidden"><Search pages={pages} /><ThemeToggle /></span><HelpButton {...help} /><Bell user={user} /><Logout className="md:hidden" /></div></div>
        <div className="hidden px-3 pb-4 md:block"><Search pages={pages} wide /></div>
        <div className="min-h-0 md:flex-1 md:overflow-y-auto"><SideNav items={items} root={root} /></div>
        <div className="hidden items-center gap-1 border-t border-line p-3 md:flex"><Link href={`${root}/profile`} className="flex min-w-0 flex-1 items-center gap-2 rounded-md text-ink no-underline hover:text-azure"><Avatar name={user.full_name} /><span className="min-w-0 leading-tight"><b className="block truncate text-sm font-medium">{user.full_name}</b><span className="text-xs text-soft">{role}</span></span></Link><ThemeToggle /><Logout /></div>
      </aside>
      <main className="mx-auto w-full max-w-6xl px-4 py-6 md:px-10 md:py-10">{children}</main>
    </div>
  )
}
