/** خط الرحلة: كل خطوة محطة. خلصت = مليانة، دورك = حمرا، مقفولة = فاضية */
export function Line({ children }: { children: React.ReactNode }) {
  return <ol className="grid">{children}</ol>
}

export function Station({ state, title, children, last }: { state: 'done' | 'current' | 'locked'; title: string; children?: React.ReactNode; last?: boolean }) {
  const dot = { done: 'border-pine bg-pine', current: 'border-rosso bg-white ring-4 ring-blush', locked: 'border-[#a9bab0] bg-white' }[state]
  return (
    <li className="grid grid-cols-[1.75rem_1fr] gap-x-3" aria-current={state === 'current' ? 'step' : undefined}>
      <div className="relative flex justify-center">
        {!last && <span className={`absolute top-3 h-full w-1 ${state === 'done' ? 'bg-pine' : 'bg-line'}`} />}
        <span className={`relative mt-1 grid size-5 place-items-center rounded-full border-[3px] ${dot}`}>
          {state === 'done' && <svg viewBox="0 0 12 12" className="size-3" aria-hidden><path d="M2.5 6.5 5 9l4.5-6" fill="none" stroke="#fff" strokeWidth="2" /></svg>}
          {state === 'current' && <span className="size-2 rounded-full bg-rosso" />}
        </span>
      </div>
      <div className={`grid min-w-0 gap-2 ${last ? '' : 'pb-7'}`}>
        <h3 className={state === 'locked' ? 'text-soft' : ''}>{title}<span className="sr-only">{{ done: ' (خلصت)', current: ' (دورك)', locked: ' (مقفولة)' }[state]}</span></h3>
        {children}
      </div>
    </li>
  )
}

/** نفس الفكرة بشكل مختصر في القوايم */
export function MiniLine({ states }: { states: ('done' | 'current' | 'locked')[] }) {
  const done = states.filter((s) => s === 'done').length
  return (
    <span className="flex items-center" role="img" aria-label={`خلصت ${done} من ${states.length} خطوات`}>
      {states.map((s, i) => (
        <span key={i} className="flex items-center">
          {i > 0 && <span className={`h-0.5 w-3 ${states[i - 1] === 'done' ? 'bg-pine' : 'bg-line'}`} />}
          <span className={`size-3 rounded-full border-2 ${s === 'done' ? 'border-pine bg-pine' : s === 'current' ? 'border-rosso bg-rosso' : 'border-[#a9bab0] bg-white'}`} />
        </span>
      ))}
    </span>
  )
}
