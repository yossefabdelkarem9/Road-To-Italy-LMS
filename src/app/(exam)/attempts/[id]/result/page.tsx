import Link from 'next/link'
import { redirect } from 'next/navigation'
import { declineAction } from '@/app/actions/student'
import { ActionForm } from '@/components/action-form'
import { ReviewList } from '@/components/review-list'
import { SaveQuestion } from '@/components/save-question'
import { StartExam } from '@/components/start-exam'
import { Bar, Brand, Html, Img, Tag } from '@/components/ui'
import { dateTime, percent, score } from '@/lib/format'
import { or404 } from '@/lib/page'
import { requireRole } from '@/lib/session'
import { attemptResult } from '@/modules/exams/attempts'
import { KIND_NAME } from '@/modules/exams/catalog'
import { savedCodes } from '@/modules/saved'

export const metadata = { title: 'Result' }
export default async function Result({ params }: PageProps<'/attempts/[id]/result'>) {
  const user = await requireRole('student')
  const id = Number((await params).id) || 0
  const r = await or404(attemptResult(user.id, id))
  if (!r) redirect(`/attempts/${id}`)
  const { attempt: a, exam, all, items } = r
  const saved = await savedCodes(user.id)
  const back = exam.lesson_id ? `/lessons/${exam.lesson_id}` : '/exams'
  const topics = [...Map.groupBy(items, (q) => q.topic ?? q.lesson)].map(([name, list]) => ({ name, right: list.filter((q) => q.correct).length, total: list.length })).toSorted((x, y) => x.right / x.total - y.right / y.total)
  const p = percent(a.score_tenths!, a.max_tenths!)
  const counts = [['Correct', a.correct_count!, 'bg-ok'], ['Wrong', a.wrong_count!, 'bg-rosso'], ['Blank', a.blank_count!, 'bg-edge']] as const
  const other = all.find((x) => x.id !== a.id && x.finished_at)
  return (
    <div className="min-h-dvh"><header className="border-b border-line bg-surface"><div className="wrap flex h-16 items-center justify-between gap-3"><Brand href="/learn" /><Link className="btn btn-line btn-sm" href={back}>{exam.lesson_id ? 'Back to the lesson' : 'Back to exams'}</Link></div></header>
    <main className="wrap grid gap-8 py-8 lg:py-10">
      <header><h1>{exam.title}</h1><p className="text-soft">{KIND_NAME[exam.kind]}{exam.max_attempts > 1 && `, attempt ${a.number}`}{a.status === 'expired' && ', time ran out before you submitted'}</p></header>
      <div className="grid items-start gap-8 lg:grid-cols-[20rem_minmax(0,1fr)]">
      <aside className="grid gap-6 rounded-lg border border-line bg-surface p-6 lg:sticky lg:top-6">
        <div className="relative mx-auto size-44"><svg viewBox="0 0 120 120" className="size-full -rotate-90" aria-hidden><circle cx="60" cy="60" r="52" fill="none" strokeWidth="9" className="stroke-line" /><circle cx="60" cy="60" r="52" fill="none" strokeWidth="9" strokeLinecap="round" pathLength="100" strokeDasharray={`${Math.max(0, p)} 100`} className={p > 0 ? 'stroke-azure' : 'stroke-transparent'} /></svg>
          <p className="absolute inset-0 grid place-content-center text-center"><span className="num font-display text-4xl font-semibold leading-tight">{score(a.score_tenths!)}</span><span className="num text-sm text-soft">of {a.max_tenths! / 10} ({p}%)</span></p></div>
        <div className="grid gap-3"><div className="flex h-2 gap-0.5 overflow-hidden rounded-full" aria-hidden>{counts.map(([n, v, c]) => v > 0 && <span key={n} className={c} style={{ flexGrow: v }} />)}</div>
          <dl className="num grid grid-cols-3 gap-2 text-center">{counts.map(([n, v, c]) => <div key={n}><dd className="font-display text-xl font-semibold">{v}</dd><dt className="flex items-center justify-center gap-1.5 text-sm text-soft"><span aria-hidden className={`size-2 rounded-full ${c}`} />{n}</dt></div>)}</dl></div>
        {other && <p className="border-t border-line pt-4 text-sm">Attempt {other.number}: {score(other.score_tenths!)} out of {other.max_tenths! / 10}. <Link className="link" href={`/attempts/${other.id}/result`}>View it</Link></p>}
        {topics.length > 1 && <section className="grid gap-3 border-t border-line pt-5"><h2 className="!text-base">Your result by topic</h2><ul className="grid gap-3">{topics.map((x) => <li key={x.name} className="grid gap-1 text-sm"><span className="flex justify-between gap-3"><bdi>{x.name}</bdi><span className="num text-soft">{x.right} of {x.total}</span></span><Bar value={percent(x.right, x.total)} label={x.name} /></li>)}</ul></section>}
      </aside>
      <div className="grid min-w-0 gap-6">
      {r.canRetry && <section className="card grid gap-4"><div><h2>You have a second attempt</h2><p className="text-soft">It has the questions you did not get right, plus new ones on the same topics. Answers and explanations appear after it.</p></div>
        <div className="flex flex-wrap items-start gap-3"><StartExam examId={exam.id} label="Start the second attempt" seconds={exam.duration_seconds} /><ActionForm action={declineAction} submit="Show me the answers instead" button="btn btn-line" hidden={{ attempt: all[0].id }} confirm="If you see the answers, you lose the second attempt. Are you sure?" /></div></section>}
      {!r.reveal && r.revealAt && <p className="rounded-md bg-sand px-4 py-3 text-ochre">Answers and explanations appear {dateTime(r.revealAt)}, once every student has finished.</p>}
      <ReviewList items={items.map((q) => ({ key: q.position, state: q.correct ? 'right' : q.blank ? 'blank' : 'wrong', node: <>
          <p className="flex flex-wrap items-center gap-2 text-sm"><b className="num font-medium">Question {q.position}</b><Tag tone={q.correct ? 'green' : q.blank ? 'gray' : 'red'}>{q.correct ? 'Correct' : q.blank ? 'Blank' : 'Wrong'}</Tag>{q.origin === 'retry' && <Tag tone="amber">From the first attempt</Tag>}<bdi className="text-soft">{q.topic ?? q.lesson}</bdi><span className="ms-auto"><SaveQuestion code={q.code} saved={saved.has(q.code)} /></span></p>
          <Html html={q.html} className="text-lg" />{q.image && <Img k={q.image} alt="Question image" />}
          <ul className="grid gap-2">{q.options.map((o, i) => { const ok = o.right || (o.chosen && q.correct); return <li key={o.id} className={`flex items-center gap-3 rounded-md border px-3 py-2.5 ${ok ? 'border-ok bg-ok-soft' : o.chosen ? 'border-rosso bg-blush' : 'border-line'}`}><span className="text-sm text-soft">{'ABCDE'[i]}</span><Html html={o.html} className="min-w-0 flex-1" />{(o.chosen || o.right) && <span className="shrink-0 text-xs font-medium">{[o.chosen && 'Your answer', o.right && 'Correct answer'].filter(Boolean).join(', ')}</span>}</li> })}</ul>
          {q.explanation && <div className="rounded-md bg-paper p-4"><p className="mb-1 text-sm font-medium">Explanation</p><Html html={q.explanation} /></div>}</> }))} />
      </div></div>
    </main></div>
  )
}
