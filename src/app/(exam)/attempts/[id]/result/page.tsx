import Link from 'next/link'
import { redirect } from 'next/navigation'
import { declineAction } from '@/app/actions/student'
import { ActionForm } from '@/components/action-form'
import { startNote } from '@/components/exam-card'
import { StartExam } from '@/components/start-exam'
import { Html, Img, Tag } from '@/components/ui'
import { dateTime, percent, score } from '@/lib/format'
import { or404 } from '@/lib/page'
import { requireRole } from '@/lib/session'
import { attemptResult } from '@/modules/exams/attempts'
import { KIND_AR } from '@/modules/exams/catalog'

export const metadata = { title: 'النتيجة' }
export default async function Result({ params }: PageProps<'/attempts/[id]/result'>) {
  const user = await requireRole('student')
  const id = Number((await params).id) || 0
  const r = await or404(attemptResult(user.id, id))
  if (!r) redirect(`/attempts/${id}`)
  const { attempt: a, exam, all, items } = r
  const back = exam.lesson_id ? `/lessons/${exam.lesson_id}` : '/exams'
  const other = all.find((x) => x.id !== a.id && x.finished_at)
  return (
    <main className="mx-auto grid max-w-3xl gap-6 px-4 py-6 md:py-10">
      <Link className="link w-fit" href={back}>{exam.lesson_id ? 'رجوع للدرس' : 'رجوع للامتحانات'}</Link>
      <header className="grid gap-5 rounded-xl bg-pine-deep p-6 text-white">
        <div><h1>{exam.title}</h1><p className="text-white/80">{KIND_AR[exam.kind]}{exam.max_attempts > 1 && ` · المحاولة ${a.number === 1 ? 'الأولى' : 'التانية'}`}{a.status === 'expired' && ' · الوقت خلص'}</p></div>
        <p className="font-display"><span className="num text-5xl font-semibold">{score(a.score_tenths!)}</span> <span className="text-lg text-white/80">من {a.max_tenths! / 10} ({percent(a.score_tenths!, a.max_tenths!)}%)</span></p>
        <dl className="num flex flex-wrap gap-x-6 gap-y-1">{[['صح', a.correct_count], ['غلط', a.wrong_count], ['فاضي', a.blank_count]].map(([k, v]) => <div key={k} className="flex gap-2"><dt className="text-white/75">{k}</dt><dd className="font-semibold">{v}</dd></div>)}</dl>
        {other && <p className="text-sm">المحاولة {other.number === 1 ? 'الأولى' : 'التانية'}: {score(other.score_tenths!)} من {other.max_tenths! / 10} <Link className="ms-2 text-white underline" href={`/attempts/${other.id}/result`}>شوفها</Link></p>}
      </header>
      {r.canRetry && <section className="card grid gap-4"><div><h2>لسه ليك محاولة تانية</h2><p className="text-soft">فيها اللي ماجاوبتوش صح، وأسئلة جديدة على نفس النقط. الإجابات والشرح بيظهروا بعدها.</p></div>
        <div className="flex flex-wrap items-start gap-3"><StartExam examId={exam.id} label="ابدأ المحاولة التانية" note={startNote(exam.duration_seconds)} /><ActionForm action={declineAction} submit="وريني الإجابات بدالها" button="btn btn-line" hidden={{ attempt: all[0].id }} confirm="لو شفت الإجابات، المحاولة التانية هتتلغي. متأكد؟" /></div></section>}
      {!r.reveal && r.revealAt && <p className="rounded-lg bg-sand px-4 py-3 text-ochre">الإجابات والشرح هيظهروا {dateTime(r.revealAt)}، بعد ما كل الطلبة يخلصوا.</p>}
      <ol className="grid gap-4">{items.map((q) => (
        <li key={q.position} className="card grid gap-3">
          <p className="flex flex-wrap items-center gap-2 text-sm"><b className="num font-medium">سؤال {q.position}</b><Tag tone={q.correct ? 'green' : q.blank ? 'gray' : 'red'}>{q.correct ? 'صح' : q.blank ? 'فاضي' : 'غلط'}</Tag>{q.origin === 'retry' && <Tag tone="amber">من المحاولة الأولى</Tag>}<bdi className="text-soft">{q.topic ?? q.lesson}</bdi></p>
          <Html html={q.html} />{q.image && <Img k={q.image} alt="صورة السؤال" />}
          <ul className="grid gap-1.5" dir="ltr">{q.options.map((o, i) => <li key={o.id} className={`flex items-center gap-2.5 rounded-lg border px-3 py-2 ${o.right ? 'border-pine bg-leaf' : o.chosen ? (q.correct ? 'border-pine bg-leaf' : 'border-rosso bg-blush') : 'border-line'}`}><span className="text-sm text-soft">{'ABCDE'[i]}</span><Html html={o.html} className="min-w-0 flex-1" />{(o.chosen || o.right) && <span dir="rtl" className="shrink-0 text-xs">{[o.chosen && 'إجابتك', o.right && 'الصح'].filter(Boolean).join(' · ')}</span>}</li>)}</ul>
          {q.explanation && <div className="rounded-lg bg-mist p-3"><p className="mb-1 text-sm font-medium">الشرح</p><Html html={q.explanation} /></div>}
        </li>))}</ol>
    </main>
  )
}
