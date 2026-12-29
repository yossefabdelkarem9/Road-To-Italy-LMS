import type { responseStats } from '@/modules/qa'
import { Table, Tag } from './ui'

const span = (m: number | null) => (m === null ? '-' : m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} m`)
export const ResponseStats = ({ rows }: { rows: Awaited<ReturnType<typeof responseStats>> }) => (
  <Table head={['Teacher', 'Question count', 'Replied', 'Late or unanswered', 'Average reply time']} empty="No questions yet.">{rows.map((r) => <tr key={r.teacher_id}><td>{r.teacher}</td><td className="num">{r.total}</td><td className="num">{r.answered}</td><td>{r.late ? <Tag tone="red">{r.late}</Tag> : <Tag tone="green">0</Tag>}</td><td className="whitespace-nowrap">{span(r.avg_minutes)}</td></tr>)}</Table>
)
