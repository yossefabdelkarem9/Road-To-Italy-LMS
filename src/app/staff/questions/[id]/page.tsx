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
  return <Page title={q.code} back={{ href: '/staff/questions', label: 'Question bank' }} sub={<>{q.lesson}{q.topic && <>, <bdi>{q.topic}</bdi></>}, source: <bdi>{q.source}</bdi>, version {q.version}, appeared in {q.uses} attempts</>} actions={<Tag tone={q.pool === 'full_exam' ? 'dark' : 'gray'}>{q.pool === 'full_exam' ? 'Reserved for full mocks' : q.level === 'easy' ? 'Easy' : 'Hard'}</Tag>}>
    <Section title="As the student sees it"><Html html={renderText(q.stem)} className="text-lg" />{q.image_key && <Img k={q.image_key} alt="Question image" />}<ol className="grid gap-2">{q.options.map((o, i) => <li key={i} className={`flex gap-3 rounded-lg border px-3 py-2 ${i + 1 === q.answer ? 'border-ok bg-ok-soft' : 'border-line'}`}><span className="text-soft">{'ABCDE'[i]}</span><Html html={renderText(o)} /></li>)}</ol><div className="rounded-lg bg-paper p-3"><Html html={renderText(q.explanation)} /></div></Section>
    <Section title="Is the correct answer wrong?" note="This changes the key and regrades every past attempt."><ActionForm action={A.answerKeyAction} submit="Correct and regrade" button="btn btn-line" hidden={{ id: q.id }} confirm="Scores of students who answered this question will change. Are you sure?"><Select label="Correct answer" name="answer" defaultValue={q.answer}>{q.options.map((_, i) => <option key={i} value={i + 1}>{'ABCDE'[i]}</option>)}</Select></ActionForm></Section>
    <Section title="Edit text" note="This creates a new version. Past attempts keep the text the student saw."><Fold title="Edit"><ActionForm action={A.reviseQuestionAction} submit="Save new version" hidden={{ id: q.id }}><Area label="Question" name="stem" defaultValue={q.stem} required />{q.options.map((o, i) => <Input key={i} label={`option ${'ABCDE'[i]}${i + 1 === q.answer ? ' (correct)' : ''}`} name={`option_${i + 1}`} defaultValue={o} required />)}<Area label="Explanation" name="explanation" dir="auto" defaultValue={q.explanation} required /><Input label="Topic" name="topic" dir="auto" defaultValue={q.topic ?? ''} /><Select label="Difficulty" name="level" defaultValue={q.level}><option value="easy">Easy</option><option value="hard">Hard</option></Select></ActionForm></Fold>
      <Fold title="Remove from the bank"><ActionForm action={A.retireQuestionAction} submit="Remove" button="btn btn-red" hidden={{ id: q.id }} confirm="It will not appear in new exams. Are you sure?" /></Fold></Section></Page>
}
