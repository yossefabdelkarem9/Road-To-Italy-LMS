'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef } from 'react'

export type Item = { href: string; label: string; match?: string[]; badge?: number }
const active = (path: string, i: Item, root: string) => i.href === root ? path === root || !!i.match?.some((m) => path.startsWith(m)) : path.startsWith(i.href) || !!i.match?.some((m) => path.startsWith(m))

/** الطالب: شريط تحت على الموبايل، وفوق على الشاشة الكبيرة */
export function StudentNav({ items }: { items: Item[] }) {
  const path = usePathname()
  return (
    <nav aria-label="الصفحات" className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] md:static md:border-0 md:bg-transparent md:pb-0">
      <ul className="mx-auto flex max-w-xl justify-around md:justify-start md:gap-1">
        {items.map((i) => {
          const on = active(path, i, '/')
          return <li key={i.href} className="flex-1 md:flex-none"><Link href={i.href} aria-current={on ? 'page' : undefined}
            className={`flex min-h-14 items-center justify-center border-t-4 px-1 text-sm no-underline md:min-h-10 md:rounded-lg md:border-0 md:px-3 md:text-base ${on ? 'border-pine font-semibold text-pine md:bg-white/15 md:text-white' : 'border-transparent text-soft md:text-white/80 md:hover:text-white'}`}>{i.label}</Link></li>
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
    <nav ref={nav} aria-label="الصفحات" className="overflow-x-auto md:overflow-visible">
      <ul className="flex gap-1 p-2 md:grid md:p-0">
        {items.map((i) => {
          const on = active(path, i, root)
          return <li key={i.href}><Link href={i.href} aria-current={on ? 'page' : undefined}
            className={`flex min-h-10 items-center justify-between gap-2 whitespace-nowrap rounded-lg px-3 no-underline ${on ? 'bg-white font-semibold text-pine-deep' : 'text-white/85 hover:bg-white/10'}`}>
            {i.label}{!!i.badge && <span className="num rounded-md bg-rosso px-1.5 text-xs text-white">{i.badge}</span>}</Link></li>
        })}
      </ul>
    </nav>
  )
}
