import { StudentNav } from '@/components/nav'
import { Search } from '@/components/search'
import { Bell } from '@/components/shell'
import { ThemeToggle } from '@/components/theme'
import { Brand } from '@/components/ui'
import { UserMenu } from '@/components/user-menu'
import { studentContext } from '@/lib/student'

const PAGES = [['/learn', 'Home'], ['/subjects', 'My courses'], ['/exams', 'Exams'], ['/practice', 'Practice'], ['/progress', 'Progress'], ['/calendar', 'Calendar'], ['/notes', 'Notes'], ['/announcements', 'Announcements'], ['/account', 'My account']].map(([href, label]) => ({ href, label }))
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
          <div className="ms-auto flex items-center gap-0.5 sm:gap-1"><Search pages={PAGES} /><span className="max-sm:hidden"><ThemeToggle /></span><Bell user={user} />
            <UserMenu name={user.full_name} email={user.email} items={[{ href: '/calendar', label: 'Calendar', icon: 'calendar' }, { href: '/notes', label: 'Notes', icon: 'note' }, { href: '/announcements', label: 'Announcements', icon: 'horn' }, { href: '/account', label: 'My account', icon: 'user' }]} /></div>
        </div>
      </header>
      <main className="wrap py-6 md:py-10">{children}</main>
    </div>
  )
}
