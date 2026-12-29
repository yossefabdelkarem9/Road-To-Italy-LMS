'use client'
import { Search as Glass } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useEffect, useId, useRef, useState } from 'react'
import type { Group } from '@/modules/search'

/** Ctrl+K أو Cmd+K من أي صفحة */
export function Search({ pages, wide }: { pages: { href: string; label: string }[]; wide?: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const router = useRouter()
  const id = useId()
  const [q, setQ] = useState('')
  const [found, setFound] = useState<Group[]>([])
  const [state, setState] = useState<'idle' | 'busy' | 'error'>('idle')
  const [at, setAt] = useState(0)
  const [mac, setMac] = useState(false)

  const open = () => { if (!dialog.current?.open) { setQ(''); setFound([]); setAt(0); dialog.current?.showModal() } }
  useEffect(() => {
    setMac(/Mac|iPhone|iPad/.test(navigator.platform))
    const key = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); if (dialog.current?.offsetParent !== undefined) open() } }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])
  useEffect(() => {
    const text = q.trim()
    setAt(0)
    if (text.length < 2) { setFound([]); setState('idle'); return }
    setState('busy')
    const stop = new AbortController()
    const t = setTimeout(async () => {
      try {
        const r = await fetch(`/api/search?q=${encodeURIComponent(text)}`, { signal: stop.signal })
        if (!r.ok) throw new Error()
        setFound((await r.json()).groups); setState('idle')
      } catch { if (!stop.signal.aborted) { setFound([]); setState('error') } }
    }, 180)
    return () => { clearTimeout(t); stop.abort() }
  }, [q])

  const typed = q.trim().toLowerCase()
  const nav = pages.filter((p) => p.label.toLowerCase().includes(typed)).map((p) => ({ title: p.label, sub: '', href: p.href }))
  const groups: Group[] = [...(nav.length ? [{ name: 'Pages', items: nav }] : []), ...(typed.length < 2 ? [] : found)]
  const flat = groups.flatMap((g) => g.items)
  const go = (href: string) => { dialog.current?.close(); router.push(href) }
  const move = (n: number) => { const next = (at + n + flat.length) % flat.length; setAt(next); document.getElementById(`${id}-${next}`)?.scrollIntoView({ block: 'nearest' }) }
  let i = -1
  return <>
    {wide ? <button type="button" onClick={open} className="flex min-h-11 w-full items-center gap-3 rounded-md border border-line bg-paper px-3 text-soft hover:border-azure"><Glass aria-hidden className="size-4.5" strokeWidth={1.75} />Search<kbd className="ms-auto text-xs">{mac ? '⌘K' : 'Ctrl K'}</kbd></button>
      : <button type="button" onClick={open} className="icon-btn" aria-label="Search" title="Search"><Glass aria-hidden className="size-5" strokeWidth={1.75} /></button>}
    <dialog ref={dialog} aria-label="Search" onClick={(e) => { if (e.target === dialog.current) dialog.current?.close() }} className="mx-auto mt-[10vh] w-[min(40rem,calc(100vw-1.5rem))] rounded-lg border border-edge bg-surface p-0 text-ink backdrop:bg-black/60">
      <div className="flex items-center gap-3 border-b border-line px-4"><Glass aria-hidden className="size-5 text-soft" strokeWidth={1.75} />
        <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} role="combobox" aria-expanded aria-controls={id} aria-activedescendant={flat[at] ? `${id}-${at}` : undefined} aria-label="Search" placeholder="Search the platform" autoComplete="off" spellCheck={false}
          onKeyDown={(e) => { if (!flat.length) return; if (e.key === 'ArrowDown') { e.preventDefault(); move(1) } else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1) } else if (e.key === 'Enter') { e.preventDefault(); go(flat[at].href) } }}
          className="min-h-14 min-w-0 flex-1 bg-transparent text-lg outline-none" />
        <button type="button" onClick={() => dialog.current?.close()} className="text-sm text-soft hover:text-ink">Close</button></div>
      <div id={id} role="listbox" aria-label="Results" className="max-h-[60vh] overflow-y-auto p-2">
        {groups.map((g) => <div key={g.name} role="group" aria-label={g.name}><p className="px-3 pb-1 pt-3 text-sm text-soft">{g.name}</p>{g.items.map((h) => { const n = ++i; return <div key={`${h.href}${n}`} id={`${id}-${n}`} role="option" aria-selected={n === at} onPointerMove={() => setAt(n)} onClick={() => go(h.href)}
          className={`cursor-pointer rounded-md px-3 py-2 ${n === at ? 'bg-sky' : ''}`}><span className="line-clamp-1 font-medium" dir="auto">{h.title}</span>{h.sub && <span className="line-clamp-1 text-sm text-soft">{h.sub}</span>}</div> })}</div>)}
        <p role="status" className="px-3 py-3 text-soft empty:hidden">{state === 'error' ? 'Search did not work. Check your connection and try again.' : !flat.length ? (state === 'busy' ? 'Searching...' : 'Nothing matches. Try another word.') : ''}</p>
      </div>
    </dialog>
  </>
}
