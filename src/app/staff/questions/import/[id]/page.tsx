import Link from 'next/link'
import { notFound } from 'next/navigation'
import { commitImportAction } from '@/app/actions/staff'
import { ActionForm } from '@/components/action-form'
import { Page, Section, Table } from '@/components/ui'
import { dateTime } from '@/lib/format'
import { requireRole } from '@/lib/session'
import { getImport } from '@/modules/bank'

export default async function ImportReport({ params }: PageProps<'/staff/questions/import/[id]'>) {
  await requireRole('staff')
  const i = await getImport(Number((await params).id) || 0)
  if (!i) notFound()
  const r = i.report
  return <Page title={r.errors.length ? 'الملف فيه أخطاء' : i.committed_at ? 'الملف اتعتمد' : 'الملف سليم'} sub={<><bdi>{i.file_name}</bdi> · {dateTime(i.committed_at ?? i.created_at)}</>}>
    {r.errors.length > 0 ? <Section title={`${r.errors.length} خطأ`} note="مفيش حاجة اتحفظت. صلحهم في الإكسل وارفعه تاني."><Table head={['الصف', 'العمود', 'المشكلة']} empty="">{r.errors.map((e, k) => <tr key={k}><td className="num">{e.row}</td><td dir="ltr" className="text-end">{e.column}</td><td>{e.message}</td></tr>)}</Table><Link className="btn w-fit" href="/staff/questions/import">ارفع الملف المتصلح</Link></Section>
      : <Section title={`${r.total} سؤال`}><p className="num">جديد {r.added} · متعدل {r.changed} · زي ما هو {r.same}</p>{!i.committed_at ? <ActionForm action={commitImportAction} submit="اعتمد الأسئلة" hidden={{ id: i.id }} /> : <Link className="link" href="/staff/questions">بنك الأسئلة</Link>}<Table head={['الدرس', 'سهل', 'صعب', 'للشامل']} empty="">{r.lessons.map((l) => <tr key={l.code}><td dir="ltr" className="text-end">{l.code}</td><td className="num">{l.easy}</td><td className="num">{l.hard}</td><td className="num">{l.full}</td></tr>)}</Table></Section>}</Page>
}
