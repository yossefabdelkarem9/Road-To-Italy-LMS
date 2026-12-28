const TZ = 'Africa/Cairo'
const LOCALE = 'ar-EG-u-nu-latn'

const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(LOCALE, { timeZone: TZ, ...o })
const dateTimeF = fmt({ weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
const timeF = fmt({ hour: 'numeric', minute: '2-digit' })
const dayF = fmt({ weekday: 'long', day: 'numeric', month: 'long' })
const dateF = new Intl.DateTimeFormat(LOCALE, { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' })

export const dateTime = (d: Date | null) => (d ? dateTimeF.format(d) : '-')
export const time = (d: Date) => timeF.format(d)
export const day = (d: Date) => dayF.format(d)
/** تاريخ من غير وقت، جاي من القاعدة YYYY-MM-DD */
export const date = (d: string | null) => (d ? dateF.format(new Date(d + 'T00:00:00Z')) : '-')

/** اليوم الحالي في القاهرة YYYY-MM-DD */
export const cairoDay = (d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(d)
/** قيمة input من نوع datetime-local بتوقيت القاهرة */
export function cairoInput(d: Date | null) {
  if (!d) return ''
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(d).map((x) => [x.type, x.value]))
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`
}

export const egp = (piastres: number) =>
  new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 2 }).format(piastres / 100) + ' ج.م'

/** 415 ← 41.5 (علامة السالب قدام الرقم حتى جوه نص عربي) */
export const score = (tenths: number) => '\u2066' + String(tenths / 10).replace('-', '\u2212') + '\u2069'
export const percent = (tenths: number, max: number) => (max ? Math.max(0, Math.round((tenths / max) * 100)) : 0)

export function duration(seconds: number) {
  const m = Math.round(seconds / 60)
  if (m < 60) return `${m} دقيقة`
  const h = Math.floor(m / 60)
  return m % 60 ? `${h} س و${m % 60} د` : `${h} س`
}

/** العدد مع المعدود: count(3, 'سؤال', 'سؤالين', 'أسئلة') */
export function count(n: number, one: string, two: string, few: string) {
  if (n === 1) return one
  if (n === 2) return two
  const r = n % 100
  return r >= 3 && r <= 10 ? `${n} ${few}` : `${n} ${one}`
}
