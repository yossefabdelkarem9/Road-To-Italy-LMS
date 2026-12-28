import * as A from '@/app/actions/staff'
import { ActionForm } from '@/components/action-form'
import { Area, Fold, Html, Img, Input, Page, Section, Select, Tag } from '@/components/ui'
import { renderText } from '@/lib/math'
import { or404 } from '@/lib/page'
import { requireRole } from '@/lib/session'
import { getQuestion } from '@/modules/bank'

export default async function QuestionPage({ params }: PageProps<'/staff/questions/[id]'>) {
  await requireRole('staff')
  const q = await or404(getQuestion(Number((await params).id) || 0))
  return <Page title={q.code} sub={<>{q.lesson}{q.topic && <> · <bdi>{q.topic}</bdi></>} · المصدر: <bdi>{q.source}</bdi> · نسخة {q.version} · ظهر في {q.uses} محاولة</>} actions={<Tag tone={q.pool === 'full_exam' ? 'dark' : 'gray'}>{q.pool === 'full_exam' ? 'محجوز للشامل' : q.level === 'easy' ? 'سهل' : 'صعب'}</Tag>}>
    <Section title="زي ما الطالب بيشوفه"><Html html={renderText(q.stem)} className="text-lg" />{q.image_key && <Img k={q.image_key} alt="صورة السؤال" />}<ol className="grid gap-2" dir="ltr">{q.options.map((o, i) => <li key={i} className={`flex gap-3 rounded-lg border px-3 py-2 ${i + 1 === q.answer ? 'border-pine bg-leaf' : 'border-line'}`}><span className="text-soft">{'ABCDE'[i]}</span><Html html={renderText(o)} /></li>)}</ol><div className="rounded-lg bg-mist p-3"><Html html={renderText(q.explanation)} /></div></Section>
    <Section title="الإجابة الصح غلط؟" note="بيغير المفتاح، ويعيد تصحيح كل المحاولات اللي فاتت."><ActionForm action={A.answerKeyAction} submit="صلّح وأعد التصحيح" button="btn btn-line" hidden={{ id: q.id }} confirm="درجات الطلبة اللي حلوا السؤال هتتغير. متأكد؟"><Select label="الإجابة الصح" name="answer" defaultValue={q.answer}>{q.options.map((_, i) => <option key={i} value={i + 1}>{'ABCDE'[i]}</option>)}</Select></ActionForm></Section>
    <Section title="تعديل النص" note="بيعمل نسخة جديدة. المحاولات القديمة بتفضل على النص اللي الطالب شافه."><Fold title="عدّل"><ActionForm action={A.reviseQuestionAction} submit="احفظ نسخة جديدة" hidden={{ id: q.id }}><Area label="السؤال" name="stem" dir="ltr" defaultValue={q.stem} required />{q.options.map((o, i) => <Input key={i} label={`الاختيار ${'ABCDE'[i]}${i + 1 === q.answer ? ' (الصح)' : ''}`} name={`option_${i + 1}`} dir="ltr" defaultValue={o} required />)}<Area label="الشرح" name="explanation" dir="auto" defaultValue={q.explanation} required /><Input label="النقطة" name="topic" dir="auto" defaultValue={q.topic ?? ''} /><Select label="الصعوبة" name="level" defaultValue={q.level}><option value="easy">سهل</option><option value="hard">صعب</option></Select></ActionForm></Fold>
      <Fold title="شيل السؤال من البنك"><ActionForm action={A.retireQuestionAction} submit="شيله" button="btn btn-red" hidden={{ id: q.id }} confirm="مش هيظهر في امتحانات جديدة. متأكد؟" /></Fold></Section></Page>
}
