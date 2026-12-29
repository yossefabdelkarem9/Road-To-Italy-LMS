import Link from 'next/link'
import { count, percent, score } from '@/lib/format'

const TONE = { green: 'bg-ok-soft text-ok', blue: 'bg-sky text-azure', red: 'bg-blush text-rosso', amber: 'bg-sand text-ochre', gray: 'bg-paper text-soft', dark: 'bg-navy text-white' }
export const Tag = ({ tone = 'gray', children }: { tone?: keyof typeof TONE; children: React.ReactNode }) => <span className={`tag ${TONE[tone]}`}>{children}</span>

export function Page({ title, sub, actions, children }: { title: string; sub?: React.ReactNode; actions?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="grid gap-6 [&>*]:min-w-0">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0"><h1>{title}</h1>{sub && <p className="mt-1.5 max-w-prose text-soft">{sub}</p>}</div>
        {actions}
      </header>
      {children}
    </div>
  )
}

export function Section({ title, id, note, children }: { title: string; id?: string; note?: React.ReactNode; children: React.ReactNode }) {
  return <section id={id} className="card grid gap-4 [&>*]:min-w-0"><div><h2>{title}</h2>{note && <p className="text-sm text-soft">{note}</p>}</div>{children}</section>
}

export const Empty = ({ children }: { children: React.ReactNode }) => <p className="text-soft">{children}</p>

export function Table({ head, children, empty }: { head: string[]; children: React.ReactNode[]; empty: string }) {
  if (children.length === 0) return <Empty>{empty}</Empty>
  return <div className="-mx-4 overflow-x-auto px-1 sm:-mx-5 sm:px-2"><table className="tbl"><thead><tr>{head.map((h) => <th key={h}>{h}</th>)}</tr></thead><tbody>{children}</tbody></table></div>
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return <label className="field"><span>{label}</span>{children}{hint && <span className="font-normal text-soft">{hint}</span>}</label>
}
type InputProps = Omit<React.ComponentProps<'input'>, 'children'> & { label: string; hint?: string }
export const Input = ({ label, hint, className = '', ...p }: InputProps) => <Field label={label} hint={hint}><input className={`input ${className}`} {...p} /></Field>
export const Select = ({ label, hint, children, ...p }: React.ComponentProps<'select'> & { label: string; hint?: string }) => <Field label={label} hint={hint}><select className="input" {...p}>{children}</select></Field>
export const Area = ({ label, hint, ...p }: React.ComponentProps<'textarea'> & { label: string; hint?: string }) => <Field label={label} hint={hint}><textarea className="input" rows={4} {...p} /></Field>

export const Fold = ({ title, children, open }: { title: string; children: React.ReactNode; open?: boolean }) => (
  <details open={open} className="min-w-0"><summary className="link w-fit py-1">{title}</summary><div className="pt-3">{children}</div></details>
)

export function Score({ value, max }: { value: number; max: number }) {
  const p = percent(value, max)
  return <span className="num whitespace-nowrap"><b className="font-semibold">{score(value)}</b> من {max / 10} <Tag tone={p >= 70 ? 'green' : 'red'}>{p}%</Tag></span>
}

export const Bar = ({ value, label, good = value >= 70 }: { value: number; label: string; good?: boolean }) => (
  <div role="img" aria-label={`${label}: ${value}%`} className="h-2.5 overflow-hidden rounded-full bg-line"><div className={`h-full rounded-full ${good ? 'bg-ok' : 'bg-rosso'}`} style={{ width: `${value}%` }} /></div>
)

export const Html = ({ html, className = '' }: { html: string; className?: string }) => <div className={`question ${className}`} dangerouslySetInnerHTML={{ __html: html }} />
export const Img = ({ k, alt = 'صورة مرفقة' }: { k: string; alt?: string }) => <img src={`/api/images/${k}`} alt={alt} className="max-h-96 max-w-full rounded-lg border border-line" />

export function daysLeft(endsOn: string, today: string) {
  const n = Math.round((Date.parse(endsOn) - Date.parse(today)) / 86400000)
  return { n, text: n > 0 ? count(n, 'يوم', 'يومين', 'أيام') : '' }
}

export function Brand({ href, light }: { href: string; light?: boolean }) {
  return (
    <Link href={href} className={`flex items-center gap-2.5 font-display text-lg font-semibold no-underline ${light ? 'text-white' : 'text-navy'}`}>
      <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden><rect width="30" height="30" rx="6" className={light ? 'fill-white' : 'fill-azure'} /><path d="M8 23C8 14 22 17 22 8" fill="none" className={light ? 'stroke-azure' : 'stroke-white'} strokeWidth="3" strokeLinecap="round" /><circle cx="8" cy="23" r="3" className={light ? 'fill-azure' : 'fill-white'} /><circle cx="22" cy="7.500" r="3.500" className={light ? 'fill-azure' : 'fill-white'} /></svg>
      <span className="whitespace-nowrap">الطريق لإيطاليا</span>
    </Link>
  )
}

/** أول حرف من الاسم، من غير اللقب */
export const Avatar = ({ name, className = 'size-9' }: { name: string; className?: string }) => <span aria-hidden className={`grid shrink-0 place-items-center rounded-full bg-sky font-display text-sm font-semibold text-azure ${className}`}>{name.replace(/^(د|أ|م)\.\s*/, '')[0]}</span>
export const Meter = ({ value, label, light }: { value: number; label: string; light?: boolean }) => <span role="img" aria-label={`${label}: ${Math.round(value)}%`} className={`block h-1.5 overflow-hidden rounded-full ${light ? 'bg-white/25' : 'bg-line'}`}><span className={`block h-full rounded-full ${light ? 'bg-white' : 'bg-azure'}`} style={{ width: `${value}%` }} /></span>
