import Link from 'next/link'
import { notFound } from 'next/navigation'
import { HelpBody } from '@/components/help-body'
import { Page } from '@/components/ui'
import { forRole } from '@/lib/help'
import { getUser } from '@/lib/session'

const find = async (slug: string) => { const user = await getUser(); const all = forRole(user?.role ?? null); return { user, all, a: all.find((x) => x.slug === slug) } }
export async function generateMetadata({ params }: PageProps<'/help/[slug]'>) { return { title: (await find((await params).slug)).a?.title ?? 'Help' } }
export default async function HelpPage({ params }: PageProps<'/help/[slug]'>) {
  const { user, all, a } = await find((await params).slug)
  if (!a) notFound()
  const more = all.filter((x) => x.group === a.group && x !== a)
  return <Page title={a.title} sub={a.summary} back={{ href: '/help', label: 'Help centre' }}>
    <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_18rem]"><article className="card sm:!p-8"><HelpBody body={a.body} /></article>
      <aside className="grid gap-6">{more.length > 0 && <nav aria-label="Related articles"><h2 className="!text-base">{a.group}</h2><ul className="mt-2 grid gap-1">{more.map((x) => <li key={x.slug}><Link className="block py-1.5 text-soft hover:text-azure" href={`/help/${x.slug}`}>{x.title}</Link></li>)}</ul></nav>}
        {user && user.role !== 'staff' && <div className="grid justify-items-start gap-3 border-t border-line pt-5"><p>Did this not solve it?</p><Link className="btn btn-line" href="/support">Contact the team</Link></div>}</aside></div>
  </Page>
}
