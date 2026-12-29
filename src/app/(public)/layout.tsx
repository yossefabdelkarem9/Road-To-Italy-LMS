import Link from 'next/link'
import { Brand } from '@/components/ui'
import { getUser, HOME } from '@/lib/session'

const LINKS = [['/#courses', 'الكورسات'], ['/#how', 'طريقة الدراسة'], ['/#imat', 'امتحان IMAT'], ['/#join', 'الاشتراك']]
export default async function Layout({ children }: { children: React.ReactNode }) {
  const user = await getUser()
  return (
    <div className="flex min-h-dvh flex-col bg-white">
      <header className="sticky top-0 z-20 border-b border-line bg-white">
        <div className="wrap flex h-16 items-center gap-8">
          <Brand href="/" />
          <nav aria-label="أقسام الموقع" className="hidden gap-6 md:flex">{LINKS.map(([h, l]) => <Link key={h} href={h} className="text-soft no-underline hover:text-azure">{l}</Link>)}</nav>
          <div className="ms-auto flex items-center gap-2">{user ? <Link className="btn btn-sm" href={HOME[user.role]}>صفحتي</Link> : <><Link className="btn btn-sm border-transparent bg-transparent !text-azure hover:bg-sky max-sm:px-2" href="/login">دخول</Link><Link className="btn btn-sm" href="/register">سجل</Link></>}</div>
        </div>
      </header>
      <main className="flex-1">{children}</main>
      <footer className="border-t border-line bg-paper py-10">
        <div className="wrap flex flex-wrap items-start justify-between gap-8"><div className="grid gap-2"><Brand href="/" /><p className="text-sm text-soft">كورس تحضير IMAT بالعربي، للي عايز يدرس طب في إيطاليا.</p></div>
          <nav aria-label="روابط" className="flex flex-wrap gap-x-6 gap-y-2 text-sm">{LINKS.map(([h, l]) => <Link key={h} href={h} className="text-soft">{l}</Link>)}<Link className="text-soft" href="/login">دخول الطلبة والمدرسين</Link></nav></div>
      </footer>
    </div>
  )
}
