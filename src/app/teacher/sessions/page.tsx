import Link from 'next/link'
import { SessionTag } from '@/components/session-tag'
import { Page, Table } from '@/components/ui'
import { dateTime } from '@/lib/format'
import { cohortContext } from '@/lib/staff'
import { allSessions } from '@/modules/sessions'

export const metadata = { title: 'Classes' }
export default async function Sessions() {
  const { user, cohort } = await cohortContext('teacher')
  const rows = (await allSessions(cohort.id, user.id)).filter((s) => s.status !== 'cancelled')
  return <Page title="Classes" sub="Every class in your subjects, yours and your colleagues’"><div className="card"><Table head={['Lesson', 'Teacher', 'Date', 'Status']} empty="No classes yet.">{rows.map((s) => <tr key={s.id}><td><Link className="link" href={`/teacher/sessions/${s.id}`}>{s.lesson}</Link><br /><span className="text-soft">{s.subject}</span></td><td>{s.teacher}</td><td className="whitespace-nowrap">{dateTime(s.scheduled_start)}</td><td><SessionTag s={s} /></td></tr>)}</Table></div></Page>
}
