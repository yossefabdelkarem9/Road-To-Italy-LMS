import Link from 'next/link'
import { NoteItem } from '@/components/notes'
import { Page } from '@/components/ui'
import { openStudent } from '@/lib/student'
import { notes } from '@/modules/notes'

export const metadata = { title: 'Notes' }
export default async function NotesPage() {
  const { user } = await openStudent()
  const rows = await notes(user.id)
  return <Page title="Notes" sub="Everything you wrote during classes and lessons. Only you can see it.">
    {rows.length === 0 ? <div className="card grid justify-items-start gap-4"><p>Open any class and press Notes to write your first one. During a live class it saves the time in the video too.</p><Link className="btn" href="/subjects">Go to my courses</Link></div>
      : [...Map.groupBy(rows, (n) => n.lesson_id).values()].map((list) => <section key={list[0].lesson_id} className="card grid gap-4"><div className="flex flex-wrap items-baseline justify-between gap-2"><div><h2>{list[0].lesson}</h2><p className="text-sm text-soft">{list[0].subject}</p></div><Link className="link text-sm" href={list[0].session_id ? `/sessions/${list[0].session_id}` : `/lessons/${list[0].lesson_id}`}>{list[0].session_id ? 'Open the class' : 'Open the lesson'}</Link></div>
        <ul className="grid gap-3 md:grid-cols-2">{list.map((n) => <NoteItem key={n.id} n={n} />)}</ul></section>)}
  </Page>
}
