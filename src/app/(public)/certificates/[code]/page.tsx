import { BadgeCheck } from 'lucide-react'
import { Cover } from '@/components/cover'
import { PrintButton } from '@/components/print-button'
import { Page } from '@/components/ui'
import { cairoDay, count, date } from '@/lib/format'
import { certificate } from '@/modules/certificates'

export const metadata = { title: 'Certificate', robots: { index: false } }
/** صفحة عامة: أي حد معاه الكود يتأكد إن الشهادة حقيقية. الورقة بيضا دايمًا عشان الطباعة */
export default async function CertificatePage({ params }: PageProps<'/certificates/[code]'>) {
  const code = decodeURIComponent((await params).code)
  const c = await certificate(code)
  if (!c) return <div className="wrap max-w-3xl py-16"><Page title="No certificate has this code"><p className="text-soft">Check the code on the certificate. It has 12 letters and numbers, like ABCD-EFGH-2345.</p></Page></div>
  return <div className="wrap grid max-w-5xl gap-6 py-10 print:max-w-none print:p-0">
    <div className="flex flex-wrap items-center justify-between gap-3 print:hidden"><p className="flex items-center gap-2 text-ok"><BadgeCheck aria-hidden className="size-6" strokeWidth={1.75} />This certificate is real. We issued it to {c.student}.</p><PrintButton label="Print or save as PDF" /></div>
    <article className="grid overflow-hidden rounded-lg border border-line bg-white text-[#16233b] [print-color-adjust:exact] sm:grid-cols-[11rem_1fr] print:grid-cols-[11rem_1fr] print:rounded-none">
      <Cover section={c.section} className="h-24 sm:h-full print:h-full" />
      <div className="grid content-between gap-12 p-7 sm:p-12 print:p-12">
        <p className="font-display text-lg font-semibold">Road to Italy</p>
        <div className="grid gap-3"><p className="text-lg text-[#55637a]">Certificate of completion</p><h1 className="!text-4xl sm:!text-5xl">{c.student}</h1><p className="max-w-lg text-lg">finished the {c.course} course: {count(c.lessons, 'lesson', 'lessons')} with every quiz along the way, as part of {c.cohort}.</p></div>
        <dl className="num flex flex-wrap gap-x-12 gap-y-4 border-t border-[#dae1eb] pt-5 text-sm"><div><dt className="text-[#55637a]">Issued</dt><dd className="font-medium">{date(cairoDay(c.issued_at))}</dd></div><div><dt className="text-[#55637a]">Certificate code</dt><dd className="font-medium">{c.code}</dd></div><div className="min-w-0"><dt className="text-[#55637a]">Check it at</dt><dd className="font-medium [overflow-wrap:anywhere]">{(process.env.APP_URL ?? '').replace(/^https?:\/\//, '')}/certificates/{c.code}</dd></div></dl>
      </div>
    </article>
  </div>
}
