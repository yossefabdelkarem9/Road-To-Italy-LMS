import { closeTicketAction, ticketReplyAction } from '@/app/actions/shared'
import { dateTime } from '@/lib/format'
import type { User } from '@/modules/auth'
import type { Message, Status, Ticket } from '@/modules/support'
import { ActionForm } from './action-form'
import { Area, Avatar, Img, Input, Tag } from './ui'

/** نفس الحالة بكلام يفهمه كل طرف */
export function StatusTag({ s, staff }: { s: Status; staff?: boolean }) {
  return s === 'closed' ? <Tag>Closed</Tag> : (s === 'open') === !!staff ? <Tag tone="amber">{staff ? 'Waiting for us' : 'Team replied'}</Tag> : <Tag tone="blue">{staff ? 'Waiting for them' : 'Waiting for the team'}</Tag>
}
export function Thread({ t, viewer }: { t: Ticket & { thread: Message[] }; viewer: User }) {
  const staff = viewer.role === 'staff'
  return <div className="grid gap-4">
    <ol className="grid gap-4">{t.thread.map((m) => <li key={m.id} className={`card flex gap-4 ${m.role === 'staff' ? '!bg-sky' : ''}`}><Avatar name={m.author} /><div className="grid min-w-0 flex-1 gap-2"><p className="flex flex-wrap items-baseline gap-x-3 text-sm"><b className="text-base font-medium">{m.author_id === viewer.id ? 'You' : m.author}</b>{m.role === 'staff' && m.author_id !== viewer.id && <span className="text-soft">Team</span>}<time className="text-soft">{dateTime(m.sent_at)}</time></p>
      <p className="whitespace-pre-wrap [overflow-wrap:anywhere]" dir="auto">{m.body}</p>{m.image_key && <Img k={m.image_key} />}</div></li>)}</ol>
    <section className="card grid gap-4"><h2>{t.status === 'closed' ? 'Write to open it again' : 'Reply'}</h2>
      <ActionForm action={ticketReplyAction} submit="Send reply" reset hidden={{ id: t.id }}><Area label="Message" name="body" rows={4} maxLength={4000} required dir="auto" /><Input label="Image (optional)" name="image" type="file" accept="image/png,image/jpeg,image/webp" hint="PNG, JPG or WebP, up to 5MB" /></ActionForm>
      {t.status !== 'closed' && <div className="border-t border-line pt-4"><ActionForm action={closeTicketAction} submit={staff ? 'Close request' : 'It is solved, close the request'} button="btn btn-line btn-sm" hidden={{ id: t.id }} /></div>}</section>
  </div>
}
