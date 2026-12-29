import { Pin } from 'lucide-react'
import { announceAction, pinAnnouncementAction, removeAnnouncementAction } from '@/app/actions/shared'
import { dateTime } from '@/lib/format'
import type { Announcement } from '@/modules/announcements'
import { ActionForm } from './action-form'
import { Area, Empty, Input, Section, Select, Tag } from './ui'

export function AnnouncementList({ rows, manage }: { rows: Announcement[]; manage?: (a: Announcement) => boolean }) {
  if (!rows.length) return <Empty>No announcements yet.</Empty>
  return <ul className="grid gap-4">{rows.map((a) => <li key={a.id} className="card grid gap-3">
    <div><p className="flex flex-wrap items-center gap-2 text-sm text-soft">{a.pinned && <span className="inline-flex items-center gap-1 text-ochre"><Pin aria-hidden className="size-4" strokeWidth={1.75} />Pinned</span>}<Tag tone={a.subject ? 'blue' : 'gray'}>{a.subject ?? 'Everyone'}</Tag><span>{a.author}, {dateTime(a.created_at)}</span></p><h2 className="mt-2" dir="auto">{a.title}</h2></div>
    <p className="max-w-prose whitespace-pre-wrap" dir="auto">{a.body}</p>
    {manage?.(a) && <div className="flex flex-wrap gap-2 border-t border-line pt-3"><ActionForm action={pinAnnouncementAction} submit={a.pinned ? 'Unpin' : 'Pin to top'} button="btn btn-line btn-sm" hidden={{ id: a.id, on: a.pinned ? 0 : 1 }} /><ActionForm action={removeAnnouncementAction} submit="Remove" button="btn btn-line btn-sm" hidden={{ id: a.id }} confirm="Remove this announcement for everyone?" /></div>}</li>)}</ul>
}

export function AnnounceForm({ subjects, everyone }: { subjects: { id: number; name: string }[]; everyone: boolean }) {
  return <Section title="New announcement" note="Students get a notification as soon as you publish."><ActionForm action={announceAction} submit="Publish" reset>
    <div className="grid gap-4 sm:grid-cols-[1fr_16rem]"><Input label="Title" name="title" maxLength={120} required dir="auto" /><Select label="About" name="subject">{everyone && <option value="">The whole programme</option>}{subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></div>
    <Area label="Message" name="body" maxLength={4000} required dir="auto" /><label className="flex items-center gap-2.5"><input type="checkbox" name="pinned" className="size-5" />Keep it pinned at the top</label></ActionForm></Section>
}
