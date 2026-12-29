import { MessageCircle } from 'lucide-react'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { newTicketAction } from '@/app/actions/shared'
import { ActionForm } from '@/components/action-form'
import { StatusTag } from '@/components/ticket'
import { Area, Input, Page, Section, Select } from '@/components/ui'
import { waLink } from '@/components/wa'
import { dateTime } from '@/lib/format'
import { forRole } from '@/lib/help'
import { requireRole } from '@/lib/session'
import { CATEGORY, getContact, myTickets } from '@/modules/support'

export const metadata = { title: 'Support' }
const TOP = { student: ['lesson-steps', 'taking-an-exam', 'payments', 'two-devices'], teacher: ['teacher-classes', 'teacher-questions', 'teacher-tracking'] }
export default async function Support() {
  const user = await requireRole('student', 'teacher', 'staff')
  if (user.role === 'staff') redirect('/staff/support')
  const [rows, contact] = await Promise.all([myTickets(user.id), getContact()])
  const articles = forRole(user.role)
  return <Page title="Support" sub="Tell the team what went wrong. You get a notification when they reply.">
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]"><div className="grid gap-6">
      {rows.length > 0 && <Section title="Your requests"><ul className="-my-3 divide-y divide-line">{rows.map((t) => <li key={t.id}><Link href={`/support/${t.id}`} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3.5 text-ink no-underline hover:text-azure"><span className="min-w-0"><b className="font-medium" dir="auto">{t.subject}</b><br /><span className="text-sm text-soft">{CATEGORY[t.category]}, updated {dateTime(t.updated_at)}</span></span><StatusTag s={t.status} /></Link></li>)}</ul></Section>}
      <Section title="New request" note={user.role === 'student' ? 'For questions about a lesson, use the Questions tab on the class page so they reach your teacher.' : undefined}><ActionForm action={newTicketAction} submit="Send request"><div className="grid gap-4 sm:grid-cols-2"><Select label="What is it about?" name="category" defaultValue="" required><option value="" disabled>Choose</option>{Object.entries(CATEGORY).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select><Input label="Title" name="subject" maxLength={120} required dir="auto" /></div>
        <Area label="What happened?" hint="Say which page, lesson or exam, and what you expected to see" name="body" rows={5} maxLength={4000} required dir="auto" /><Input label="Screenshot (optional)" name="image" type="file" accept="image/png,image/jpeg,image/webp" hint="PNG, JPG or WebP, up to 5MB" /></ActionForm></Section></div>
      <aside className="grid gap-6"><section className="card grid gap-3"><h2>Quick answers</h2><ul className="grid gap-2.5">{TOP[user.role].map((s) => articles.find((a) => a.slug === s)!).map((a) => <li key={a.slug}><Link className="link" href={`/help/${a.slug}`}>{a.title}</Link></li>)}</ul><Link className="mt-1 text-sm text-soft hover:text-azure" href="/help">All help articles</Link></section>
        {(contact.whatsapp || contact.email) && <section className="card grid justify-items-start gap-3"><h2>Other ways to reach us</h2>{contact.whatsapp && <a className="btn btn-line" href={waLink(contact.whatsapp)} target="_blank" rel="noopener"><MessageCircle aria-hidden className="size-4" />WhatsApp</a>}{contact.email && <a className="link break-all" href={`mailto:${contact.email}`}>{contact.email}</a>}{contact.hours && <p className="text-sm text-soft">The team replies {contact.hours}.</p>}</section>}</aside></div>
  </Page>
}
