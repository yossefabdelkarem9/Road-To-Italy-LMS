import { Check, Lock } from 'lucide-react'
import { Icon, type IconName } from './icon'

type State = 'done' | 'current' | 'locked'
/** خطوات الدرس. اللي عليك دلوقتي بارزة، واللي خلصت أو مقفولة هادية */
export const Line = ({ children }: { children: React.ReactNode }) => <ol className="grid gap-3">{children}</ol>

export function Station({ state, title, icon, children }: { state: State; title: string; icon: IconName; children?: React.ReactNode }) {
  return (
    <li aria-current={state === 'current' ? 'step' : undefined} className={`flex gap-4 rounded-lg border p-4 sm:p-5 ${state === 'current' ? 'border-2 border-azure bg-surface' : state === 'done' ? 'border-line bg-surface' : 'border-line'}`}>
      <span className={`grid size-11 shrink-0 place-items-center rounded-full ${state === 'current' ? 'bg-azure text-white' : state === 'done' ? 'bg-sky text-azure' : 'bg-line/60 text-soft'}`}>{state === 'done' ? <Check aria-hidden className="size-5" strokeWidth={2.5} /> : state === 'locked' ? <Lock aria-hidden className="size-4.5" /> : <Icon name={icon} />}</span>
      <div className="grid min-w-0 flex-1 content-center gap-3"><h2 className={`!text-lg ${state === 'locked' ? 'text-soft' : ''}`}>{title}<span className="sr-only">{{ done: ' (done)', current: ' (your turn)', locked: ' (locked)' }[state]}</span></h2>{children}</div>
    </li>
  )
}

/** نفس الخطوات بشكل مختصر في القوايم */
export function StepDots({ states }: { states: State[] }) {
  const done = states.filter((s) => s === 'done').length
  return <span className="flex gap-1" role="img" aria-label={`Finished ${done} of ${states.length} steps`}>{states.map((s, i) => <span key={i} className={`h-1.5 w-5 rounded-full ${s === 'done' ? 'bg-azure' : s === 'current' ? 'bg-azure/35' : 'bg-line'}`} />)}</span>
}
