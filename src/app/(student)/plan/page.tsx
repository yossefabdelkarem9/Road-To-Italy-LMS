import { Trash2 } from 'lucide-react'
import Link from 'next/link'
import { removeTaskAction, taskAction, taskDoneAction } from '@/app/actions/student'
import { ActionForm } from '@/components/action-form'
import { Icon, type IconName } from '@/components/icon'
import { TaskButton } from '@/components/task-button'
import { Empty, Input, Page, Section } from '@/components/ui'
import { date, time } from '@/lib/format'
import { openStudent } from '@/lib/student'
import { bucket, plan, type Bucket, type PlanItem } from '@/modules/plan'

export const metadata = { title: 'Study plan' }
const ICON: Record<PlanItem['kind'], IconName> = { lesson: 'book', class: 'video', exam: 'exam', payment: 'money', own: 'plan' }
const ORDER: Bucket[] = ['Overdue', 'Today', 'Next 7 days', 'Later']
const shortDay = (d: string) => new Date(d).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })
export default async function PlanPage() {
  const { user, enrollment, cohort } = await openStudent()
  const { items, today, done } = await plan(user.id, enrollment.id, cohort.id)
  const groups = Map.groupBy(items, (i) => bucket(i.day, today))
  return <Page title="Study plan" sub="The next step of every lesson, your classes and exams, and your own tasks." actions={<Link className="btn btn-line" href="/calendar">Open calendar</Link>}>
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="grid gap-6">{items.length === 0 && <div className="card"><Empty>Nothing is due. Add a task of your own, or go over your mistakes in Practice.</Empty></div>}
        {ORDER.filter((b) => groups.has(b)).map((b) => <section key={b} className="grid gap-2"><h2 className={b === 'Overdue' ? 'text-rosso' : ''}>{b} <span className="num text-base font-normal text-soft">{groups.get(b)!.length}</span></h2>
          <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface">{groups.get(b)!.map((i) => <li key={i.key} className="flex items-center gap-3 px-4 py-3 sm:px-5">
            {i.task ? <TaskButton action={taskDoneAction} id={i.task} on label={`Mark “${i.title}” as done`} className="grid size-6 shrink-0 place-items-center rounded-md border-2 border-edge hover:border-ok" /> : <Icon name={ICON[i.kind]} className="size-6 text-azure" />}
            <div className="min-w-0 flex-1">{i.href ? <Link className="font-medium text-ink no-underline hover:text-azure" href={i.href}>{i.title}</Link> : <span className="font-medium" dir="auto">{i.title}</span>}<p className="text-sm text-soft">{i.sub}</p></div>
            <span className="shrink-0 text-end text-sm text-soft">{b === 'Today' ? (i.at ? time(i.at) : 'Today') : <>{shortDay(i.day)}{i.at && <><br />{time(i.at)}</>}</>}</span>
            {i.task && <TaskButton action={removeTaskAction} id={i.task} label={`Delete “${i.title}”`} className="icon-btn !size-8 shrink-0"><Trash2 aria-hidden className="size-4" /></TaskButton>}</li>)}</ul></section>)}
        {done.length > 0 && <section className="grid gap-2"><h2>Done this week</h2><ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface">{done.map((t) => <li key={t.id} className="flex items-center gap-3 px-4 py-3 text-soft sm:px-5"><TaskButton action={taskDoneAction} id={t.id} on={false} checked label={`Mark “${t.title}” as not done`} className="grid size-6 shrink-0 place-items-center rounded-md bg-ok text-white" /><span className="line-through" dir="auto">{t.title}</span></li>)}</ul></section>}
      </div>
      <Section title="Add a task"><ActionForm action={taskAction} submit="Add task" reset><Input label="Task" name="title" maxLength={160} placeholder="Revise meiosis" required dir="auto" /><Input label="Day" name="due_on" type="date" min={today} defaultValue={today} required /></ActionForm><p className="text-sm text-soft">Your IMAT is on {date(cohort.ends_on)}.</p></Section>
    </div>
  </Page>
}
