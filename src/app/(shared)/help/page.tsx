import { ChevronRight } from 'lucide-react'
import Form from 'next/form'
import Link from 'next/link'
import { Empty, Page } from '@/components/ui'
import { findHelp, forRole, type Article } from '@/lib/help'
import { getUser } from '@/lib/session'

export const metadata = { title: 'Help centre' }
const Row = ({ a }: { a: Article }) => <li><Link href={`/help/${a.slug}`} className="flex items-center gap-4 px-5 py-3.5 text-ink no-underline hover:bg-sky"><span className="min-w-0 flex-1"><b className="font-medium">{a.title}</b><br /><span className="text-sm text-soft">{a.summary}</span></span><ChevronRight aria-hidden className="size-4 shrink-0 text-soft" /></Link></li>
const List = ({ rows }: { rows: Article[] }) => <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface">{rows.map((a) => <Row key={a.slug} a={a} />)}</ul>
export default async function Help({ searchParams }: PageProps<'/help'>) {
  const user = await getUser()
  const sp = await searchParams
  const q = typeof sp.q === 'string' ? sp.q.trim().slice(0, 80) : ''
  const all = forRole(user?.role ?? null)
  const found = q ? findHelp(all, q) : []
  return <Page title="Help centre" sub="Short guides to every part of the platform." actions={user && user.role !== 'staff' && <Link className="btn btn-line" href="/support">Contact the team</Link>}>
    <Form action="/help" className="flex max-w-2xl gap-2"><input className="input" type="search" name="q" defaultValue={q} key={q} aria-label="Search help" placeholder="What do you need help with?" /><button className="btn">Search</button></Form>
    {q ? <section className="grid gap-3"><h2>{found.length ? `Results for “${q}”` : `Nothing matches “${q}”`}</h2>{found.length ? <List rows={found} /> : <Empty>Try another word, or <Link className="link" href="/help">see all articles</Link>.</Empty>}</section>
      : <div className="gap-8 lg:columns-2">{[...Map.groupBy(all, (a) => a.group)].map(([g, rows]) => <section key={g} className="mb-8 grid break-inside-avoid gap-3"><h2>{g}</h2><List rows={rows} /></section>)}</div>}
  </Page>
}
