import { Bar, Empty, Html, Page, Tag } from '@/components/ui'
import { renderText } from '@/lib/math'
import { cohortContext } from '@/lib/staff'
import { hardQuestions } from '@/modules/reports'

export const metadata = { title: 'Most got it wrong' }
export default async function Hard() {
  const { user, cohort } = await cohortContext('teacher')
  const rows = await hardQuestions(user.id, cohort.id)
  return <Page title="Questions most of your students got wrong" sub="First attempts, with at least 5 answers. A blank counts as wrong.">
    {rows.length === 0 ? <Empty>No questions have reached this level yet.</Empty> : <ol className="grid gap-4">{rows.map((q) => <li key={q.id} className="card grid gap-3">
      <p className="flex flex-wrap items-center gap-2 text-sm"><Tag tone="red">{q.wrong} out of {q.total} got it wrong</Tag><span className="text-soft">{q.lesson}{q.topic && <>, <bdi>{q.topic}</bdi></>}</span></p><Html html={renderText(q.stem)} />
      <ul className="grid gap-2.5">{q.options.map((o, i) => { const p = Math.round((100 * o.n) / q.total); return <li key={i} className="grid gap-1"><span className="flex justify-between gap-3"><span className="flex gap-2"><Html html={renderText(o.body)} />{o.right && <Tag tone="green">Correct</Tag>}</span><span className="num text-sm">{p}%</span></span><Bar value={p} good={o.right} label={`Option ${'ABCDE'[i]}`} /></li> })}</ul></li>)}</ol>}
  </Page>
}
