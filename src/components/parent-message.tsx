'use client'
import { useState } from 'react'
import { parentReportAction } from '@/app/actions/staff'
import { ActionForm } from './action-form'

export function ParentMessage({ id, body, phone, sent }: { id: number; body: string; phone: string | null; sent: boolean }) {
  const [text, setText] = useState(body)
  return <div className="grid gap-3">
    <textarea className="input" rows={8} value={text} onChange={(e) => setText(e.target.value)} aria-label="Message text" />
    <div className="flex flex-wrap items-start gap-3">
      {phone ? <a className="btn" target="_blank" rel="noopener" href={`https://wa.me/${phone.replace('+', '')}?text=${encodeURIComponent(text)}`}>Open in WhatsApp</a> : <p className="text-rosso">No parent number</p>}
      <ActionForm action={parentReportAction} submit={sent ? 'Not sent yet' : 'Sent'} button="btn btn-line" hidden={{ id, body: text, sent: sent ? 0 : 1 }} /></div></div>
}
