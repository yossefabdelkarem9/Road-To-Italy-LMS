import { sql } from '@/lib/db'
import type { Exam } from './catalog'

export type ExamCard = Exam & { subject: string | null; attempts: { id: number; number: number; done: boolean; score: number | null; max: number | null; declined: boolean; at: string | null }[] }

/** الامتحانات اللي مش جوه درس: مراجعة وشابتر ومادة وشامل، والدروس اللي فيها محاولة */
export const studentExams = (studentId: number, cohortId: number) => sql<ExamCard[]>`
  SELECT e.*, s.name AS subject, coalesce((SELECT json_agg(json_build_object('id', a.id, 'number', a.number, 'done', a.finished_at IS NOT NULL, 'score', a.score_tenths, 'max', a.max_tenths, 'declined', a.declined_retry_at IS NOT NULL, 'at', a.finished_at) ORDER BY a.number)
    FROM attempts a WHERE a.exam_id = e.id AND a.student_id = ${studentId}), '[]') AS attempts
  FROM exams e LEFT JOIN chapters c ON c.id = e.chapter_id LEFT JOIN subjects s ON s.id = coalesce(e.subject_id, c.subject_id)
  WHERE e.cohort_id = ${cohortId} AND e.published_at IS NOT NULL AND e.lesson_id IS NULL AND (e.kind <> 'daily_review' OR e.closes_at > now() OR EXISTS (SELECT 1 FROM attempts a WHERE a.exam_id = e.id AND a.student_id = ${studentId}))
  ORDER BY coalesce(e.opens_at, 'epoch') DESC, e.id DESC`

export type CardState = 'open' | 'running' | 'retry' | 'soon' | 'missed' | 'done'
export function cardState(e: ExamCard, now = Date.now()): CardState {
  if (e.attempts.some((a) => !a.done)) return 'running'
  if (e.opens_at && now < e.opens_at.getTime()) return 'soon'
  const closed = !!e.closes_at && now >= e.closes_at.getTime()
  const [first] = e.attempts
  if (!first) return closed ? 'missed' : 'open'
  return !closed && e.attempts.length < e.max_attempts && !first.declined && first.score !== first.max ? 'retry' : 'done'
}
