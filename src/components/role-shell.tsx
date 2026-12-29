import type { User } from '@/modules/auth'
import { forRole } from '@/lib/help'
import { getContact, ticketCounts } from '@/modules/support'
import { teacherQuestions } from '@/modules/qa'
import { HelpButton } from './help'
import type { IconName } from './icon'
import { StudentNav } from './nav'
import { Search } from './search'
import { Bell, SideShell } from './shell'
import { ThemeToggle } from './theme'
import { Brand } from './ui'
import { UserMenu } from './user-menu'

type Shell = { user: User; children: React.ReactNode }
type Link = { href: string; label: string; icon: IconName }
const helpFor = async (u: User) => ({ articles: forRole(u.role), support: u.role === 'staff' ? null : '/support', whatsapp: u.role === 'staff' ? null : (await getContact())?.whatsapp ?? null })

const MAIN = [{ href: '/learn', label: 'Home', icon: 'home' as const }, { href: '/subjects', label: 'My courses', icon: 'book' as const, match: ['/lessons', '/sessions'] }, { href: '/exams', label: 'Exams', icon: 'exam' as const }, { href: '/practice', label: 'Practice', icon: 'target' as const }, { href: '/progress', label: 'Progress', icon: 'chart' as const }]
const MENU: Link[][] = [
  [{ href: '/plan', label: 'Study plan', icon: 'plan' }, { href: '/calendar', label: 'Calendar', icon: 'calendar' }, { href: '/notes', label: 'Notes', icon: 'note' }, { href: '/announcements', label: 'Announcements', icon: 'horn' }],
  [{ href: '/help', label: 'Help centre', icon: 'help' }, { href: '/support', label: 'Support', icon: 'support' }],
  [{ href: '/account', label: 'My account', icon: 'user' }],
]
export async function StudentShell({ user, children }: Shell) {
  return (
    <div className="min-h-dvh pb-24 md:pb-12">
      <header className="top-0 z-20 border-b border-line bg-surface md:sticky">
        <div className="wrap flex h-16 items-center gap-2 md:gap-6 lg:gap-8">
          <Brand href="/learn" />
          <StudentNav items={MAIN} />
          <div className="ms-auto flex items-center max-sm:[&_.icon-btn]:size-9 sm:gap-1"><Search pages={[...MAIN, ...MENU.flat(), { href: '/notifications', label: 'Notifications' }].map(({ href, label }) => ({ href, label }))} /><span className="max-lg:hidden"><ThemeToggle /></span><HelpButton {...await helpFor(user)} /><Bell user={user} />
            <UserMenu name={user.full_name} email={user.email} items={MENU} /></div>
        </div>
      </header>
      <main className="wrap py-6 md:py-10">{children}</main>
    </div>
  )
}
export async function TeacherShell({ user, children }: Shell) {
  const [open, help] = await Promise.all([teacherQuestions(user.id, true), helpFor(user)])
  return <SideShell user={user} role="Teacher" root="/teacher" help={help} items={[
    { href: '/teacher', label: 'Dashboard', icon: 'dash' }, { href: '/teacher/questions', label: 'Questions', icon: 'question', badge: open.length }, { href: '/teacher/calendar', label: 'Calendar', icon: 'calendar' },
    { group: 'Teaching', href: '/teacher/sessions', label: 'Classes', icon: 'video' }, { group: 'Teaching', href: '/teacher/courses', label: 'My courses', icon: 'book' }, { group: 'Teaching', href: '/teacher/announcements', label: 'Announcements', icon: 'horn' },
    { group: 'Students', href: '/teacher/students', label: 'My students', icon: 'users' }, { group: 'Students', href: '/teacher/hard-questions', label: 'Most got it wrong', icon: 'target' }, { group: 'Students', href: '/teacher/response-times', label: 'My reply times', icon: 'timer' },
    { group: 'Account', href: '/teacher/profile', label: 'My profile', icon: 'user' }, { group: 'Account', href: '/help', label: 'Help centre', icon: 'help' }, { group: 'Account', href: '/support', label: 'Support', icon: 'support' },
  ]}>{children}</SideShell>
}
export async function StaffShell({ user, children }: Shell) {
  const [t, help] = await Promise.all([ticketCounts(), helpFor(user)])
  return <SideShell user={user} role={user.is_owner ? 'Platform owner' : 'Admin'} root="/staff" help={help} items={[
    { href: '/staff', label: 'Dashboard', icon: 'dash' }, { href: '/staff/actions', label: 'Needs action', icon: 'timer' }, { href: '/staff/calendar', label: 'Calendar', icon: 'calendar' },
    { group: 'Students', href: '/staff/students', label: 'Students', icon: 'users' }, { group: 'Students', href: '/staff/tracking', label: 'Student tracking', icon: 'track' }, { group: 'Students', href: '/staff/support', label: 'Support requests', icon: 'support', badge: t.open }, { group: 'Students', href: '/staff/parents', label: 'Parents', icon: 'chat' },
    { group: 'Teaching', href: '/staff/sessions', label: 'Classes', icon: 'video' }, { group: 'Teaching', href: '/staff/curriculum', label: 'Curriculum and files', icon: 'book' }, { group: 'Teaching', href: '/staff/questions', label: 'Question bank', icon: 'bank' }, { group: 'Teaching', href: '/staff/exams', label: 'Exams', icon: 'exam' },
    { group: 'Results', href: '/staff/reports', label: 'Reports', icon: 'chart' }, { group: 'Results', href: '/staff/reviews', label: 'Course reviews', icon: 'star' }, { group: 'Results', href: '/staff/statements', label: 'Teacher statements', icon: 'money' },
    { group: 'Platform', href: '/staff/announcements', label: 'Announcements', icon: 'horn' }, { group: 'Platform', href: '/staff/team', label: 'Teachers and admins', icon: 'team' }, { group: 'Platform', href: '/staff/activity', label: 'Activity log', icon: 'log' }, { group: 'Platform', href: '/staff/settings', label: 'Settings', icon: 'settings' }, { group: 'Platform', href: '/staff/profile', label: 'My profile', icon: 'user' }, { group: 'Platform', href: '/help', label: 'Help centre', icon: 'help' },
  ]}>{children}</SideShell>
}
export const RoleShell = (p: Shell) => p.user.role === 'student' ? <StudentShell {...p} /> : p.user.role === 'teacher' ? <TeacherShell {...p} /> : <StaffShell {...p} />
