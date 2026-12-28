import Link from 'next/link'
import { ExamCard } from '@/components/exam-card'
import { MiniLine } from '@/components/line'
import { daysLeft, Empty, Tag } from '@/components/ui'
import { cairoDay, date, day, time } from '@/lib/format'
import { openStudent } from '@/lib/student'
import { sql } from '@/lib/db'
import { lessonStates, steps, type Step } from '@/modules/exams/journey'
import { cardState, studentExams } from '@/modules/exams/list'
import { upcoming } from '@/modules/sessions'

const DO: Record<Step['key'], string> = { session: 'احضر الحصة', simple: 'حل الامتحان البسيط', file: 'ذاكر الملف', hard: 'حل الامتحان الصعب', cumulative: 'حل التراكمي' }

export default async function Today() {
  const { user, enrollment, cohort } = await openStudent()
  const [sessions, lessons, exams, [due]] = await Promise.all([
    upcoming(cohort.id, { limit: 4 }), lessonStates(user.id, cohort.id, { startedOnly: true }), studentExams(user.id, cohort.id),
    sql<{ due_on: string }[]>`SELECT i.due_on FROM installments i WHERE i.enrollment_id = ${enrollment.id} AND i.amount_piastres > coalesce((SELECT sum(amount_piastres) FROM payments p WHERE p.installment_id = i.id), 0)
      AND (now() AT TIME ZONE 'Africa/Cairo')::date >= i.due_on - ${cohort.reminder_days}::int ORDER BY i.due_on LIMIT 1`,
  ])
  const live = sessions.filter((s) => s.status === 'live')
  const next = sessions.filter((s) => s.status !== 'live')
  const todo = lessons.map((l) => ({ l, st: steps(l) })).map((x) => ({ ...x, now: x.st.find((s) => s.state === 'current') })).filter((x) => x.now)
  const open = exams.filter((e) => ['open', 'running', 'retry'].includes(cardState(e)))
  const left = daysLeft(cohort.ends_on, cairoDay())
  return (
    <div className="grid gap-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <h1>أهلًا {user.full_name.split(' ')[0]}</h1>
        {left.n > 0 && <p className="text-soft">فاضل <b className="num font-display text-2xl font-semibold text-pine">{left.text}</b> على IMAT</p>}
      </header>
      {due && <p className="rounded-lg bg-sand px-4 py-3 text-ochre">ميعاد الدفعة الجاية {date(due.due_on)}. <Link className="font-medium underline" href="/account">التفاصيل</Link></p>}
      {live.map((s) => (
        <Link key={s.id} href={`/sessions/${s.id}`} className="grid gap-1 rounded-xl bg-rosso p-5 text-white no-underline hover:bg-[#a92819]">
          <span className="text-sm">لايف دلوقتي · {s.subject}</span><span className="font-display text-xl font-semibold">{s.lesson}</span><span>{s.teacher}</span><span className="mt-2 w-fit rounded-lg bg-white px-4 py-2 font-medium text-rosso">ادخل الحصة</span>
        </Link>
      ))}
      <section className="grid gap-3"><h2>كمّل رحلتك</h2>
        {todo.length === 0 ? <Empty>{lessons.length ? 'خلصت كل اللي عليك في الدروس. برافو.' : 'أول ما أول حصة تخلص، خطواتك هتظهر هنا.'}</Empty> : <ul className="card divide-y divide-line !py-0">{todo.slice(0, 6).map(({ l, st, now }) => (
          <li key={l.id}><Link href={`/lessons/${l.id}`} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3.5 text-ink no-underline">
            <span className="min-w-0"><b className="font-medium">{l.title}</b> <span className="text-sm text-soft">{l.subject}</span><br /><span className="font-medium text-rosso">{DO[now!.key]}</span></span><MiniLine states={st.map((s) => s.state)} /></Link></li>))}</ul>}
        {todo.length > 6 && <Link className="link" href="/subjects">باقي الدروس ({todo.length - 6})</Link>}
      </section>
      {open.length > 0 && <section className="grid gap-3"><h2>امتحانات مفتوحة</h2><ul className="grid gap-3 md:grid-cols-2">{open.slice(0, 4).map((e) => <ExamCard key={e.id} e={e} />)}</ul></section>}
      <section className="grid gap-3"><h2>الحصص الجاية</h2>
        {next.length === 0 ? <Empty>مفيش حصص متحددة لسه.</Empty> : <ul className="card divide-y divide-line !py-0">{next.map((s) => (
          <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-3.5"><span><b className="font-medium">{s.lesson}</b><br /><span className="text-sm text-soft">{s.subject} · {s.teacher}</span></span><span className="text-sm">{day(s.scheduled_start)} <Tag tone="green">{time(s.scheduled_start)}</Tag></span></li>))}</ul>}
      </section>
    </div>
  )
}
