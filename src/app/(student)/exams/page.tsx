import { ExamCard } from '@/components/exam-card'
import { Empty, Page } from '@/components/ui'
import { openStudent } from '@/lib/student'
import { cardState, studentExams, type CardState } from '@/modules/exams/list'

export const metadata = { title: 'Exams' }
const GROUPS: [string, CardState[]][] = [['Open now', ['running', 'open', 'retry']], ['Coming up', ['soon']], ['Past', ['done', 'missed']]]
export default async function Exams() {
  const { user, cohort } = await openStudent()
  const exams = await studentExams(user.id, cohort.id)
  return (
    <Page title="Exams" sub="The quizzes of each lesson are on the lesson page.">
      {exams.length === 0 && <Empty>Chapter, cumulative, subject and full exams appear here on schedule.</Empty>}
      {GROUPS.map(([name, states]) => { const list = exams.filter((e) => states.includes(cardState(e))); return list.length > 0 && <section key={name} className="grid gap-3"><h2>{name}</h2><ul className="grid gap-3 md:grid-cols-2">{list.map((e) => <ExamCard key={e.id} e={e} />)}</ul></section> })}
    </Page>
  )
}
