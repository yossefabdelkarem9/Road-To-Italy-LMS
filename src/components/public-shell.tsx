import { MessageCircle } from 'lucide-react'
import Link from 'next/link'
import { getUser, HOME } from '@/lib/session'
import { getContact } from '@/modules/support'
import { waLink } from './wa'
import { ThemeToggle } from './theme'
import { Brand } from './ui'

const LINKS = [['/#courses', 'Courses'], ['/#how', 'How it works'], ['/#imat', 'The IMAT exam'], ['/#join', 'Joining']]
/** شكل صفحات الزوار */
export async function PublicShell({ children }: { children: React.ReactNode }) {
  const [user, contact] = await Promise.all([getUser(), getContact()])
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
          <nav aria-label="Links" className="flex flex-wrap gap-x-6 gap-y-2 text-sm">{LINKS.map(([h, l]) => <Link key={h} href={h} className="text-soft">{l}</Link>)}<Link className="text-soft" href="/help">Help</Link><Link className="text-soft" href="/login">Student and teacher login</Link>{contact?.whatsapp && <a className="text-soft" href={waLink(contact.whatsapp)} target="_blank" rel="noopener">WhatsApp</a>}{contact?.email && <a className="text-soft" href={`mailto:${contact.email}`}>{contact.email}</a>}</nav></div>
        {contact?.hours && (contact.whatsapp || contact.email) && <p className="wrap mt-4 text-sm text-soft">The team replies {contact.hours}.</p>}
      </footer>
      {contact?.whatsapp && !user && <a href={waLink(contact.whatsapp)} target="_blank" rel="noopener" aria-label="Ask on WhatsApp" className="print:hidden fixed bottom-5 end-5 z-20 inline-flex min-h-12 min-w-12 items-center justify-center gap-2 rounded-full bg-ok font-medium sm:px-5 text-white no-underline shadow-lg hover:brightness-110"><MessageCircle aria-hidden className="size-5" /><span className="max-sm:hidden">Ask on WhatsApp</span></a>}
    </div>
  )
}
