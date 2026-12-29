'use client'
import { ListVideo, MessageCircleQuestion, MessagesSquare, NotebookPen, PanelRightClose, X } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Chat } from './chat'

type Tab = 'chat' | 'questions' | 'notes' | 'content'
const TABS = { chat: ['Chat', MessagesSquare], questions: ['Q&A', MessageCircleQuestion], notes: ['Notes', NotebookPen], content: ['Content', ListVideo] } as const

/**
 * شاشة المحاضرة: الفيديو، وعلى الجنب لوحة الشات والأسئلة والملاحظات والمحتوى.
 * على الشاشة الكبيرة عمود بيتقفل والفيديو بياخد مكانه. على الموبايل بتطلع من تحت والفيديو باين فوقها.
 */
export function LectureRoom({ sessionId, moderator, video, children, questions, waiting, notes, content, inShell }: {
  sessionId: number; moderator: boolean; video: React.ReactNode; children: React.ReactNode
  questions: React.ReactNode; waiting: number; notes?: React.ReactNode; content?: React.ReactNode; inShell?: boolean
}) {
  // null = لسه مااختارش: مفتوحة على الكبيرة ومقفولة على الموبايل
  const [open, setOpen] = useState<boolean | null>(null)
  const [tab, setTab] = useState<Tab>('chat')
  const [unread, setUnread] = useState(0)
  const [top, setTop] = useState(0)
  const [wide, setWide] = useState(true)
  const frame = useRef<HTMLDivElement>(null)
  const tabs = (Object.keys(TABS) as Tab[]).filter((t) => (t !== 'notes' || notes) && (t !== 'content' || content))
  const shown = open ?? wide

  const show = useCallback((t: Tab) => { setTab(t); setOpen(true) }, [])
  const close = () => { setOpen(false); if (wide) localStorage.setItem('lecture-panel', 'closed') }

  useEffect(() => {
    const q = window.matchMedia('(min-width: 64rem)')
    const on = () => setWide(q.matches)
    on(); q.addEventListener('change', on)
    if (q.matches && localStorage.getItem('lecture-panel') === 'closed') setOpen(false)
    // اللينك اللي في الإشعار بيودي على السؤال نفسه
    const hash = () => { if (/^#q\d+$/.test(location.hash)) { show('questions'); setTimeout(() => document.getElementById(location.hash.slice(1))?.scrollIntoView({ block: 'start' }), 50) } }
    hash(); window.addEventListener('hashchange', hash)
    return () => { q.removeEventListener('change', on); window.removeEventListener('hashchange', hash) }
  }, [show])

  useEffect(() => {
    if (wide || !open) return
    frame.current?.scrollIntoView({ block: 'start', behavior: 'instant' })
    const place = () => setTop(Math.max(0, frame.current?.getBoundingClientRect().bottom ?? 0))
    place()
    const before = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('resize', place)
    return () => { document.body.style.overflow = before; window.removeEventListener('resize', place) }
  }, [open, wide])

  const badge = (t: Tab) => (t === 'chat' ? unread : t === 'questions' ? waiting : 0)
  const Count = ({ t }: { t: Tab }) => badge(t) > 0 ? <span className={`num rounded-full px-1.5 text-xs leading-5 ${t === 'chat' ? 'bg-rosso text-white' : 'bg-sand text-ochre'}`}>{badge(t) > 99 ? '99+' : badge(t)}</span> : null

  return (
    <div className={`grid items-start gap-6 ${open === false ? '' : 'lg:grid-cols-[minmax(0,1fr)_23rem] xl:grid-cols-[minmax(0,1fr)_25rem]'}`}>
      <div className="grid min-w-0 gap-5">
        <div ref={frame} className={`max-lg:-mx-4 max-lg:[&>*]:rounded-none sm:max-lg:-mx-6 ${open === false ? 'lg:w-[min(100%,calc((100dvh-15rem)*16/9))]' : ''}`}>{video}</div>
        <div role="group" aria-label="Class panel" className={`flex flex-wrap gap-2 max-sm:[&>*]:flex-1 max-sm:[&>*]:px-1.5 max-sm:[&_svg]:hidden ${open === null ? 'lg:hidden' : open ? 'max-lg:invisible lg:hidden' : ''}`}>
          {tabs.map((t) => { const [label, I] = TABS[t]; return <button key={t} className="btn btn-line btn-sm" onClick={() => { show(t); localStorage.removeItem('lecture-panel') }}><I aria-hidden className="size-4" />{label}<Count t={t} /></button> })}
        </div>
        {children}
      </div>
      <aside aria-label="Class panel" style={{ '--sheet': `${top}px` } as React.CSSProperties}
        className={`flex flex-col overflow-hidden border-line bg-surface max-lg:fixed max-lg:inset-x-0 max-lg:bottom-0 max-lg:top-(--sheet) max-lg:z-30 max-lg:border-t lg:sticky lg:rounded-lg lg:border ${inShell ? 'lg:top-6 lg:h-[calc(100dvh-10rem)]' : 'lg:top-22 lg:h-[calc(100dvh-7rem)]'} lg:min-h-96 ${open === null ? 'max-lg:hidden' : open ? '' : 'hidden'}`}>
        <div className="flex items-stretch border-b border-line ps-1">
          <div role="tablist" aria-label="Class panel" className="flex min-w-0 flex-1" onKeyDown={(e) => {
            const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
            if (!d) return
            const next = tabs[(tabs.indexOf(tab) + d + tabs.length) % tabs.length]
            setTab(next); document.getElementById(`tab-${next}`)?.focus()
          }}>
            {tabs.map((t) => <button key={t} id={`tab-${t}`} role="tab" aria-selected={tab === t} aria-controls={`panel-${t}`} tabIndex={tab === t ? 0 : -1} onClick={() => setTab(t)}
              className={`flex min-h-13 items-center gap-1.5 border-b-2 px-3 text-sm font-medium ${tab === t ? 'border-azure text-azure' : 'border-transparent text-soft hover:text-ink'}`}>{TABS[t][0]}<Count t={t} /></button>)}
          </div>
          <button className="icon-btn my-auto me-1.5" aria-label="Close panel" title="Close panel" onClick={close}><PanelRightClose aria-hidden className="size-5 max-lg:hidden" /><X aria-hidden className="size-5 lg:hidden" /></button>
        </div>
        <div id="panel-chat" role="tabpanel" aria-labelledby="tab-chat" className={tab === 'chat' ? 'flex min-h-0 flex-1 flex-col' : 'hidden'}><Chat sessionId={sessionId} moderator={moderator} visible={shown && tab === 'chat'} onUnread={setUnread} /></div>
        {([['questions', questions], ['notes', notes], ['content', content]] as const).map(([t, node]) => node && <div key={t} id={`panel-${t}`} role="tabpanel" aria-labelledby={`tab-${t}`} className={tab === t ? 'min-h-0 flex-1 overflow-y-auto overscroll-contain' : 'hidden'}>{node}</div>)}
      </aside>
    </div>
  )
}
