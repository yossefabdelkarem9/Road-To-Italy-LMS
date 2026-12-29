import Link from 'next/link'
import { Page, Select, Table } from '@/components/ui'
import { dateTime, egp } from '@/lib/format'
import { requireRole } from '@/lib/session'
import { auditGroups, auditLog, LOG_PAGE, type Log } from '@/modules/analytics'
import { listMembers } from '@/modules/students'

/** أسماء مفهومة بدل أسماء العمليات في الكود */
const TEXT: Record<string, string> = {
  'announcement.publish': 'Published an announcement', 'announcement.remove': 'Removed an announcement', 'attempt.extend': 'Gave extra exam time', 'chat.mute': 'Stopped a student writing in chat', 'chat.unmute': 'Allowed a student to write in chat', 'chat.remove': 'Removed a chat message', 'chat.open': 'Resumed the class chat', 'chat.pause': 'Paused the class chat',
  'checkpoint.add': 'Added a cumulative exam', 'checkpoint.remove': 'Removed a cumulative exam', 'device.revoke': 'Removed a device', 'email.change': 'Changed their email', 'enrollment.activate': 'Activated a student', 'enrollment.block': 'Paused a student', 'enrollment.unblock': 'Reopened a student', 'enrollment.cancel': 'Cancelled a subscription', 'enrollment.renew': 'Renewed a subscription',
  'exam.delete': 'Deleted an exam', 'exam.extend_all': 'Extended an exam for everyone', 'exam.generate': 'Generated an exam', 'exam.publish': 'Published an exam', 'exam.schedule': 'Scheduled an exam', 'installment.due': 'Changed a payment date', 'password.change': 'Changed their password', 'password.link': 'Created a password link', 'payment.record': 'Recorded a payment', 'payment.reverse': 'Reversed a payment',
  'qa.hide': 'Hid a question or reply', 'question.rekey': 'Corrected a question’s answer', 'question.retire': 'Retired a question', 'question.revise': 'Edited a question', 'questions.import': 'Imported questions', 'recording.set': 'Added a recording', 'review.hide': 'Hid a course review', 'review.show': 'Showed a course review', 'session.autoclose': 'Class closed automatically', 'session.cancel': 'Cancelled a class', 'session.end': 'Ended a class', 'session.save': 'Saved a class', 'session.start': 'Started a class',
  'statement.issue': 'Issued a teacher statement', 'subject.save': 'Saved a course', 'subject.teacher.add': 'Added a teacher to a course', 'subject.teacher.remove': 'Removed a teacher from a course', 'teacher.change': 'Changed a student’s teacher', 'user.create': 'Created an account', 'user.disable': 'Closed an account', 'user.enable': 'Reopened an account', 'youtube.removed': 'Marked a YouTube copy as deleted',
}
const GROUP: Record<string, string> = { qa: 'Questions and replies', session: 'Classes', enrollment: 'Subscriptions', attempt: 'Exam time', checkpoint: 'Cumulative exams', installment: 'Payment dates', payment: 'Payments', question: 'Question bank', questions: 'Question imports', subject: 'Courses', user: 'Accounts', youtube: 'YouTube copies', chat: 'Class chat', device: 'Devices', exam: 'Exams', password: 'Passwords', email: 'Emails', recording: 'Recordings', review: 'Reviews', statement: 'Teacher statements', teacher: 'Teacher changes', announcement: 'Announcements' }
const detail = (l: Log) => [l.subject, typeof l.data.amount === 'number' && egp(l.data.amount), typeof l.data.minutes === 'number' && `${l.data.minutes} minutes`, typeof l.data.reason === 'string' && l.data.reason].filter(Boolean).join(', ')

export const metadata = { title: 'Activity log' }
export default async function Activity({ searchParams }: PageProps<'/staff/activity'>) {
  await requireRole('staff')
  const q = await searchParams
  const num = (v: unknown) => (typeof v === 'string' && /^\d{1,15}$/.test(v) ? Number(v) : undefined)
  const group = typeof q.group === 'string' && q.group ? q.group : undefined, actor = num(q.actor)
  const [rows, people, groups] = await Promise.all([auditLog({ actor, group, before: num(q.before) }), listMembers(null), auditGroups()])
  const older = new URLSearchParams({ ...(actor ? { actor: String(actor) } : {}), ...(group ? { group } : {}), before: String(rows.at(-1)?.id ?? '') })
  return <Page title="Activity log" sub="Every change made by the team and teachers. It cannot be edited.">
    <form className="card grid items-end gap-4 sm:grid-cols-[1fr_1fr_auto]"><Select label="Person" name="actor" defaultValue={actor ?? ''}><option value="">Everyone</option>{people.map((p) => <option key={p.id} value={p.id}>{p.full_name}</option>)}</Select><Select label="Type" name="group" defaultValue={group ?? ''}><option value="">All types</option>{groups.map(({ g }) => <option key={g} value={g}>{GROUP[g] ?? g}</option>)}</Select><button className="btn btn-line">Filter</button></form>
    <div className="card"><Table head={['When', 'Who', 'What', 'Details']} empty="Nothing matches.">{rows.map((l) => <tr key={l.id}><td className="whitespace-nowrap">{dateTime(l.at)}</td><td>{l.actor ?? 'Platform'}</td><td>{TEXT[l.action] ?? l.action}</td><td className="text-soft">{detail(l) || '-'}</td></tr>)}</Table></div>
    {rows.length === LOG_PAGE && <Link className="btn btn-line w-fit" href={`/staff/activity?${older}`}>Older</Link>}</Page>
}
