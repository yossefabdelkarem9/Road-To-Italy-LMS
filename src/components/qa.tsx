import { askAction } from '@/app/actions/student'
import { hideAction, replyAction } from '@/app/actions/shared'
import { dateTime } from '@/lib/format'
import type { User } from '@/modules/auth'
import type { Question } from '@/modules/qa'
import { ActionForm } from './action-form'
import { Area, Empty, Fold, Img, Input, Tag } from './ui'

export function QuestionItem({ q, viewer }: { q: Question; viewer: User }) {
  const staff = viewer.role === 'staff'
  const canReply = staff || (viewer.role === 'teacher' && q.assigned_teacher_id === viewer.id)
  return (
    <li id={`q${q.id}`} className="grid scroll-mt-4 gap-3 rounded-lg border border-line bg-surface p-4 target:border-azure">
      <div className="flex flex-wrap items-center gap-2 text-sm text-soft"><b className="font-medium text-ink">{q.student}</b><time>{dateTime(q.asked_at)}</time>
        {q.hidden && <Tag>Hidden</Tag>}{!q.first_reply_at && (viewer.role === 'student' ? q.replies.length === 0 && <Tag tone="amber">Waiting for {q.teacher}</Tag> : <Tag tone={q.is_late ? 'red' : 'amber'}>{q.is_late ? `Late since ${dateTime(q.due_at)}` : `Reply due ${dateTime(q.due_at)}`}</Tag>)}</div>
      {q.body && <p className="whitespace-pre-wrap" dir="auto">{q.body}</p>}{q.image_key && <Img k={q.image_key} />}
      {q.replies.map((r) => <div key={r.id} className="grid gap-1.5 border-s-4 border-azure ps-3">
        <p className="flex flex-wrap items-center gap-2 text-sm text-soft"><b className="font-medium text-azure">{r.role === 'teacher' ? r.author : 'Admin'}</b><time>{dateTime(new Date(r.replied_at))}</time>{r.hidden && <Tag>Hidden</Tag>}</p>
        {r.body && <p className="whitespace-pre-wrap" dir="auto">{r.body}</p>}{r.image_key && <Img k={r.image_key} />}
        {staff && !r.hidden && <Fold title="Hide reply"><ActionForm action={hideAction} submit="Hide" button="btn btn-red btn-sm" hidden={{ reply: r.id }}><Input label="Reason" name="reason" required /></ActionForm></Fold>}
      </div>)}
      {canReply && <Fold title={staff ? 'Reply as the team' : q.first_reply_at ? 'Add a reply' : 'Reply to the question'} open={!staff && !q.first_reply_at}><ActionForm action={replyAction} submit="Send reply" hidden={{ question: q.id }} reset>
        <Area label="Reply" name="body" dir="auto" hint={staff ? 'Students see it, but it does not count as the teacher’s reply' : 'Every student sees it, and it cannot be edited after sending'} /><Input label="Image (optional)" name="image" type="file" accept="image/png,image/jpeg,image/webp" /></ActionForm></Fold>}
      {staff && !q.hidden && <Fold title="Hide question"><ActionForm action={hideAction} submit="Hide" button="btn btn-red btn-sm" hidden={{ question: q.id }}><Input label="Reason" name="reason" required /></ActionForm></Fold>}
    </li>
  )
}

export function QA({ sessionId, questions, viewer }: { sessionId: number; questions: Question[]; viewer: User }) {
  return (
    <section aria-label="Student questions" className="grid gap-4 p-4">
      {viewer.role === 'student' && <div className="border-b border-line pb-4"><ActionForm action={askAction} submit="Send question" button="btn btn-sm" hidden={{ session: sessionId }} reset>
        <Area label="Your question" name="body" rows={3} dir="auto" hint="It goes to your main teacher, and every student sees the reply without your name" /><Input label="Image (optional)" name="image" type="file" accept="image/png,image/jpeg,image/webp" /></ActionForm></div>}
      {questions.length === 0 ? <Empty>No questions on this class yet.</Empty> : <ul className="grid gap-3">{questions.map((q) => <QuestionItem key={q.id} q={q} viewer={viewer} />)}</ul>}
    </section>
  )
}
