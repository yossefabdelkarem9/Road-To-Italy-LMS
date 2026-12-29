import Link from 'next/link'
import { StudentNav } from '@/components/nav'
import { Bell, Logout } from '@/components/shell'
import { Avatar, Brand } from '@/components/ui'
import { studentContext } from '@/lib/student'

export default async function Layout({ children }: { children: React.ReactNode }) {
  const { user } = await studentContext()
  return (
    <div className="min-h-dvh pb-24 md:pb-12">
      <header className="top-0 z-20 border-b border-line bg-white md:sticky">
        <div className="wrap flex h-16 items-center gap-8">
          <Brand href="/learn" />
          <StudentNav items={[
            { href: '/learn', label: 'الرئيسية', icon: 'home' }, { href: '/subjects', label: 'كورساتي', icon: 'book', match: ['/lessons', '/sessions'] },
            { href: '/exams', label: 'الامتحانات', icon: 'exam' }, { href: '/practice', label: 'تدريب', icon: 'target' }, { href: '/progress', label: 'مستواي', icon: 'chart' },
          ]} />
          <div className="ms-auto flex items-center gap-1"><Bell user={user} /><Link href="/account" aria-label="حسابي" title="حسابي" className="rounded-full p-0.5"><Avatar name={user.full_name} /></Link><Logout /></div>
        </div>
      </header>
      <main className="wrap py-6 md:py-10">{children}</main>
    </div>
  )
}
