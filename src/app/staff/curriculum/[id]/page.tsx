import { notFound } from 'next/navigation'
import * as A from '@/app/actions/staff'
import { ActionForm } from '@/components/action-form'
import { Fold, Input, Page, Section, Tag } from '@/components/ui'
import { cohortContext } from '@/lib/staff'
import { curriculumTree, lessonFiles, listSubjects } from '@/modules/curriculum'

const Fields = ({ code, title }: { code?: string; title?: string }) => <><Input label="الاسم" name="title" defaultValue={title} required /><Input label="الكود" name="code" dir="ltr" defaultValue={code} required /></>
export default async function SubjectPage({ params }: PageProps<'/staff/curriculum/[id]'>) {
  const { cohort } = await cohortContext('staff')
  const id = Number((await params).id)
  const s = (await listSubjects()).find((x) => x.id === id)
  if (!s) notFound()
  const tree = await curriculumTree(id, cohort.id)
  const files = new Map(await Promise.all(tree.flatMap((c) => c.lessons).map(async (l) => [l.id, await lessonFiles(l.id, cohort.id)] as const)))
  return <Page title={s.name_ar}>
    {tree.map((c) => <Section key={c.id} title={c.title} note={<bdi dir="ltr">{c.code}</bdi>}>
      <ul className="divide-y divide-line border-y border-line">{c.lessons.map((l) => <li key={l.id}><details><summary className="flex flex-wrap items-center justify-between gap-2 py-3"><span>{l.title} <bdi dir="ltr" className="text-sm text-soft">{l.code}</bdi></span><Tag tone={l.files ? 'green' : 'amber'}>{l.files ? 'الملف مرفوع' : 'من غير ملف'}</Tag></summary><div className="grid gap-5 pb-5 lg:grid-cols-2">
        <div className="grid content-start gap-3"><h3>ملفات المذاكرة</h3>{files.get(l.id)!.map((f) => <div key={f.id} className="flex items-center justify-between gap-3"><a className="link" href={`/api/files/${f.id}`} target="_blank">{f.title}</a><ActionForm action={A.removeFileAction} submit="شيل" button="btn btn-line btn-sm" hidden={{ file: f.id }} confirm="الملف هيختفي من عند الطلبة. متأكد؟" /></div>)}
          <ActionForm action={A.uploadFileAction} submit="ارفع" button="btn btn-line" hidden={{ lesson: l.id }} reset><Input label="اسم الملف" name="title" defaultValue={`ملف ${l.title}`} required /><Input label="PDF" name="file" type="file" accept="application/pdf" hint="لحد 50MB" required /></ActionForm></div>
        <div className="grid content-start gap-3"><h3>الدرس</h3><ActionForm action={A.lessonAction} submit="احفظ" button="btn btn-line" hidden={{ id: l.id, chapter: c.id }}><Fields code={l.code} title={l.title} /></ActionForm></div></div></details></li>)}</ul>
      <div className="flex flex-wrap gap-x-8 gap-y-2"><Fold title="ضيف درس"><ActionForm action={A.lessonAction} submit="ضيف" hidden={{ chapter: c.id }} reset><Fields code={`${c.code}-${String(c.lessons.length + 1).padStart(2, '0')}`} /></ActionForm></Fold><Fold title="عدّل الشابتر"><ActionForm action={A.chapterAction} submit="احفظ" hidden={{ id: c.id, subject: id }}><Fields code={c.code} title={c.title} /></ActionForm></Fold></div></Section>)}
    <Section title="شابتر جديد"><ActionForm action={A.chapterAction} submit="ضيف الشابتر" hidden={{ subject: id }} reset className="grid gap-4 sm:grid-cols-2"><Fields code={`${s.code}-${String(tree.length + 1).padStart(2, '0')}`} /></ActionForm></Section></Page>
}
