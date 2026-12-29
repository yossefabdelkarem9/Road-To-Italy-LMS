import Link from 'next/link'
import { ThemeToggle } from '@/components/theme'
import { Brand } from '@/components/ui'
import { getUser, HOME } from '@/lib/session'

const LINKS = [['/#courses', 'Courses'], ['/#how', 'How it works'], ['/#imat', 'The IMAT exam'], ['/#join', 'Pricing']]
export default async function Layout({ children }: { children: React.ReactNode }) {
  const user = await getUser()
  return (
    <div className="flex min-h-dvh flex-col bg-surface">
      <header className="print:hidden sticky top-0 z-20 border-b border-line bg-surface">
        <div className="wrap flex h-16 items-center gap-8">
          <Brand href="/" />
          <nav aria-label="Site sections" className="hidden gap-6 md:flex">{LINKS.map(([h, l]) => <Link key={h} href={h} className="text-soft no-underline hover:text-azure">{l}</Link>)}</nav>
          <div className="ms-auto flex items-center gap-2"><span className="max-sm:hidden"><ThemeToggle /></span>{user ? <Link className="btn btn-sm" href={HOME[user.role]}>My dashboard</Link> : <><Link className="btn btn-sm whitespace-nowrap border-transparent bg-transparent !text-azure hover:bg-sky max-sm:px-2" href="/login">Log in</Link><Link className="btn btn-sm whitespace-nowrap" href="/register">Sign up</Link></>}</div>
        </div>
      </header>
      <main className="flex-1">{children}</main>
      <footer className="print:hidden border-t border-line bg-paper py-10">
        <div className="wrap flex flex-wrap items-start justify-between gap-8"><div className="grid gap-2"><Brand href="/" /><p className="text-sm text-soft">IMAT preparation for students who want to study medicine in Italy.</p></div>
          <nav aria-label="Links" className="flex flex-wrap gap-x-6 gap-y-2 text-sm">{LINKS.map(([h, l]) => <Link key={h} href={h} className="text-soft">{l}</Link>)}<Link className="text-soft" href="/login">Student and teacher login</Link></nav></div>
      </footer>
    </div>
  )
}
