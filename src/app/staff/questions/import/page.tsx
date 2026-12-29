import { importAction } from '@/app/actions/staff'
import { ActionForm } from '@/components/action-form'
import { Input, Page, Section } from '@/components/ui'
import { requireRole } from '@/lib/session'

export const metadata = { title: 'Upload questions' }
export default async function Import() {
  await requireRole('staff')
  return <Page title="Upload questions" back={{ href: '/staff/questions', label: 'Question bank' }} sub="The platform checks the whole file first, and no question is saved until you approve it.">
    <Section title="1. Template"><p>Keep these exact column names. Write formulas between two <bdi className="font-question">$x^2$</bdi>{' '}signs, and chemistry with <bdi className="font-question">{'$\\ce{H2SO4}$'}</bdi>.</p><a className="btn btn-line w-fit" href="/api/staff/template" download>Download template</a></Section>
    <Section title="2. File"><ActionForm action={importAction} submit="Check file"><Input label="Excel file" name="sheet" type="file" accept=".xlsx" required /><Input label="Question images, ZIP file (optional)" hint="Each image name must match the image column. Up to 50MB" name="images" type="file" accept=".zip" /></ActionForm></Section></Page>
}
