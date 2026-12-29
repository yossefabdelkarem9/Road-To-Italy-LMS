import Link from 'next/link'
import { dateTime, percent } from '@/lib/format'
import { KIND_NAME } from '@/modules/exams/catalog'
import type { ScoreRow } from '@/modules/reports'
import { Bar, Empty, Score } from './ui'

export function Accuracy({ rows }: { rows: { subject_id: number; subject: string; correct: number; total: number }[] }) {
  if (!rows.length) return <Empty>It appears after your first exam.</Empty>
  return <ul className="grid gap-4">{rows.map((r) => { const p = percent(r.correct, r.total); return <li key={r.subject_id} className="grid gap-1.5"><span className="flex justify-between gap-3"><b className="font-medium">{r.subject}</b><span className="num text-sm">{p}% correct <span className="text-soft">({r.correct} of {r.total})</span></span></span><Bar value={p} label={r.subject} /></li> })}</ul>
}

export function Weak({ rows, link }: { rows: { lesson_id: number; subject: string; lesson: string; topic: string; correct: number; total: number }[]; link?: boolean }) {
  if (!rows.length) return <Empty>No clear weak topics so far.</Empty>
  return <ul className="divide-y divide-line">{rows.map((r) => <li key={`${r.lesson_id}-${r.topic}`} className="flex flex-wrap items-baseline justify-between gap-x-4 py-2.5"><span><bdi className="font-medium">{r.topic}</bdi><br /><span className="text-sm text-soft">{r.subject}, {link ? <Link className="link" href={`/lessons/${r.lesson_id}`}>{r.lesson}</Link> : r.lesson}</span></span><span className="num text-sm text-rosso">{r.correct} of {r.total} correct</span></li>)}</ul>
}

/** المحاولتين جنب بعض لكل امتحان */
export function Scores({ rows, link }: { rows: ScoreRow[]; link?: boolean }) {
  const exams = [...Map.groupBy(rows, (r) => r.exam_id).values()]
  if (!exams.length) return <Empty>No exams yet.</Empty>
  return <ul className="divide-y divide-line">{exams.map((list) => {
    const e = list[0]
    return <li key={e.exam_id} className="grid gap-2 py-3 sm:grid-cols-[1fr_auto] sm:items-center">
      <span><b className="font-medium">{e.title}</b><br /><span className="text-sm text-soft">{KIND_NAME[e.kind]}{e.subject ? `, ${e.subject}` : ''}, {dateTime(e.finished_at)}</span></span>
      <span className="grid gap-1.5">{[1, 2].map((n) => { const a = list.find((x) => x.number === n); return a && <span key={n} className="flex flex-wrap items-center gap-x-3 text-sm"><span className="w-12 text-soft">{n === 1 ? '1st' : '2nd'}</span><Score value={a.score} max={a.max} />{link && <Link className="link" href={`/attempts/${a.attempt_id}/result`}>Review</Link>}</span> })}</span></li>
  })}</ul>
}
