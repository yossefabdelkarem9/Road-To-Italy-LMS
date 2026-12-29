import { steps, type LessonState, type Step, type StepKey } from '@/modules/exams/journey'

export const STEP_DO: Record<StepKey, string> = { session: 'Attend the class', simple: 'Take the quick quiz', file: 'Study the file', hard: 'Take the hard quiz', cumulative: 'Take the cumulative quiz' }
export const STEP_NAME: Record<StepKey, string> = { session: 'Class', simple: 'Quick quiz', file: 'Study file', hard: 'Hard quiz', cumulative: 'Cumulative quiz' }

/** تقدم كورس كامل: الخطوات اللي خلصت من كل خطوات الكورس، حتى الدروس اللي لسه ماتشرحتش */
export function courseProgress(lessons: LessonState[]) {
  const all = lessons.map((l) => ({ l, st: steps(l) }))
  const total = all.reduce((n, x) => n + x.st.length, 0)
  const done = all.reduce((n, x) => n + x.st.filter((s) => s.state === 'done').length, 0)
  const next = all.find((x) => x.l.taught && x.st.some((s) => s.state === 'current'))
  return { percent: total ? Math.round((100 * done) / total) : 0, lessonsDone: all.filter((x) => isDone(x.st)).length, next: next && { l: next.l, step: next.st.find((s) => s.state === 'current')! } }
}
export const isDone = (st: Step[]) => st.every((s) => s.state === 'done')
