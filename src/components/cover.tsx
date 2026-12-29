import { courseInfo, type SectionKey } from '@/lib/courses'

const W = 320, H = 180
const r = (n: number) => Math.round(n * 10) / 10

/** سلسلتين ملفوفين حوالين بعض، ودرجات السلم بينهم */
function Helix() {
  const y = (x: number, p: number) => H / 2 + Math.sin(x / 34 + p) * 48
  const path = (p: number) => Array.from({ length: 73 }, (_, i) => `${i ? 'L' : 'M'}${i * 5 - 20} ${r(y(i * 5 - 20, p))}`).join('')
  return <>
    {Array.from({ length: 30 }, (_, i) => i * 12 - 14).map((x) => { const a = y(x, 0), b = y(x, Math.PI); return <g key={x} opacity={0.35 + 0.65 * Math.abs(a - b) / 96}><line x1={x} x2={x} y1={r(a)} y2={r((a + b) / 2)} strokeWidth="2.5" /><line x1={x} x2={x} y1={r((a + b) / 2)} y2={r(b)} strokeWidth="2.5" opacity=".45" /></g> })}
    <path d={path(0)} strokeWidth="5" /><path d={path(Math.PI)} strokeWidth="5" opacity=".7" />
  </>
}
/** حلقات بنزين متلاصقة، بالروابط المزدوجة */
function Molecule() {
  const R = 34, dx = R * Math.sqrt(3)
  const hex = (cx: number, cy: number, s = R) => Array.from({ length: 6 }, (_, i) => [cx + s * Math.sin(i * Math.PI / 3), cy - s * Math.cos(i * Math.PI / 3)] as const)
  const rings = [[96, 72], [96 + dx, 72], [96 + dx * 1.5, 72 + R * 1.5], [96 + dx * 2.5, 72 + R * 1.5]]
  return <>
    {rings.map(([x, y], n) => { const o = hex(x, y), k = hex(x, y, R - 7); return <g key={n}><polygon points={o.map((p) => p.map(r).join()).join(' ')} strokeWidth="3" />{[0, 2, 4].map((i) => <line key={i} x1={r(k[i][0])} y1={r(k[i][1])} x2={r(k[i + 1][0])} y2={r(k[i + 1][1])} strokeWidth="2.5" opacity=".6" />)}{o.map((p, i) => <circle key={i} cx={r(p[0])} cy={r(p[1])} r="4" fill="#fff" stroke="none" />)}</g> })}
    <path d={`M${r(96 - dx / 2)} 55L${r(96 - dx / 2 - 30)} 38M${r(96 + dx * 3)} 140L${r(96 + dx * 3 + 30)} 157`} strokeWidth="3" />
    <circle cx={r(96 - dx / 2 - 36)} cy="34" r="8" strokeWidth="3" /><circle cx={r(96 + dx * 3 + 36)} cy="161" r="8" strokeWidth="3" />
  </>
}
/** مسار مقذوف واحد بزوايا مختلفة */
function Motion() {
  const throwAt = (deg: number) => { const a = deg * Math.PI / 180, v = 262; return Array.from({ length: 41 }, (_, i) => { const t = (i / 40) * (2 * v * Math.sin(a)) / 240; return `${i ? 'L' : 'M'}${r(30 + v * Math.cos(a) * t)} ${r(152 - v * Math.sin(a) * t + 120 * t * t)}` }).join('') }
  return <>
    <path d="M30 20V152H305" strokeWidth="2.5" /><path d="M58 152v-5M86 152v-5M114 152v-5M142 152v-5M170 152v-5M198 152v-5M226 152v-5M254 152v-5M282 152v-5M30 124h5M30 96h5M30 68h5M30 40h5" strokeWidth="2" opacity=".7" />
    {[25, 35, 60, 70].map((d) => <path key={d} d={throwAt(d)} strokeWidth="2" opacity=".5" />)}<path d={throwAt(48)} strokeWidth="5" />
    <path d="M30 152 78 99m0 0-15 4m15-4-3 15" strokeWidth="3.5" />
  </>
}
/** أشكال فن بمنطقة تقاطع */
const Sets = () => <><circle cx="125" cy="72" r="54" strokeWidth="3.5" /><circle cx="195" cy="72" r="54" strokeWidth="3.5" /><circle cx="160" cy="122" r="54" strokeWidth="3.5" /><path d="M160 31a54 54 0 0 1 17.500 38.500A54 54 0 0 0 142.500 71 54 54 0 0 1 160 31Z" fill="#fff" fillOpacity=".25" stroke="none" /><path d="M142.500 71a54 54 0 0 1 35 0A54 54 0 0 1 160 113a54 54 0 0 1-17.500-42Z" fill="#fff" stroke="none" /></>
/** صفحتين كتاب وسطر متعلم */
const Page = () => <><path d="M160 34C132 18 88 18 58 30V150c30-12 74-12 102 4 28-16 72-16 102-4V30C232 18 188 18 160 34Zm0 0V154" strokeWidth="3.500" /><rect x="180" y="72" width="62" height="13" fill="#fff" stroke="none" opacity=".9" /><path d="M78 54c20-6 42-5 62 1M78 74c20-6 42-5 62 1M78 94c20-6 42-5 62 1M78 114c14-4 28-5 42-3M180 56c20-6 42-7 62-1M180 102c20-6 42-7 62-1M180 120c14-5 26-6 38-5" strokeWidth="3" opacity=".65" /></>
const Rings = () => <>{[24, 44, 64, 84].map((x) => <circle key={x} cx="160" cy="90" r={x} strokeWidth="3" opacity={1 - x / 120} />)}</>
const ART: Record<SectionKey | 'other', () => React.ReactNode> = { biology: Helix, chemistry: Molecule, physics_math: Motion, logic: Sets, reading: Page, other: Rings }

/** غلاف المادة: رسمة علمية من موضوعها على لونها */
export function Cover({ section, className = '' }: { section: string | null; className?: string }) {
  const { key, color } = courseInfo({ section })
  const Art = ART[key]
  return <div aria-hidden className={`overflow-hidden ${className}`} style={{ background: color }}><svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" className="size-full" fill="none" stroke="#fff" strokeLinecap="round" strokeLinejoin="round"><Art /></svg></div>
}
