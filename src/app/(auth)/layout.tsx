import { Brand } from '@/components/ui'

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh grid-rows-[auto_1fr] lg:grid-rows-1 lg:grid-cols-[22rem_1fr]">
      <aside className="flex flex-col justify-between gap-10 bg-pine-deep px-6 py-5 text-white lg:py-10">
        <Brand href="/login" light />
        <ol className="hidden gap-0 lg:grid" aria-hidden>
          {['حصة لايف', 'امتحان بسيط', 'ملف المذاكرة', 'امتحان صعب', 'يوم IMAT'].map((s, i, a) => (
            <li key={s} className="grid grid-cols-[1.5rem_1fr] gap-3">
              <span className="relative flex justify-center">{i < a.length - 1 && <span className="absolute top-3 h-full w-0.5 bg-white/60" />}
                <span className={`relative mt-1 rounded-full border-[3px] border-white ${i === a.length - 1 ? 'size-5 bg-rosso' : 'size-4 bg-pine-deep'}`} /></span>
              <span className={`font-display ${i < a.length - 1 ? 'pb-9 text-lg' : 'text-2xl font-semibold'}`}>{s}</span>
            </li>
          ))}
        </ol>
        <p className="hidden text-sm text-white/75 lg:block">كورس IMAT</p>
      </aside>
      <main className="mx-auto w-full max-w-xl px-4 py-8 sm:px-8 lg:py-14">{children}</main>
    </div>
  )
}
