'use client'
import { ChevronRight, CircleHelp, MessageCircle, X } from 'lucide-react'
import Link from 'next/link'
import { usePathname, useSearchParams } from 'next/navigation'
import { Suspense, useEffect, useRef, useState } from 'react'
import { findHelp, helpFor, type Article } from '@/lib/help'
import { HelpBody } from './help-body'
import { waLink } from './wa'

export type HelpProps = { articles: Article[]; support: string | null; whatsapp: string | null }

/** زرار مساعدة في كل صفحة: بيفتح المقال بتاع الصفحة نفسها، والبحث، والتواصل */
export function HelpButton(p: HelpProps) { return <Suspense fallback={<span className="icon-btn"><CircleHelp aria-hidden className="size-5" strokeWidth={1.75} /></span>}><Drawer {...p} /></Suspense> }

function Drawer({ articles, support, whatsapp }: HelpProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const top = useRef<HTMLDivElement>(null)
  const path = usePathname(), tab = useSearchParams().get('tab')
  const [q, setQ] = useState('')
  const [pick, setPick] = useState<Article | null>(null)
  useEffect(() => { dialog.current?.close() }, [path, tab])
  useEffect(() => { top.current?.scrollTo(0, 0) }, [pick])
  const here = helpFor(articles, path, tab)
  const now = pick ?? here
  const found = q.trim() ? findHelp(articles, q) : null
  const more = articles.filter((a) => a !== now && (!now || a.group === now.group)).slice(0, 5)
  const row = (a: Article) => <li key={a.slug}><button type="button" onClick={() => { setPick(a); setQ('') }} className="flex w-full items-center gap-3 py-3 text-start hover:text-azure"><span className="min-w-0 flex-1"><span className="font-medium">{a.title}</span><br /><span className="text-sm text-soft">{a.summary}</span></span><ChevronRight aria-hidden className="size-4 shrink-0 text-soft" /></button></li>
  return <>
    <button type="button" className="icon-btn" aria-label="Help" title="Help" onClick={() => { setQ(''); setPick(null); dialog.current?.showModal() }}><CircleHelp aria-hidden className="size-5" strokeWidth={1.75} /></button>
    <dialog ref={dialog} aria-label="Help" onClick={(e) => { if (e.target === dialog.current) dialog.current?.close() }} className="ms-auto me-0 my-0 h-dvh max-h-none w-[min(27rem,100vw)] max-w-none border-s border-edge bg-surface p-0 text-ink backdrop:bg-black/60">
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between border-b border-line py-2 ps-5 pe-3"><b className="font-display text-lg font-semibold">Help</b><button type="button" className="icon-btn" aria-label="Close help" onClick={() => dialog.current?.close()}><X aria-hidden className="size-5" strokeWidth={1.75} /></button></div>
        <div ref={top} className="grid min-h-0 flex-1 content-start gap-6 overflow-y-auto p-5">
          <input className="input" type="search" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search help" placeholder="What do you need help with?" />
          {found ? (found.length ? <ul className="-my-3 divide-y divide-line">{found.map(row)}</ul> : <p className="text-soft" role="status">Nothing matches “{q.trim()}”. Try another word, or contact the team below.</p>)
            : <>{now && <article className="grid gap-4">{pick && <button type="button" onClick={() => setPick(null)} className="w-fit text-sm text-soft hover:text-azure">Back to help for this page</button>}<h2 className="!text-xl">{now.title}</h2><HelpBody body={now.body} /></article>}
              {more.length > 0 && <section className={now ? 'border-t border-line pt-5' : ''}><h3>{now ? 'Related' : 'Popular topics'}</h3><ul className="divide-y divide-line">{more.map(row)}</ul></section>}</>}
        </div>
        <div className="flex flex-wrap items-center gap-2 border-t border-line p-4">{support && <Link className="btn btn-sm" href={support}>Contact the team</Link>}{whatsapp && <a className="btn btn-line btn-sm" href={waLink(whatsapp)} target="_blank" rel="noopener"><MessageCircle aria-hidden className="size-4" />WhatsApp</a>}<Link className="link ms-auto text-sm" href="/help">All help articles</Link></div>
      </div>
    </dialog>
  </>
}
