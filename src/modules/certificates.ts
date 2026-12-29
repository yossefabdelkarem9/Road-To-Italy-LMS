import { randomInt } from 'node:crypto'
import { sql } from '@/lib/db'
import { invalid } from '@/lib/errors'
import { courseProgress } from '@/lib/progress'
import { lessonStates } from './exams/journey'

// من غير حروف وأرقام بتتلخبط في القراية
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
const newCode = () => Array.from({ length: 12 }, () => LETTERS[randomInt(LETTERS.length)]).join('').replace(/(.{4})(?=.)/g, '$1-')

export type Certificate = { code: string; student: string; course: string; section: string | null; cohort: string; lessons: number; issued_at: Date }
export const certificate = async (code: string) => (await sql<Certificate[]>`
  SELECT c.code, u.full_name AS student, s.name AS course, s.section, h.name AS cohort, c.issued_at, (SELECT count(*)::int FROM lessons l JOIN chapters x ON x.id = l.chapter_id WHERE x.subject_id = s.id) AS lessons
  FROM certificates c JOIN users u ON u.id = c.student_id JOIN subjects s ON s.id = c.subject_id JOIN cohorts h ON h.id = c.cohort_id WHERE c.code = ${code.toUpperCase()}`)[0] as Certificate | undefined
export const myCertificates = (studentId: number, cohortId: number) => sql<{ code: string; subject_id: number; course: string; issued_at: Date }[]>`
  SELECT c.code, c.subject_id, s.name AS course, c.issued_at FROM certificates c JOIN subjects s ON s.id = c.subject_id WHERE c.student_id = ${studentId} AND c.cohort_id = ${cohortId} ORDER BY c.issued_at`

/** لما كل خطوات كل الدروس تخلص. لو طلبها تاني بيرجع نفس الشهادة */
export async function issueCertificate(studentId: number, cohortId: number, subjectId: number) {
  if (courseProgress(await lessonStates(studentId, cohortId, { subjectId })).percent < 100) throw invalid('Finish every lesson in the course first.')
  await sql`INSERT INTO certificates (code, student_id, subject_id, cohort_id) VALUES (${newCode()}, ${studentId}, ${subjectId}, ${cohortId}) ON CONFLICT (student_id, subject_id, cohort_id) DO NOTHING`
  return (await sql<{ code: string }[]>`SELECT code FROM certificates WHERE student_id = ${studentId} AND subject_id = ${subjectId} AND cohort_id = ${cohortId}`)[0].code
}
