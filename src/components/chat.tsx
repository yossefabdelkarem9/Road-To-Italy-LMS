'use client'
import { ArrowDown, CornerUpLeft, Ellipsis, Eye, Heart, Pin, SendHorizontal, Smile, X } from 'lucide-react'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { time } from '@/lib/format'
import type { ChatAct, ChatFeed, ChatMessage } from '@/modules/chat'
import { Avatar } from './ui'

const EMOJI = ['👍', '👏', '🙏', '❤️', '🔥', '🎉', '😂', '😅', '😮', '🤔', '😢', '✅', '❌', '❓', '💡', '🧬']
const MAX = 500
/** الكلام اللي ورا بعض من نفس الشخص في 3 دقايق بيبقى تحت اسم واحد */
const follows = (a: ChatMessage | undefined, b: ChatMessage) => !!a && a.name === b.name && a.role === b.role && a.mine === b.mine && !b.reply && Date.parse(b.sent_at) - Date.parse(a.sent_at) < 180_000

export function Chat({ sessionId, moderator, visible, onUnread }: { sessionId: number; moderator: boolean; visible: boolean; onUnread: (n: number) => void }) {
  const [all, setAll] = useState<Map<number, ChatMessage>>(new Map())
  const [info, setInfo] = useState<Omit<ChatFeed, 'messages' | 'last'>>()
  const [offline, setOffline] = useState(false)
  const [error, setError] = useState('')
  const [text, setText] = useState('')
  const [reply, setReply] = useState<ChatMessage | null>(null)
  const [busy, setBusy] = useState(false)
  const [emoji, setEmoji] = useState(false)
  const [menu, setMenu] = useState<number | null>(null)
  const [atEnd, setAtEnd] = useState(true)
  const [below, setBelow] = useState(0)
  const last = useRef(0), seen = useRef(0), loaded = useRef(false)
  const list = useRef<HTMLDivElement>(null), input = useRef<HTMLTextAreaElement>(null)
  const url = `/api/sessions/${sessionId}/chat`

  const merge = useCallback((ms: ChatMessage[]) => setAll((old) => {
    if (!ms.length) return old
    const next = new Map(old)
    for (const m of ms) if ((next.get(m.id)?.rev ?? 0) <= m.rev) { if (m.removed) next.delete(m.id); else next.set(m.id, m) }
    return next
  }), [])

  const poll = useCallback(async () => {
    const r = await fetch(`${url}?after=${last.current}`).then((x) => (x.ok ? (x.json() as Promise<ChatFeed>) : null), () => null)
    setOffline(!r)
    if (!r) return
    const { messages, last: rev, ...rest } = r
    last.current = Math.max(last.current, rev)
    merge(messages); setInfo(rest); loaded.current = true
  }, [url, merge])

  const ended = info?.status === 'ended'
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>, stop = false
    const loop = async () => {
      if (!document.hidden) await poll()
      if (!stop) t = setTimeout(loop, ended ? 30_000 : visible ? 2500 : 8000)
    }
    loop()
    const back = () => { if (!document.hidden) poll() }
    document.addEventListener('visibilitychange', back)
    return () => { stop = true; clearTimeout(t); document.removeEventListener('visibilitychange', back) }
  }, [poll, visible, ended])

  const messages = [...all.values()].sort((a, b) => a.id - b.id)
  const newest = messages.at(-1)?.id ?? 0
  const pinned = messages.find((m) => m.pinned)

  // اللي ماتشافش: وهو قافل الشات، أو وهو بيقرا فوق
  useEffect(() => {
    if (!loaded.current) return
    if (!seen.current) seen.current = newest || -1
    if (visible && atEnd) { seen.current = Math.max(seen.current, newest); setBelow(0); onUnread(0); return }
    const n = messages.filter((m) => m.id > seen.current && !m.mine).length
    setBelow(n); onUnread(visible ? 0 : n)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [newest, visible, atEnd, info])

  const toEnd = () => { const el = list.current; if (el) el.scrollTop = el.scrollHeight }
  useLayoutEffect(() => { if (visible && atEnd) toEnd() }, [newest, visible, atEnd])

  async function post(body: object): Promise<ChatMessage | null> {
    setError('')
    try {
      const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error.message)
      if (data?.id) merge([data])
      return data
    } catch (e) {
      setError(e instanceof TypeError ? 'You are offline. Your message was not sent.' : (e as Error).message)
      return null
    }
  }
  async function submit() {
    if (!text.trim() || busy) return
    setBusy(true)
    if (await post({ body: text, replyTo: reply?.id ?? null })) { setText(''); setReply(null); setEmoji(false); setAtEnd(true); requestAnimationFrame(() => { toEnd(); size() }) }
    setBusy(false)
    input.current?.focus()
  }
  const act = (m: ChatMessage, what: ChatAct) => {
    setMenu(null)
    if (what === 'mute' && !window.confirm(`Stop ${m.name} from writing in class chats? You can allow them again from their student page.`)) return
    if (what === 'remove' && !window.confirm('Remove this message for everyone?')) return
    void post({ act: what, message: m.id })
  }
  function size() { const el = input.current; if (el) { el.style.height = 'auto'; el.style.height = `${Math.min(el.scrollHeight, 120)}px` } }
  const jump = (id: number) => document.getElementById(`chat-${id}`)?.scrollIntoView({ block: 'center' })

  return (
    <div className="flex min-h-0 flex-1 flex-col" onKeyDown={(e) => { if (e.key === 'Escape') { setMenu(null); setEmoji(false); setReply(null) } }}>
      <div className="flex min-h-10 items-center justify-between gap-2 border-b border-line px-4 text-sm text-soft">
        {offline ? <span className="text-ochre">Reconnecting...</span> : info?.status === 'live' ? <span className="num flex items-center gap-1.5"><Eye aria-hidden className="size-4" />{info.viewers} watching</span> : <span>{ended ? 'Chat replay' : 'Class chat'}</span>}
        {moderator && info && !ended && <button className="font-medium text-azure hover:underline" onClick={async () => { await post({ on: !info.on }); await poll() }}>{info.on ? 'Pause chat' : 'Resume chat'}</button>}
      </div>

      {pinned && <div className="flex items-start gap-2.5 border-b border-line bg-sky px-4 py-2.5 text-sm"><Pin aria-hidden className="mt-0.5 size-4 shrink-0 text-azure" />
        <button className="min-w-0 flex-1 text-start" onClick={() => jump(pinned.id)}><b className="font-medium text-azure">{pinned.name}</b><span className="line-clamp-2" dir="auto">{pinned.body}</span></button>
        {moderator && <button className="text-soft hover:text-ink" aria-label="Unpin message" onClick={() => act(pinned, 'pin')}><X aria-hidden className="size-4" /></button>}</div>}

      <div className="relative min-h-0 flex-1">
        <div ref={list} role="log" aria-label="Chat messages" tabIndex={0} className="h-full overflow-y-auto overscroll-contain py-3" onScroll={(e) => { const el = e.currentTarget; setAtEnd(el.scrollHeight - el.scrollTop - el.clientHeight < 60) }}>
          {info && messages.length === 0 && <p className="grid h-full place-content-center px-8 text-center text-sm text-soft">{ended ? 'Nobody wrote in the chat during this class.' : 'No messages yet. Say hello to start the chat.'}</p>}
          {!info && !offline && <p className="px-4 text-sm text-soft">Loading chat...</p>}
          {messages.map((m, i) => {
            const join = follows(messages[i - 1], m)
            const staff = m.role !== 'student'
            return <article key={m.id} id={`chat-${m.id}`} className={`group relative flex gap-2.5 px-4 hover:bg-paper ${join ? 'pt-0.5' : 'pt-3'} pb-0.5`}>
              {join ? <span className="w-8 shrink-0" /> : <Avatar name={m.name} className={`size-8 ${staff ? '!bg-azure !text-white' : ''}`} />}
              <div className="min-w-0 flex-1">
                {!join && <p className="flex flex-wrap items-center gap-x-2 text-sm"><b className={`font-medium ${staff ? 'text-azure' : ''}`}>{m.mine ? 'You' : m.name}</b>{staff && <span className="tag bg-azure text-white">{m.role === 'teacher' ? 'Teacher' : 'Admin'}</span>}<time className="num text-xs text-soft">{time(new Date(m.sent_at))}</time></p>}
                {m.reply && <p className="my-1 truncate border-s-2 border-edge ps-2 text-xs text-soft" dir="auto">{m.reply.name}: {m.reply.body}</p>}
                <p className="whitespace-pre-wrap text-[0.94rem] leading-normal [overflow-wrap:anywhere]" dir="auto">{m.body}</p>
                {m.likes > 0 && <button onClick={() => act(m, 'like')} aria-pressed={m.liked} aria-label={`${m.likes} likes`} className={`num mb-1 mt-1 inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs ${m.liked ? 'border-azure bg-sky text-azure' : 'border-line text-soft'}`}><Heart aria-hidden className={`size-3 ${m.liked ? 'fill-current' : ''}`} />{m.likes}</button>}
              </div>
              {/* على اللمس بتبان بالنقط، وعلى الماوس لما تقف عليها */}
              <div className={`absolute end-3 top-0 flex rounded-md border border-line bg-surface ${menu === m.id ? '' : 'opacity-0 focus-within:opacity-100 group-hover:opacity-100'}`}>
                <button className="grid size-8 place-items-center text-soft hover:text-azure" aria-label="Like" onClick={() => act(m, 'like')}><Heart aria-hidden className={`size-4 ${m.liked ? 'fill-current text-azure' : ''}`} /></button>
                {!info?.closed && <button className="grid size-8 place-items-center text-soft hover:text-azure" aria-label="Reply" onClick={() => { setReply(m); setMenu(null); input.current?.focus() }}><CornerUpLeft aria-hidden className="size-4" /></button>}
                {(moderator || m.mine) && <button className="grid size-8 place-items-center text-soft hover:text-azure" aria-label="More" aria-expanded={menu === m.id} onClick={() => setMenu(menu === m.id ? null : m.id)}><Ellipsis aria-hidden className="size-4" /></button>}
              </div>
              {menu === m.id && <div className={`absolute end-3 z-10 grid min-w-44 rounded-md border border-line bg-surface py-1 text-sm shadow-lg [&>button]:px-3 [&>button]:py-2 [&>button]:text-start ${i > 2 && i >= messages.length - 3 ? 'bottom-full' : 'top-9'}`}>
                {moderator && <button className="hover:bg-sky" onClick={() => act(m, 'pin')}>{m.pinned ? 'Unpin' : 'Pin to top'}</button>}
                <button className="text-rosso hover:bg-blush" onClick={() => act(m, 'remove')}>Remove message</button>
                {moderator && m.role === 'student' && <button className="text-rosso hover:bg-blush" onClick={() => act(m, 'mute')}>Stop this student writing</button>}</div>}
            </article>
          })}
        </div>
        {!atEnd && <button onClick={() => { setAtEnd(true); toEnd() }} className="absolute inset-x-0 bottom-3 mx-auto flex w-fit items-center gap-1.5 rounded-full bg-azure px-3.5 py-1.5 text-sm font-medium text-white shadow-lg"><ArrowDown aria-hidden className="size-4" />{below ? `${below} new` : 'Latest'}</button>}
      </div>

      <div className="border-t border-line p-3">
        {error && <p role="alert" className="mb-2 rounded-md bg-blush px-3 py-2 text-sm text-rosso">{error}</p>}
        {info?.closed ? <p className="py-1.5 text-center text-sm text-soft">{info.closed}</p> : <>
          {reply && <div className="mb-2 flex items-center gap-2 border-s-2 border-azure ps-2.5 text-sm"><p className="min-w-0 flex-1 truncate text-soft" dir="auto">Replying to <b className="font-medium text-ink">{reply.mine ? 'yourself' : reply.name}</b>: {reply.body}</p><button aria-label="Cancel reply" onClick={() => setReply(null)}><X aria-hidden className="size-4" /></button></div>}
          {emoji && <div role="group" aria-label="Emoji" className="mb-2 grid grid-cols-8 gap-1">{EMOJI.map((x) => <button key={x} className="grid h-9 place-items-center rounded-md text-lg hover:bg-sky" onClick={() => { setText((t) => (t + x).slice(0, MAX)); input.current?.focus() }}>{x}</button>)}</div>}
          <form className="flex items-end gap-1 rounded-lg border border-edge bg-paper p-1 focus-within:border-azure" onSubmit={(e) => { e.preventDefault(); void submit() }}>
            <button type="button" className="icon-btn shrink-0" aria-label="Emoji" aria-expanded={emoji} onClick={() => setEmoji(!emoji)}><Smile aria-hidden className="size-5" /></button>
            <textarea ref={input} rows={1} value={text} maxLength={MAX} dir="auto" aria-label="Message" placeholder="Write a message" enterKeyHint="send" className="max-h-30 min-h-10 flex-1 resize-none bg-transparent py-2 leading-normal outline-none placeholder:text-soft"
              onChange={(e) => { setText(e.target.value); size() }} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void submit() } }} />
            <button className="grid size-10 shrink-0 place-items-center rounded-md bg-azure text-white disabled:opacity-45" aria-label="Send" disabled={busy || !text.trim() || !info}><SendHorizontal aria-hidden className="size-4.5" /></button>
          </form>
          {text.length > 400 && <p className="num mt-1 text-end text-xs text-soft">{MAX - text.length} characters left</p>}
        </>}
      </div>
    </div>
  )
}
