'use client'
import { Pencil, Trash2 } from 'lucide-react'
import { startTransition, useState, useTransition } from 'react'
import { deleteNoteAction, saveNoteAction } from '@/app/actions/student'
import { clock } from '@/lib/format'
import type { Note } from '@/modules/notes'
import { ActionForm } from './action-form'

/** ملاحظات الطالب على الدرس. وقت اللايف بيتكتب لوحده، وفي التسجيل بيكتبه بنفسه */
export function Notes({ notes, lessonId, sessionId, startedAt }: { notes: Note[]; lessonId: number; sessionId?: number; startedAt?: number | null }) {
  const [at, setAt] = useState('')
  return <div className="grid gap-4 p-4">
    <div onFocus={() => { if (startedAt && !at) setAt(clock(Math.max(0, Math.floor((Date.now() - startedAt) / 1000)))) }}>
      <ActionForm action={async (s, f) => { const r = await saveNoteAction(s, f); if (r?.ok) startTransition(() => setAt('')); return r }} submit="Save note" button="btn btn-sm" className="grid gap-3" hidden={{ lesson: lessonId, ...(sessionId ? { session: sessionId } : {}) }} reset>
        <label className="field"><span>New note</span><textarea className="input" name="body" rows={3} dir="auto" required placeholder="Only you can see your notes" /></label>
        {sessionId && <label className="flex items-center gap-3 text-sm"><span className="text-soft">Time in the video</span><input className="input num !w-24" name="at" value={at} onChange={(e) => setAt(e.target.value)} placeholder="12:30" inputMode="text" /></label>}
      </ActionForm>
    </div>
    {notes.length === 0 ? <p className="text-sm text-soft">Your notes on this lesson will be listed here, and all your notes are on the Notes page.</p> : <ul className="grid gap-3">{notes.map((n) => <NoteItem key={n.id} n={n} />)}</ul>}
  </div>
}

export function NoteItem({ n }: { n: Note }) {
  const [edit, setEdit] = useState(false)
  const [busy, go] = useTransition()
  if (edit) return <li className="rounded-md border border-azure p-3"><ActionForm action={async (s, f) => { const r = await saveNoteAction(s, f); if (r?.ok) setEdit(false); return r }} submit="Save changes" button="btn btn-sm" className="grid gap-3" hidden={{ id: n.id, lesson: n.lesson_id, at: n.at_seconds === null ? '' : clock(n.at_seconds) }}>
    <label className="field"><span>Note</span><textarea className="input" name="body" rows={4} dir="auto" defaultValue={n.body} required /></label></ActionForm></li>
  return <li className="rounded-md border border-line p-3">
    <div className="flex items-center gap-1">{n.at_seconds !== null && <span className="num tag bg-sky text-azure">{clock(n.at_seconds)}</span>}<span className="flex-1" />
      <button className="icon-btn !size-8" aria-label="Edit note" onClick={() => setEdit(true)}><Pencil aria-hidden className="size-4" /></button>
      <button className="icon-btn !size-8" aria-label="Delete note" disabled={busy} onClick={() => { if (!window.confirm('Delete this note?')) return; const f = new FormData(); f.set('id', String(n.id)); go(async () => { await deleteNoteAction(null, f) }) }}><Trash2 aria-hidden className="size-4" /></button></div>
    <p className="whitespace-pre-wrap [overflow-wrap:anywhere]" dir="auto">{n.body}</p></li>
}
