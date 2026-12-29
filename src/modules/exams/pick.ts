import type { Sql } from '@/lib/db'
import type { Exam } from './catalog'
import { FULL_SECTIONS } from './catalog'

export type Picked = { question_id: number; origin: 'new' | 'retry' | 'fallback' }
type Candidate = { id: number; code: string; lesson_id: number; chapter_id: number; topic_id: number | null; level: 'easy' | 'hard'; last: Date | null }

export function shuffle<T>(xs: T[]): T[] {
  const a = [...xs]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/** أسئلة التدريب المتاحة، اللي الطالب ماشافوش الأول وبعده الأقدم. المشاهدة بالكود عشان النسخ المتعدلة */
const candidates = (t: Sql, studentId: number, lessons: number[], level?: 'easy' | 'hard') => lessons.length === 0 ? Promise.resolve([] as Candidate[]) : t<Candidate[]>`
  SELECT q.id, q.code, q.lesson_id, l.chapter_id, q.topic_id, q.level, seen.last
  FROM questions q JOIN lessons l ON l.id = q.lesson_id
  LEFT JOIN (SELECT o.code, max(a.started_at) AS last FROM attempts a JOIN attempt_items i ON i.attempt_id = a.id JOIN questions o ON o.id = i.question_id
    WHERE a.student_id = ${studentId} GROUP BY 1) seen ON seen.code = q.code
  WHERE q.retired_at IS NULL AND q.pool = 'practice' AND q.lesson_id IN ${t(lessons)} ${level ? t`AND q.level = ${level}` : t``}
  ORDER BY seen.last NULLS FIRST, random()`

/** توزيع بالدور على المجموعات: الجديد الأول من كل المجموعات، وبعده القديم */
export function spread<T extends { last: Date | null }>(rows: T[], n: number, key: (r: T) => unknown): T[] {
  const out: T[] = []
  for (const pass of [rows.filter((r) => !r.last), rows.filter((r) => r.last)]) {
    const groups = new Map<unknown, T[]>()
    for (const r of pass) groups.set(key(r), [...(groups.get(key(r)) ?? []), r])
    const queues = shuffle([...groups.values()])
    while (out.length < n && queues.some((q) => q.length)) {
      for (const q of queues) {
        const r = q.shift()
        if (r && out.length < n) out.push(r)
      }
    }
  }
  return out
}

const asNew = (rows: Candidate[]): Picked[] => rows.map((r) => ({ question_id: r.id, origin: 'new' }))
const ids = (rows: { id: number }[]) => rows.map((r) => r.id)

export async function pickFirst(t: Sql, exam: Exam, studentId: number): Promise<Picked[]> {
  const n = exam.question_count
  const taught = (where: ReturnType<Sql>) => t<{ id: number }[]>`SELECT l.id FROM lessons l JOIN chapters c ON c.id = l.chapter_id
    WHERE EXISTS (SELECT 1 FROM class_sessions s WHERE s.lesson_id = l.id AND s.cohort_id = ${exam.cohort_id} AND s.status = 'ended') AND ${where}`
  switch (exam.kind) {
    case 'simple':
    case 'hard':
      return asNew(spread(await candidates(t, studentId, [exam.lesson_id!], exam.kind === 'simple' ? 'easy' : 'hard'), n, (r) => r.topic_id))
    case 'cumulative': {
      const before = await taught(t`c.subject_id = (SELECT c2.subject_id FROM lessons l2 JOIN chapters c2 ON c2.id = l2.chapter_id WHERE l2.id = ${exam.lesson_id})
        AND (c.sort, c.id, l.sort, l.id) < (SELECT c2.sort, c2.id, l2.sort, l2.id FROM lessons l2 JOIN chapters c2 ON c2.id = l2.chapter_id WHERE l2.id = ${exam.lesson_id})`)
      const now = await candidates(t, studentId, [exam.lesson_id!])
      const old = await candidates(t, studentId, ids(before))
      const a = spread(old, Math.floor(n / 2), (r) => r.lesson_id)
      const b = spread(now, n - a.length, (r) => r.topic_id)
      const used = new Set(ids(a))
      const more = spread(old.filter((r) => !used.has(r.id)), n - a.length - b.length, (r) => r.lesson_id)
      return asNew(shuffle([...a, ...b, ...more]))
    }
    case 'daily_review': {
      const done = await t<{ id: number }[]>`SELECT DISTINCT e.lesson_id AS id FROM attempts a JOIN exams e ON e.id = a.exam_id
        WHERE a.student_id = ${studentId} AND e.cohort_id = ${exam.cohort_id} AND e.kind = 'simple' AND a.finished_at IS NOT NULL`
      return asNew(shuffle(spread(await candidates(t, studentId, ids(done)), n, (r) => r.lesson_id)))
    }
    case 'chapter':
      return asNew(shuffle(spread(await candidates(t, studentId, ids(await taught(t`l.chapter_id = ${exam.chapter_id}`))), n, (r) => `${r.lesson_id}-${r.level}`)))
    case 'checkpoint':
      return asNew(shuffle(spread(await candidates(t, studentId, ids(await taught(t`c.subject_id = (SELECT x.subject_id FROM chapters x WHERE x.id = ${exam.chapter_id})
        AND (c.sort, c.id) <= (SELECT x.sort, x.id FROM chapters x WHERE x.id = ${exam.chapter_id})`))), n, (r) => r.lesson_id)))
    case 'subject':
      return asNew(shuffle(spread(await candidates(t, studentId, ids(await taught(t`c.subject_id = ${exam.subject_id}`))), n, (r) => r.chapter_id)))
    case 'full': {
      const rows = await t<{ id: number; section: string }[]>`SELECT q.id, s.section FROM full_exam_questions f JOIN questions q ON q.id = f.question_id
        JOIN lessons l ON l.id = q.lesson_id JOIN chapters c ON c.id = l.chapter_id JOIN subjects s ON s.id = c.subject_id WHERE f.exam_id = ${exam.id}`
      return FULL_SECTIONS.flatMap((s) => shuffle(rows.filter((r) => r.section === s.section))).map((r) => ({ question_id: r.id, origin: 'new' }))
    }
  }
}

/** المحاولة التانية: اللي ماتجاوبش صح، وتكملة جديدة على نفس النقط (نقطة ← درس ← شابتر) */
export async function pickRetry(t: Sql, exam: Exam, studentId: number, firstAttemptId: number): Promise<Picked[]> {
  const first = await t<{ code: string; is_correct: boolean; topic_id: number | null; lesson_id: number; chapter_id: number; current_id: number | null }[]>`
    SELECT q.code, i.is_correct, q.topic_id, q.lesson_id, l.chapter_id, cur.id AS current_id
    FROM attempt_items i JOIN questions q ON q.id = i.question_id JOIN lessons l ON l.id = q.lesson_id
    LEFT JOIN questions cur ON cur.code = q.code AND cur.retired_at IS NULL WHERE i.attempt_id = ${firstAttemptId}`
  const wrong = first.filter((r) => !r.is_correct)
  const retry: Picked[] = wrong.filter((r) => r.current_id).map((r) => ({ question_id: r.current_id!, origin: 'retry' }))

  const chapters = [...new Set(wrong.map((r) => r.chapter_id))]
  const lessons = ids(await t<{ id: number }[]>`SELECT l.id FROM lessons l WHERE l.chapter_id IN ${t(chapters)} AND (l.id IN ${t([...new Set(first.map((r) => r.lesson_id))])}
    OR EXISTS (SELECT 1 FROM class_sessions s WHERE s.lesson_id = l.id AND s.cohort_id = ${exam.cohort_id} AND s.status = 'ended'))`)
  const level = exam.kind === 'simple' ? 'easy' : exam.kind === 'hard' ? 'hard' : undefined
  const again = new Set(wrong.map((r) => r.code))
  const pool = (await candidates(t, studentId, lessons, level)).filter((c) => !again.has(c.code))
  const fresh = pool.filter((c) => !c.last)

  const need = first.length - retry.length
  const chosen: Candidate[] = []
  const take = (rows: Candidate[], key: (c: Candidate) => unknown) => {
    const used = new Set(ids(chosen))
    chosen.push(...spread(rows.filter((r) => !used.has(r.id)), need - chosen.length, key))
  }
  const topics = new Set(wrong.map((r) => r.topic_id).filter(Boolean))
  const wrongLessons = new Set(wrong.map((r) => r.lesson_id))
  take(fresh.filter((c) => topics.has(c.topic_id)), (c) => c.topic_id)
  take(fresh.filter((c) => wrongLessons.has(c.lesson_id)), (c) => c.lesson_id)
  take(fresh, (c) => c.lesson_id)
  const freshCount = chosen.length
  take(pool.filter((c) => c.last), () => 0)
  return shuffle([...retry, ...chosen.map((c, i): Picked => ({ question_id: c.id, origin: i < freshCount ? 'new' : 'fallback' }))])
}
