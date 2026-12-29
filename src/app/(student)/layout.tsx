import Link from 'next/link'
import { StudentNav } from '@/components/nav'
import { Bell, Logout } from '@/components/shell'
import { ThemeToggle } from '@/components/theme'
import { Avatar, Brand } from '@/components/ui'
import { studentContext } from '@/lib/student'

export default async function Layout({ children }: { children: React.ReactNode }) {
  const { user } = await studentContext()
  return (
    <div className="min-h-dvh pb-24 md:pb-12">
      <header className="top-0 z-20 border-b border-line bg-surface md:sticky">
        <div className="wrap flex h-16 items-center gap-8">
          <Brand href="/learn" />
          <StudentNav items={[
            { href: '/learn', label: 'Home', icon: 'home' }, { href: '/subjects', label: 'My courses', icon: 'book', match: ['/lessons', '/sessions'] },
            { href: '/exams', label: 'Exams', icon: 'exam' }, { href: '/practice', label: 'Practice', icon: 'target' }, { href: '/progress', label: 'Progress', icon: 'chart' },
          ]} />
          <div className="ms-auto flex items-center gap-1"><ThemeToggle /><Bell user={user} /><Link href="/account" aria-label="My account" title="My account" className="rounded-full p-0.5"><Avatar name={user.full_name} /></Link><Logout className="max-md:hidden" /></div>
        </div>
      </header>
      <main className="wrap py-6 md:py-10">{children}</main>
    </div>
  )
}
