import { Cover } from '@/components/cover'
import { Brand } from '@/components/ui'

const WALL = ['biology', 'chemistry', 'physics_math', 'logic', 'reading'] as const
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh grid-rows-[auto_1fr] bg-surface lg:grid-cols-[1fr_26rem] lg:grid-rows-1 xl:grid-cols-[1fr_34rem]">
      <div className="lg:order-first"><div className="border-b border-line px-4 py-4 sm:px-8 lg:border-0 lg:px-12 lg:py-8"><Brand href="/" /></div>
        <main className="mx-auto w-full max-w-xl px-4 py-8 sm:px-8 lg:py-12">{children}</main></div>
      <aside aria-hidden className="sticky top-0 hidden h-dvh grid-rows-5 lg:grid">{WALL.map((s) => <Cover key={s} section={s} className="min-h-0" />)}</aside>
    </div>
  )
}
