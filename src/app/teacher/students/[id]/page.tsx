import { Accuracy, Scores, Weak } from '@/components/progress'
import { ScoreTrend, Snapshot, Timeline } from '@/components/tracking'
import { Page, Section, tabOf, Tabs } from '@/components/ui'
import { or404 } from '@/lib/page'
import { cohortContext } from '@/lib/staff'
import { primaryTeachers, studentEnrollment } from '@/modules/enrollment'
import { assertTeacherOf, studentScores, subjectAccuracy, weakTopics } from '@/modules/reports'
import { scoreTrend, timeline, tracking } from '@/modules/tracking'

export default async function StudentPage({ params, searchParams }: PageProps<'/teacher/students/[id]'>) {
  const { user, cohort } = await cohortContext('teacher')
  const s = await or404(assertTeacherOf(user.id, Number((await params).id) || 0, cohort.id))
  const tab = tabOf((await searchParams).tab, ['overview', 'scores', 'activity'])
  // المواد اللي المدرس ده أساسي فيها للطالب بس
  const mine = new Set((await primaryTeachers((await studentEnrollment(s.id)).id)).filter((p) => p.teacher_id === user.id).map((p) => p.subject_id))
  const [[t], scores, weak, acc, trend, moments] = await Promise.all([tracking(cohort.id, { teacherId: user.id, studentId: s.id }), studentScores(s.id, cohort.id, user.id), weakTopics(s.id, cohort.id), subjectAccuracy(s.id, cohort.id), scoreTrend(s.id, cohort.id, user.id), timeline(s.id, cohort.id, { teacherId: user.id })])
  return <Page title={s.full_name} sub="Results in your courses only." back={{ href: '/teacher/students', label: 'My students' }}>
    {t && <Snapshot t={t} />}
    <Tabs base={`/teacher/students/${s.id}`} now={tab} items={[{ key: 'overview', label: 'Overview' }, { key: 'scores', label: 'Scores' }, { key: 'activity', label: 'Activity' }]} />
    {tab === 'overview' && <><Section title="Average each week" note="First attempts, with negative marking"><ScoreTrend rows={trend} /></Section><div className="grid gap-4 md:grid-cols-2 [&>*]:min-w-0"><Section title="Level"><Accuracy rows={acc.filter((r) => mine.has(r.subject_id))} /></Section><Section title="Weak topics"><Weak rows={weak.filter((r) => mine.has(r.subject_id))} /></Section></div></>}
    {tab === 'scores' && <Section title="Scores"><Scores rows={scores} /></Section>}
    {tab === 'activity' && <Section title="Recent activity"><Timeline rows={moments} /></Section>}</Page>
}
