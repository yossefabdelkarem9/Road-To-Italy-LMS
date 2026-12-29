import { notFound } from 'next/navigation'
import * as A from '@/app/actions/staff'
import { ActionForm } from '@/components/action-form'
import { Fold, Input, Page, Section, Tag } from '@/components/ui'
import { cohortContext } from '@/lib/staff'
import { coversText } from '@/modules/courses'
import { curriculumTree, lessonFiles, listSubjects } from '@/modules/curriculum'

const Fields = ({ code, title }: { code?: string; title?: string }) => <><Input label="Name" name="title" defaultValue={title} required /><Input label="Code" name="code" defaultValue={code} required /></>
export default async function SubjectPage({ params }: PageProps<'/staff/curriculum/[id]'>) {
  const { cohort } = await cohortContext('staff')
  const id = Number((await params).id)
  const s = (await listSubjects()).find((x) => x.id === id)
  if (!s) notFound()
  const tree = await curriculumTree(id, cohort.id)
  const files = new Map(await Promise.all(tree.flatMap((c) => c.lessons).map(async (l) => [l.id, await lessonFiles(l.id, cohort.id)] as const)))
  return <Page title={s.name} sub="Chapters, lessons and study files" back={{ href: '/staff/curriculum', label: 'Curriculum' }}>
    {tree.map((c, i) => <Section key={c.id} title={`Chapter ${i + 1}: ${c.title}`} note={c.code}>
      <ul className="divide-y divide-line border-y border-line">{c.lessons.map((l) => <li key={l.id}><details><summary className="flex flex-wrap items-center justify-between gap-2 py-3"><span>{l.title} <bdi className="text-sm text-soft">{l.code}</bdi></span><Tag tone={l.files ? 'green' : 'amber'}>{l.files ? 'File uploaded' : 'No file'}</Tag></summary><div className="grid gap-5 pb-5 lg:grid-cols-2">
        <div className="grid content-start gap-3"><h3>Study files</h3>{files.get(l.id)!.map((f) => <div key={f.id} className="flex items-center justify-between gap-3"><a className="link" href={`/api/files/${f.id}`} target="_blank">{f.title}</a><ActionForm action={A.removeFileAction} submit="Remove" button="btn btn-line btn-sm" hidden={{ file: f.id }} confirm="Students will no longer see this file. Are you sure?" /></div>)}
          <ActionForm action={A.uploadFileAction} submit="Upload" button="btn btn-line" hidden={{ lesson: l.id }} reset><Input label="File name" name="title" defaultValue={`${l.title}`} required /><Input label="PDF" name="file" type="file" accept="application/pdf" hint="Up to 50MB" required /></ActionForm></div>
        <div className="grid content-start gap-3"><h3>Lesson</h3><ActionForm action={A.lessonAction} submit="Save" button="btn btn-line" hidden={{ id: l.id, chapter: c.id }}><Fields code={l.code} title={l.title} /></ActionForm></div></div></details></li>)}</ul>
      <div className="flex flex-wrap gap-x-8 gap-y-2"><Fold title="Add a lesson"><ActionForm action={A.lessonAction} submit="Add" hidden={{ chapter: c.id }} reset><Fields code={`${c.code}-${String(c.lessons.length + 1).padStart(2, '0')}`} /></ActionForm></Fold><Fold title="Edit chapter"><ActionForm action={A.chapterAction} submit="Save" hidden={{ id: c.id, subject: id }}><Fields code={c.code} title={c.title} /></ActionForm></Fold></div>
      <div className={`flex flex-wrap items-center justify-between gap-3 rounded-md px-4 py-3 ${c.checkpoint ? 'bg-sand' : 'bg-paper'}`}><p><b className="font-medium">{c.checkpoint ? 'Cumulative exam after this chapter' : 'No cumulative exam after this chapter'}</b><br /><span className="text-sm text-soft">{c.checkpoint ? `${coversText(i)}. It opens when all of them are taught.` : 'Add one to test everything taught up to here.'}</span></p>
        <ActionForm action={A.checkpointAction} submit={c.checkpoint ? 'Remove cumulative exam' : 'Add cumulative exam'} button="btn btn-line btn-sm" hidden={{ chapter: c.id, on: c.checkpoint ? 0 : 1 }} /></div></Section>)}
    <Section title="New chapter"><ActionForm action={A.chapterAction} submit="Add chapter" hidden={{ subject: id }} reset className="grid gap-4 sm:grid-cols-2"><Fields code={`${s.code}-${String(tree.length + 1).padStart(2, '0')}`} /></ActionForm></Section></Page>
}
