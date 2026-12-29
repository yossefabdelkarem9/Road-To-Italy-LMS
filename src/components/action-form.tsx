'use client'
import { startTransition, useActionState, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { ActionState } from '@/lib/action'

type Props = {
  action: (s: ActionState, f: FormData) => Promise<ActionState>
  children?: React.ReactNode
  submit: string
  hidden?: Record<string, string | number>
  className?: string
  button?: string
  confirm?: string
  /** يفضي الخانات بعد النجاح */
  reset?: boolean
}

export function ActionForm({ action, children, submit, hidden = {}, className = 'grid gap-4', button = 'btn', confirm, reset }: Props) {
  const [state, dispatch, pending] = useActionState(action, null)
  const ref = useRef<HTMLFormElement>(null)
  // قبل ما الصفحة تجهز، المتصفح كان هيبعت الخانات (وكلمة السر) في اللينك نفسه. فالزرار مقفول لحد ما تجهز
  const ready = useSyncExternalStore(() => () => {}, () => true, () => false)
  useEffect(() => { if (state?.ok && reset) ref.current?.reset() }, [state, reset])
  return (
    // onSubmit بدل action عشان React بيفضي الخانات حتى لو فيه خطأ
    <form ref={ref} method="post" className={className} onSubmit={(e) => {
      e.preventDefault()
      if (confirm && !window.confirm(confirm)) return
      const data = new FormData(e.currentTarget)
      startTransition(() => dispatch(data))
    }}>
      {Object.entries(hidden).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      {children}
      <div className="grid justify-items-start gap-2">
        <button className={`${button} ${ready ? '' : '!opacity-100'}`} disabled={pending || !ready}>{pending ? 'One moment...' : submit}</button>
        <div role="status">
          {state?.error && <p className="rounded-lg bg-blush px-3 py-2 text-sm text-rosso">{state.error}</p>}
          {state?.ok && <p className="text-sm font-medium text-ok">{state.ok}</p>}
          {state?.link && <CopyLink path={state.link} />}
        </div>
      </div>
    </form>
  )
}

export function CopyLink({ path }: { path: string }) {
  const [copied, setCopied] = useState(false)
  const url = typeof window === 'undefined' ? path : window.location.origin + path
  return (
    <div className="mt-1 flex flex-wrap items-center gap-2">
      <input className="input num w-72" readOnly value={url} onFocus={(e) => e.target.select()} aria-label="Link" />
      <button type="button" className="btn btn-line btn-sm" onClick={async () => { await navigator.clipboard.writeText(url); setCopied(true) }}>{copied ? 'Copied' : 'Copy link'}</button>
    </div>
  )
}
