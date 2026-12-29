'use client'
import Link from 'next/link'
import { Menu } from 'lucide-react'
import { usePathname } from 'next/navigation'
import { useEffect, useRef } from 'react'
import { Icon, type IconName } from './icon'

export type Item = { href: string; label: string; icon: IconName; match?: string[]; badge?: number; group?: string }
const active = (path: string, i: Item, root: string) => i.href === root ? path === root || !!i.match?.some((m) => path.startsWith(m)) : path.startsWith(i.href) || !!i.match?.some((m) => path.startsWith(m))

/** الطالب: شريط تحت على الموبايل، وفوق على الشاشة الكبيرة */
export function StudentNav({ items }: { items: Item[] }) {
  const path = usePathname()
  return (
    <nav aria-label="Pages" className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:static md:h-full md:border-0 md:pb-0">
      <ul className="flex justify-around md:h-full md:gap-1">
        {items.map((i) => {
          const on = active(path, i, '/learn')
          return <li key={i.href} className="flex-1 md:flex-none"><Link href={i.href} aria-current={on ? 'page' : undefined}
            className={`flex min-h-15 flex-col items-center justify-center gap-0.5 border-azure px-1 text-xs no-underline md:h-full md:flex-row md:border-b-2 md:px-3 md:text-base ${on ? 'font-semibold text-azure' : 'text-soft hover:text-ink md:border-transparent'}`}><Icon name={i.icon} className="size-5 md:hidden" />{i.label}</Link></li>
        })}
      </ul>
    </nav>
  )
}

/** المدرس والفريق: عمود جانبي مقسوم مجموعات، وعلى الموبايل قايمة بتتفتح */
export function SideNav({ items, root }: { items: Item[]; root: string }) {
  const path = usePathname()
  const menu = useRef<HTMLDetailsElement>(null)
  useEffect(() => { menu.current?.removeAttribute('open') }, [path])
  const now = items.find((i) => active(path, i, root))
  const list = <div className="grid gap-4 px-3 pb-3">{[...Map.groupBy(items, (i) => i.group ?? '')].map(([group, list]) => <div key={group}>{group && <p className="px-3 pb-1 text-xs text-soft">{group}</p>}<ul className="grid gap-0.5">{list.map((i) => { const on = i === now; return <li key={i.href}><Link href={i.href} aria-current={on ? 'page' : undefined}
    className={`flex min-h-10 items-center gap-3 whitespace-nowrap rounded-md px-3 no-underline ${on ? 'bg-sky font-semibold text-azure' : 'text-soft hover:bg-paper hover:text-ink'}`}><Icon name={i.icon} className="size-5" />{i.label}{!!i.badge && <span className="num ms-auto rounded bg-rosso px-1.5 text-xs text-white">{i.badge}</span>}</Link></li> })}</ul></div>)}</div>
  return <>
    <nav aria-label="Pages" className="hidden md:block">{list}</nav>
    <details ref={menu} className="border-y border-line md:hidden"><summary className="flex min-h-12 list-none items-center gap-3 px-4 font-medium [&::-webkit-details-marker]:hidden"><Menu aria-hidden className="size-5 text-soft" strokeWidth={1.75} /><span className="sr-only">Menu, current page: </span>{now?.label ?? 'Menu'}</summary><nav aria-label="Pages" className="border-t border-line pt-3">{list}</nav></details>
  </>
}
