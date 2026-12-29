'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef } from 'react'
import { Icon, type IconName } from './icon'

export type Item = { href: string; label: string; icon: IconName; match?: string[]; badge?: number }
const active = (path: string, i: Item, root: string) => i.href === root ? path === root || !!i.match?.some((m) => path.startsWith(m)) : path.startsWith(i.href) || !!i.match?.some((m) => path.startsWith(m))

/** الطالب: شريط تحت على الموبايل، وفوق على الشاشة الكبيرة */
export function StudentNav({ items }: { items: Item[] }) {
  const path = usePathname()
  return (
    <nav aria-label="الصفحات" className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] md:static md:h-full md:border-0 md:pb-0">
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

/** المدرس والفريق: عمود جانبي، وعلى الموبايل شريط بيتحرك */
export function SideNav({ items, root }: { items: Item[]; root: string }) {
  const path = usePathname()
  const nav = useRef<HTMLElement>(null)
  // على الموبايل: الصفحة الحالية تبقى ظاهرة في الشريط
  useEffect(() => { nav.current?.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'center' }) }, [path])
  return (
    <nav ref={nav} aria-label="الصفحات" className="overflow-x-auto border-b border-line md:overflow-visible md:border-0">
      <ul className="flex gap-1 px-3 md:grid md:gap-0.5">
        {items.map((i) => {
          const on = active(path, i, root)
          return <li key={i.href}><Link href={i.href} aria-current={on ? 'page' : undefined}
            className={`flex min-h-11 items-center gap-3 whitespace-nowrap px-3 no-underline max-md:border-b-2 md:rounded-md ${on ? 'border-azure font-semibold text-azure md:bg-sky' : 'border-transparent text-soft hover:text-ink md:hover:bg-paper'}`}>
            <Icon name={i.icon} className="size-5 max-md:hidden" />{i.label}{!!i.badge && <span className="num ms-auto rounded bg-rosso px-1.5 text-xs text-white">{i.badge}</span>}</Link></li>
        })}
      </ul>
    </nav>
  )
}
