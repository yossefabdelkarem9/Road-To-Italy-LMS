'use client'
import { Star } from 'lucide-react'
import { useState } from 'react'
import { reviewAction } from '@/app/actions/student'
import { ActionForm } from './action-form'

const Row = ({ value, className }: { value: number; className: string }) => <span aria-hidden className="inline-flex gap-0.5">{[1, 2, 3, 4, 5].map((n) => <span key={n} className={`relative ${className}`}><Star className="absolute size-full text-edge" strokeWidth={1.5} /><span className="absolute inset-y-0 start-0 overflow-hidden" style={{ width: `${Math.max(0, Math.min(1, value - n + 1)) * 100}%` }}><Star className={`${className} max-w-none fill-ochre text-ochre`} strokeWidth={1.5} /></span></span>)}</span>
export const Stars = ({ value, className = 'size-4' }: { value: number; className?: string }) => <span role="img" aria-label={`${value} out of 5 stars`} className="inline-flex align-middle"><Row value={value} className={className} /></span>
export const Rating = ({ r }: { r?: { stars: number; n: number } }) => r ? <span className="num inline-flex items-center gap-2"><b className="font-semibold">{r.stars.toFixed(1)}</b><Stars value={r.stars} /><span className="opacity-80">({r.n})</span></span> : null

export function ReviewForm({ subject, mine }: { subject: number; mine?: { stars: number; body: string | null } }) {
  const [stars, setStars] = useState(mine?.stars ?? 0)
  const [over, setOver] = useState(0)
  return <ActionForm action={reviewAction} submit={mine ? 'Update review' : 'Send review'} button="btn btn-line" hidden={{ subject }}>
    <fieldset onPointerLeave={() => setOver(0)}><legend className="text-sm font-medium">Your rating</legend><div className="mt-1 flex">{[1, 2, 3, 4, 5].map((n) => <label key={n} onPointerEnter={() => setOver(n)} className="rounded p-1 has-focus-visible:outline-3 has-focus-visible:outline-azure"><input type="radio" name="stars" value={n} checked={stars === n} onChange={() => setStars(n)} className="sr-only" aria-label={`${n} ${n === 1 ? 'star' : 'stars'}`} required /><Star aria-hidden className={`size-7 ${n <= (over || stars) ? 'fill-ochre text-ochre' : 'text-edge'}`} strokeWidth={1.5} /></label>)}</div></fieldset>
    <label className="field"><span>What helped you, and what could be better? (optional)</span><textarea className="input" name="body" rows={3} maxLength={1000} dir="auto" defaultValue={mine?.body ?? ''} /></label>
  </ActionForm>
}
