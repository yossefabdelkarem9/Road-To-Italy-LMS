import { ExamCard } from '@/components/exam-card'
import { Empty, Page } from '@/components/ui'
import { openStudent } from '@/lib/student'
import { cardState, studentExams, type CardState } from '@/modules/exams/list'

export const metadata = { title: 'الامتحانات' }
const GROUPS: [string, CardState[]][] = [['مفتوحة دلوقتي', ['running', 'open', 'retry']], ['جاية', ['soon']], ['اللي فات', ['done', 'missed']]]
export default async function Exams() {
  const { user, cohort } = await openStudent()
  const exams = await studentExams(user.id, cohort.id)
  return (
    <Page title="الامتحانات" sub="امتحانات كل درس موجودة في صفحة الدرس نفسه.">
      {exams.length === 0 && <Empty>الشابتر والمادة والشامل هيظهروا هنا في مواعيدهم.</Empty>}
      {GROUPS.map(([name, states]) => { const list = exams.filter((e) => states.includes(cardState(e))); return list.length > 0 && <section key={name} className="grid gap-3"><h2>{name}</h2><ul className="grid gap-3 md:grid-cols-2">{list.map((e) => <ExamCard key={e.id} e={e} />)}</ul></section> })}
    </Page>
  )
}
