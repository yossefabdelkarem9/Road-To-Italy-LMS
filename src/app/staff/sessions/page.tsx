import Link from 'next/link'
import { SessionForm } from '@/components/session-form'
import { SessionTag } from '@/components/session-tag'
import { Fold, Page, Table } from '@/components/ui'
import { dateTime } from '@/lib/format'
import { cohortContext } from '@/lib/staff'
import { allSessions } from '@/modules/sessions'

export const metadata = { title: 'Classes' }
export default async function Sessions() {
  const { cohort } = await cohortContext('staff')
  const rows = await allSessions(cohort.id)
  return <Page title="Classes"><div className="card"><Fold title="Add class" open={rows.length === 0}><SessionForm cohortId={cohort.id} /></Fold></div>
    <div className="card"><Table head={['Lesson', 'Teacher', 'Date', 'Status']} empty="No classes yet.">{rows.map((s) => <tr key={s.id}><td><Link className="link" href={`/staff/sessions/${s.id}`}>{s.lesson}</Link><br /><span className="text-soft">{s.subject}</span></td><td>{s.teacher}</td><td className="whitespace-nowrap">{dateTime(s.scheduled_start)}</td><td><SessionTag s={s} /></td></tr>)}</Table></div></Page>
}
