'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef } from 'react'
import { logoutAction } from '@/app/actions/auth'
import { Icon, type IconName } from './icon'
import { ThemeToggle } from './theme'
import { Avatar } from './ui'

export function UserMenu({ name, email, items }: { name: string; email: string | null; items: { href: string; label: string; icon: IconName }[][] }) {
  const ref = useRef<HTMLDetailsElement>(null)
  const path = usePathname()
  useEffect(() => { ref.current?.removeAttribute('open') }, [path])
  useEffect(() => {
    const out = (e: Event) => { if (!ref.current?.contains(e.target as Node)) ref.current?.removeAttribute('open') }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape' && ref.current?.open) { ref.current.open = false; ref.current.querySelector('summary')?.focus() } }
    document.addEventListener('pointerdown', out); document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('pointerdown', out); document.removeEventListener('keydown', esc) }
  }, [])
  return <details ref={ref} className="relative ms-1">
    <summary aria-label="Your menu" title="Your menu" className="list-none rounded-full p-0.5 [&::-webkit-details-marker]:hidden"><Avatar name={name} /></summary>
    <div className="absolute end-0 top-full z-30 mt-2 max-h-[calc(100dvh-5rem)] w-64 overflow-y-auto rounded-lg border border-edge bg-surface p-2 shadow-xl">
      <p className="border-b border-line px-3 pb-3 pt-1.5"><b className="block truncate font-medium">{name}</b><span className="block truncate text-sm text-soft">{email}</span></p>
      {items.map((group, n) => <ul key={n} className={`py-1 ${n ? 'border-t border-line' : ''}`}>{group.map((i) => <li key={i.href}><Link href={i.href} aria-current={path === i.href ? 'page' : undefined} className="flex min-h-11 items-center gap-3 rounded-md px-3 text-ink no-underline hover:bg-sky aria-[current]:text-azure"><Icon name={i.icon} className="size-5 text-soft" />{i.label}</Link></li>)}</ul>)}
      <div className="border-t border-line py-1 sm:hidden"><ThemeToggle row /></div>
      <form action={logoutAction} className="border-t border-line pt-1"><button className="flex min-h-11 w-full items-center gap-3 rounded-md px-3 hover:bg-sky"><Icon name="logout" className="size-5 text-soft" />Log out</button></form>
    </div>
  </details>
}
