import Link from 'next/link'
import { Page, Table, Tag } from '@/components/ui'
import { cohortContext } from '@/lib/staff'
import { teacherStudents } from '@/modules/reports'

export const metadata = { title: 'My students' }
export default async function Students() {
  const { user, cohort } = await cohortContext('teacher')
  const rows = await teacherStudents(user.id, cohort.id)
  return <Page title="My students" sub="Students who chose you as their main teacher. Averages use first attempts in your subject."><div className="card"><Table head={['Student', 'Courses', 'Exams', 'Average']} empty="No students yet.">{rows.map((s) => <tr key={s.id}><td><Link className="link" href={`/teacher/students/${s.id}`}>{s.full_name}</Link></td><td>{s.subjects}</td><td className="num">{s.exams}</td><td>{s.avg === null ? '-' : <Tag tone={s.avg >= 70 ? 'green' : 'red'}>{s.avg}%</Tag>}</td></tr>)}</Table></div></Page>
}
