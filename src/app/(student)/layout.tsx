import { StudentNav } from '@/components/nav'
import { Bell, Logout } from '@/components/shell'
import { Brand } from '@/components/ui'
import { studentContext } from '@/lib/student'

export default async function Layout({ children }: { children: React.ReactNode }) {
  const { user } = await studentContext()
  return (
    <div className="min-h-dvh pb-24 md:pb-10">
      <header className="bg-pine-deep text-white">
        <div className="mx-auto flex max-w-4xl items-center gap-4 px-4 py-2.5">
          <Brand href="/" light />
          <StudentNav items={[
            { href: '/', label: 'النهارده' }, { href: '/subjects', label: 'المواد', match: ['/lessons', '/sessions'] },
            { href: '/exams', label: 'الامتحانات' }, { href: '/progress', label: 'مستواي' }, { href: '/account', label: 'حسابي' },
          ]} />
          <div className="ms-auto flex items-center text-sm"><Bell user={user} /><Logout /></div>
        </div>
      </header>
      <main className="mx-auto max-w-4xl px-4 py-6 md:py-8">{children}</main>
    </div>
  )
}
