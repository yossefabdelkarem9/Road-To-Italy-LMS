import { importAction } from '@/app/actions/staff'
import { ActionForm } from '@/components/action-form'
import { Input, Page, Section } from '@/components/ui'
import { requireRole } from '@/lib/session'

export const metadata = { title: 'رفع أسئلة' }
export default async function Import() {
  await requireRole('staff')
  return <Page title="رفع أسئلة" sub="المنصة بتراجع الملف كله الأول، ومفيش سؤال بيتحفظ قبل ما تعتمده.">
    <Section title="1. القالب"><p>نفس الأعمدة بالاسم ده بالظبط. المعادلات بين علامتين <bdi dir="ltr" className="font-question">$x^2$</bdi>، والكيميا <bdi dir="ltr" className="font-question">{'$\\ce{H2SO4}$'}</bdi>.</p><a className="btn btn-line w-fit" href="/api/staff/template" download>نزّل القالب</a></Section>
    <Section title="2. الملف"><ActionForm action={importAction} submit="راجع الملف"><Input label="ملف الإكسل" name="sheet" type="file" accept=".xlsx" required /><Input label="صور الأسئلة، ملف ZIP (اختياري)" hint="اسم كل صورة زي اللي في عمود image. لحد 50MB" name="images" type="file" accept=".zip" /></ActionForm></Section></Page>
}
