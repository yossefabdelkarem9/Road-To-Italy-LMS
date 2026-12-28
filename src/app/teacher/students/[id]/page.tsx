import { Accuracy, Scores, Weak } from '@/components/progress'
import { Page, Section } from '@/components/ui'
import { or404 } from '@/lib/page'
import { cohortContext } from '@/lib/staff'
import { primaryTeachers, studentEnrollment } from '@/modules/enrollment'
import { assertTeacherOf, studentScores, subjectAccuracy, weakTopics } from '@/modules/reports'

export default async function StudentPage({ params }: PageProps<'/teacher/students/[id]'>) {
  const { user, cohort } = await cohortContext('teacher')
  const s = await or404(assertTeacherOf(user.id, Number((await params).id) || 0, cohort.id))
  // المواد اللي المدرس ده أساسي فيها للطالب بس
  const mine = new Set((await primaryTeachers((await studentEnrollment(s.id)).id)).filter((p) => p.teacher_id === user.id).map((p) => p.subject_id))
  const [scores, weak, acc] = await Promise.all([studentScores(s.id, cohort.id, user.id), weakTopics(s.id, cohort.id), subjectAccuracy(s.id, cohort.id)])
  return <Page title={s.full_name}>
    <div className="grid gap-4 md:grid-cols-2 [&>*]:min-w-0"><Section title="المستوى"><Accuracy rows={acc.filter((r) => mine.has(r.subject_id))} /></Section><Section title="نقط الضعف"><Weak rows={weak.filter((r) => mine.has(r.subject_id))} /></Section></div>
    <Section title="الدرجات"><Scores rows={scores} /></Section></Page>
}
