import { sql, tx, type Sql } from '@/lib/db'
import { AppError, invalid, notFound } from '@/lib/errors'
import { renderText } from '@/lib/math'
import { audit } from '../audit'
import { openEnrollment } from '../enrollment'
import { notifyStaff } from '../notifications'
import { getExam, KIND_NAME, type Exam } from './catalog'
import { lessonStates } from './journey'
import { pickFirst, pickRetry, shuffle } from './pick'

const GRACE_SECONDS = 30
const STALE_SECONDS = 90
export type Attempt = {
  id: number; exam_id: number; student_id: number; number: number; status: 'in_progress' | 'submitted' | 'expired'
  started_at: Date; deadline_at: Date; finished_at: Date | null; declined_retry_at: Date | null
  correct_count: number | null; wrong_count: number | null; blank_count: number | null; score_tenths: number | null; max_tenths: number | null
}

/** المنصة كانت واقعة ولسه الـ worker ماعوضش الوقت؟ طول ما الإجابة أيوه، مفيش محاولة بتتقفل */
const heartbeatStale = async (db: Sql) =>
  (await db<{ stale: boolean }[]>`SELECT beat_at < now() - ${STALE_SECONDS} * interval '1 second' AS stale FROM heartbeat`)[0]?.stale ?? false

/** null = يقدر يبدأ، أو السبب */
export async function lockReason(exam: Exam, studentId: number, cohortId: number, db: Sql = sql): Promise<string | null> {
  if (exam.cohort_id !== cohortId || !exam.published_at) throw notFound()
  const now = Date.now()
  if (exam.opens_at && now < exam.opens_at.getTime()) return 'The exam is not open yet.'
  if (exam.closes_at && now >= exam.closes_at.getTime()) return 'The exam has closed.'
  if (exam.lesson_id) {
    const [l] = await lessonStates(studentId, cohortId, { lessonId: exam.lesson_id }, db)
    if (!l.taught) return 'It opens when the class ends.'
    if (exam.kind === 'hard' && !l.studied) return 'Study the file first, then press “I studied the file”.'
    if (exam.kind === 'cumulative' && !l.has_earlier) return 'Cumulative quizzes start from the second lesson of a course.'
    if (exam.kind === 'cumulative' && l.hard.finished === 0) return 'Take the hard quiz first.'
  }
  if (exam.kind === 'daily_review') {
    const [r] = await db<{ n: number }[]>`SELECT count(*)::int AS n FROM attempts a JOIN exams e ON e.id = a.exam_id JOIN attempt_items i ON i.attempt_id = a.id
      WHERE a.student_id = ${studentId} AND e.cohort_id = ${cohortId} AND a.finished_at IS NOT NULL AND e.kind = 'simple'`
    if (r.n < 10) return 'The daily review starts after you finish your first quick quiz.'
  }
  return null
}

export async function startAttempt(studentId: number, examId: number): Promise<number> {
  let empty: string | undefined
  return tx(async (t) => {
    // قفل على الطالب: ضغطتين مع بعض بيطلعوا نفس المحاولة
    await t`SELECT 1 FROM users WHERE id = ${studentId} FOR UPDATE`
    const exam = await getExam(examId, t)
    if (!exam) throw notFound()
    const mine = await t<Attempt[]>`SELECT * FROM attempts WHERE exam_id = ${examId} AND student_id = ${studentId} ORDER BY number`
    const open = mine.find((a) => a.status === 'in_progress')
    if (open) return open.id

    const enrollment = await openEnrollment(studentId, t)
    const reason = await lockReason(exam, studentId, enrollment.cohort_id, t)
    if (reason) throw new AppError('locked', reason)
    const [first] = mine
    if (mine.length >= exam.max_attempts || (first && (first.declined_retry_at || first.correct_count! * 15 === first.max_tenths)))
      throw new AppError('locked', 'You have used all your attempts on this exam.')

    const picked = first ? await pickRetry(t, exam, studentId, first.id) : await pickFirst(t, exam, studentId)
    if (picked.length === 0) {
      // بره الـ transaction عشان التنبيه مايتلغيش مع الخطأ
      empty = `${KIND_NAME[exam.kind]} - ${exam.title}`
      throw new AppError('locked', 'The questions for this exam are still being prepared. Try again a little later.')
    }
    const [a] = await t<{ id: number }[]>`INSERT INTO attempts (exam_id, student_id, number, deadline_at)
      VALUES (${examId}, ${studentId}, ${mine.length + 1}, now() + ${exam.duration_seconds} * interval '1 second') RETURNING id`
    const options = await t<{ question_id: number; ids: number[] }[]>`SELECT question_id, json_agg(id) AS ids FROM question_options
      WHERE question_id IN ${t(picked.map((p) => p.question_id))} GROUP BY 1`
    const byQuestion = new Map(options.map((o) => [o.question_id, o.ids]))
    await t`INSERT INTO attempt_items ${t(picked.map((p, i) => ({
      attempt_id: a.id, position: i + 1, question_id: p.question_id, origin: p.origin, option_order: shuffle(byQuestion.get(p.question_id)!),
    })))}`
    if (picked.length < exam.question_count || picked.some((p) => p.origin === 'fallback'))
      await notifyStaff('shortage', `shortage-${exam.id}`, { title: `Not enough questions: ${KIND_NAME[exam.kind]} - ${exam.title}`, body: `Needed ${exam.question_count} but fewer are available, or the second attempt repeated old questions.`, href: '/staff/questions' }, t)
    return a.id
  }).catch(async (e) => {
    if (empty) await notifyStaff('shortage', `empty-${examId}`, { title: `No questions at all: ${empty}`, href: '/staff/questions' })
    throw e
  })
}

async function lockAttempt(t: Sql, attemptId: number, studentId?: number) {
  const [a] = await t<(Attempt & { late: boolean; past: boolean })[]>`SELECT *, now() > deadline_at + ${GRACE_SECONDS} * interval '1 second' AS late, now() > deadline_at AS past
    FROM attempts WHERE id = ${attemptId} ${studentId ? t`AND student_id = ${studentId}` : t``} FOR UPDATE`
  if (!a) throw notFound()
  return a
}

/** لازم تتنادى والمحاولة مقفولة بـFOR UPDATE */
async function grade(t: Sql, attemptId: number, status: 'submitted' | 'expired' | null) {
  await t`UPDATE attempt_items i SET is_correct = coalesce((SELECT o.is_correct FROM question_options o WHERE o.id = i.chosen_option_id), false) WHERE i.attempt_id = ${attemptId}`
  await t`UPDATE attempts a SET ${status ? t`status = ${status}, finished_at = CASE WHEN ${status} = 'expired' THEN a.deadline_at ELSE now() END,` : t``}
      correct_count = c.ok, wrong_count = c.answered - c.ok, blank_count = c.n - c.answered
    FROM (SELECT count(*) FILTER (WHERE is_correct) AS ok, count(chosen_option_id) AS answered, count(*) AS n FROM attempt_items WHERE attempt_id = ${attemptId}) c
    WHERE a.id = ${attemptId}`
}

export type AnswerInput = { position: number; optionId: number | null; seq: number }

export async function saveAnswers(studentId: number, attemptId: number, answers: AnswerInput[]) {
  const r = await tx(async (t) => {
    const a = await lockAttempt(t, attemptId, studentId)
    if (a.status !== 'in_progress') return null
    if (a.late && !(await heartbeatStale(t))) {
      await grade(t, a.id, 'expired')
      return null
    }
    const accepted: number[] = []
    for (const x of answers) {
      const [row] = await t<{ position: number }[]>`UPDATE attempt_items SET chosen_option_id = ${x.optionId}, client_seq = ${x.seq}, answered_at = now()
        WHERE attempt_id = ${a.id} AND position = ${x.position} AND client_seq < ${x.seq} AND (${x.optionId}::bigint IS NULL OR ${x.optionId}::bigint = ANY (option_order)) RETURNING position`
      if (row) { accepted.push(row.position); continue }
      const [same] = await t`SELECT 1 FROM attempt_items WHERE attempt_id = ${a.id} AND position = ${x.position} AND client_seq = ${x.seq} AND chosen_option_id IS NOT DISTINCT FROM ${x.optionId}`
      if (same) accepted.push(x.position) // إعادة إرسال لنفس الإجابة بعد ما الرد ضاع
    }
    return { deadlineAt: a.deadline_at, serverNow: new Date(), accepted }
  })
  if (!r) throw new AppError('attempt_finished', 'This attempt has ended.')
  return r
}

export const submitAttempt = (studentId: number, attemptId: number) => tx(async (t) => {
  const a = await lockAttempt(t, attemptId, studentId)
  if (a.status === 'in_progress') await grade(t, a.id, a.past ? 'expired' : 'submitted')
})

/** بيصحح كل اللي وقته خلص. لو المنصة لسه راجعة من عطل، بيستنى التمديد */
export async function finishExpired() {
  if (await heartbeatStale(sql)) return 0
  const rows = await sql<{ id: number }[]>`SELECT id FROM attempts WHERE status = 'in_progress' AND deadline_at < now() - ${GRACE_SECONDS} * interval '1 second' LIMIT 500`
  let n = 0
  for (const r of rows) {
    await tx(async (t) => {
      const a = await lockAttempt(t, r.id)
      if (a.status === 'in_progress' && a.late) { await grade(t, a.id, 'expired'); n++ }
    })
  }
  return n
}

export type RunnerItem = { position: number; html: string; image: string | null; section: string | null; options: { id: number; html: string }[]; chosen: number | null; seq: number }

/** اللي بيوصل للمتصفح وقت الحل. ممنوع يدخل هنا الإجابة الصح أو الشرح أو المصدر */
export async function attemptForRunner(studentId: number, attemptId: number) {
  const [a] = await sql<(Attempt & { title: string; kind: Exam['kind'] })[]>`SELECT a.*, e.title, e.kind FROM attempts a JOIN exams e ON e.id = a.exam_id WHERE a.id = ${attemptId} AND a.student_id = ${studentId}`
  if (!a) throw notFound()
  if (a.status !== 'in_progress') return null
  if (Date.now() > a.deadline_at.getTime() + GRACE_SECONDS * 1000 && !(await heartbeatStale(sql))) {
    await finishExpired()
    return null
  }
  const rows = await sql<{ position: number; stem: string; image_key: string | null; section: string | null; option_order: number[]; chosen_option_id: number | null; client_seq: number; options: Record<string, string> }[]>`
    SELECT i.position, q.stem, q.image_key, s.section, to_json(i.option_order) AS option_order, i.chosen_option_id, i.client_seq,
      (SELECT json_object_agg(o.id, o.body) FROM question_options o WHERE o.question_id = q.id) AS options
    FROM attempt_items i JOIN questions q ON q.id = i.question_id JOIN lessons l ON l.id = q.lesson_id JOIN chapters c ON c.id = l.chapter_id JOIN subjects s ON s.id = c.subject_id
    WHERE i.attempt_id = ${attemptId} ORDER BY i.position`
  const items: RunnerItem[] = rows.map((r) => ({
    position: r.position, html: renderText(r.stem), image: r.image_key, section: a.kind === 'full' ? r.section : null,
    options: r.option_order.map((id) => ({ id, html: renderText(r.options[id]) })), chosen: r.chosen_option_id, seq: r.client_seq,
  }))
  return { id: a.id, title: a.title, kind: a.kind, number: a.number, deadlineAt: a.deadline_at.getTime(), serverNow: Date.now(), items }
}

export type ResultItem = { position: number; code: string; html: string; image: string | null; correct: boolean; blank: boolean; origin: string; topic: string | null; lesson: string
  options: { id: number; html: string; chosen: boolean; right: boolean | null }[]; explanation: string | null }

export async function attemptResult(studentId: number, attemptId: number) {
  const [a] = await sql<Attempt[]>`SELECT * FROM attempts WHERE id = ${attemptId} AND student_id = ${studentId}`
  if (!a) throw notFound()
  if (a.status === 'in_progress') return null
  const exam = (await getExam(a.exam_id))!
  const all = await sql<Attempt[]>`SELECT * FROM attempts WHERE exam_id = ${a.exam_id} AND student_id = ${studentId} ORDER BY number`
  const closed = !!exam.closes_at && Date.now() >= exam.closes_at.getTime()
  const perfect = all[0].correct_count! * 15 === all[0].max_tenths
  const canRetry = exam.max_attempts > all.length && !all[0].declined_retry_at && !perfect && !closed
  const retryOpen = all.some((x) => x.status === 'in_progress')
  // الشامل: الإجابات بعد ما آخر واحد بدأ يخلص
  const revealAt = exam.kind === 'full' ? new Date(exam.closes_at!.getTime() + exam.duration_seconds * 1000) : null
  const reveal = !canRetry && !retryOpen && (!revealAt || Date.now() >= revealAt.getTime())
  const rows = await sql<{ position: number; code: string; stem: string; image_key: string | null; option_order: number[]; chosen_option_id: number | null; is_correct: boolean; origin: string; explanation: string; topic: string | null; lesson: string; options: Record<string, { b: string; c: boolean }> }[]>`
    SELECT i.position, q.code, q.stem, q.image_key, to_json(i.option_order) AS option_order, i.chosen_option_id, i.is_correct, i.origin, q.explanation, tp.name AS topic, l.title AS lesson,
      (SELECT json_object_agg(o.id, json_build_object('b', o.body, 'c', o.is_correct)) FROM question_options o WHERE o.question_id = q.id) AS options
    FROM attempt_items i JOIN questions q ON q.id = i.question_id JOIN lessons l ON l.id = q.lesson_id LEFT JOIN topics tp ON tp.id = q.topic_id
    WHERE i.attempt_id = ${attemptId} ORDER BY i.position`
  const items: ResultItem[] = rows.map((r) => ({
    position: r.position, code: r.code, html: renderText(r.stem), image: r.image_key, correct: r.is_correct, blank: r.chosen_option_id === null, origin: r.origin, topic: r.topic, lesson: r.lesson,
    options: r.option_order.map((id) => ({ id, html: renderText(r.options[id].b), chosen: id === r.chosen_option_id, right: reveal ? r.options[id].c : null })),
    explanation: reveal ? renderText(r.explanation) : null,
  }))
  return { attempt: a, exam, all, canRetry, retryOpen, reveal, revealAt, items }
}

export async function declineRetry(studentId: number, attemptId: number) {
  const [r] = await sql`UPDATE attempts a SET declined_retry_at = now() FROM exams e WHERE e.id = a.exam_id AND a.id = ${attemptId} AND a.student_id = ${studentId}
    AND a.number = 1 AND a.finished_at IS NOT NULL AND e.max_attempts = 2 AND NOT EXISTS (SELECT 1 FROM attempts b WHERE b.exam_id = a.exam_id AND b.student_id = a.student_id AND b.number = 2) RETURNING a.id`
  if (!r) throw invalid('There is no second attempt to give up.')
}

// ===== تمديد وأعطال =====

/** فتح محاولة لوقت زيادة، حتى لو خلصت (نت الطالب قطع مثلًا) */
export const extendAttempt = (attemptId: number, minutes: number, reason: string, by: number) => tx(async (t) => {
  if (!(minutes >= 1 && minutes <= 180)) throw invalid('Extend by 1 to 180 minutes.')
  const a = await lockAttempt(t, attemptId)
  const [later] = await t`SELECT 1 FROM attempts WHERE exam_id = ${a.exam_id} AND student_id = ${a.student_id} AND number > ${a.number}`
  if (later || a.declined_retry_at) throw invalid('The student started the second attempt or saw the answers, so the first cannot be reopened.')
  await t`UPDATE attempts SET deadline_at = greatest(deadline_at, now()) + ${minutes} * interval '1 minute', status = 'in_progress', finished_at = NULL,
    correct_count = NULL, wrong_count = NULL, blank_count = NULL WHERE id = ${a.id}`
  await t`UPDATE attempt_items SET is_correct = NULL WHERE attempt_id = ${a.id}`
  await t`INSERT INTO attempt_extensions (attempt_id, seconds, granted_by, reason) VALUES (${a.id}, ${minutes * 60}, ${by}, ${reason})`
  await audit(t, by, 'attempt.extend', 'attempts', a.id, { minutes, reason })
})

export async function extendAll(examId: number, minutes: number, reason: string, by: number) {
  if (!(minutes >= 1 && minutes <= 180)) throw invalid('Extend by 1 to 180 minutes.')
  return tx(async (t) => {
    const rows = await t<{ id: number }[]>`UPDATE attempts SET deadline_at = deadline_at + ${minutes} * interval '1 minute' WHERE exam_id = ${examId} AND status = 'in_progress' RETURNING id`
    for (const r of rows) await t`INSERT INTO attempt_extensions (attempt_id, seconds, granted_by, reason) VALUES (${r.id}, ${minutes * 60}, ${by}, ${reason})`
    await audit(t, by, 'exam.extend_all', 'exams', examId, { minutes, reason, attempts: rows.length })
    return rows.length
  })
}

/** بتتنادى بس بعد ما فحص /healthz ينجح. لو فيه فجوة بتسجل عطل وترجع الوقت الضايع */
export const beat = () => tx(async (t) => {
  const [last] = await t<{ beat_at: Date; stale: boolean }[]>`SELECT beat_at, beat_at < now() - ${STALE_SECONDS} * interval '1 second' AS stale FROM heartbeat FOR UPDATE`
  let extended = 0
  if (last?.stale) {
    const [o] = await t<{ id: number }[]>`INSERT INTO outages (started_at, ended_at) SELECT beat_at, now() FROM heartbeat ON CONFLICT (started_at) DO NOTHING RETURNING id`
    if (o) {
      const rows = await t<{ id: number; seconds: number }[]>`SELECT a.id, ceil(extract(epoch FROM o.ended_at - greatest(o.started_at, a.started_at)))::int AS seconds
        FROM attempts a, outages o WHERE o.id = ${o.id} AND a.status = 'in_progress' AND a.deadline_at > o.started_at AND a.started_at < o.ended_at FOR UPDATE OF a`
      for (const r of rows) {
        await t`UPDATE attempts SET deadline_at = deadline_at + ${r.seconds} * interval '1 second' WHERE id = ${r.id}`
        await t`INSERT INTO attempt_extensions (attempt_id, seconds, outage_id) VALUES (${r.id}, ${r.seconds}, ${o.id})`
      }
      extended = rows.length
    }
  }
  await t`INSERT INTO heartbeat (beat_at) VALUES (now()) ON CONFLICT (id) DO UPDATE SET beat_at = now()`
  return { extended }
})
export const workerHealthy = async () => (await sql`SELECT 1 FROM heartbeat WHERE beat_at > now() - ${STALE_SECONDS} * interval '1 second'`).length > 0

/** تصليح مفتاح إجابة: بيغير الصح ويعيد تصحيح كل المحاولات المنتهية */
export const fixAnswerKey = (questionId: number, position: number, by: number) => tx(async (t) => {
  const [o] = await t<{ id: number; is_correct: boolean }[]>`SELECT id, is_correct FROM question_options WHERE question_id = ${questionId} AND position = ${position}`
  if (!o) throw notFound()
  if (o.is_correct) throw invalid('This is already the correct answer.')
  await t`UPDATE question_options SET is_correct = false WHERE question_id = ${questionId} AND is_correct`
  await t`UPDATE question_options SET is_correct = true WHERE id = ${o.id}`
  const rows = await t<{ id: number }[]>`SELECT a.id FROM attempts a WHERE a.finished_at IS NOT NULL AND EXISTS (SELECT 1 FROM attempt_items i WHERE i.attempt_id = a.id AND i.question_id = ${questionId}) FOR UPDATE`
  for (const r of rows) await grade(t, r.id, null)
  await audit(t, by, 'question.rekey', 'questions', questionId, { position, attempts: rows.length })
  return rows.length
})

export async function markFileOpened(enrollmentId: number, lessonId: number) {
  await sql`INSERT INTO lesson_progress (enrollment_id, lesson_id, file_opened_at) VALUES (${enrollmentId}, ${lessonId}, now()) ON CONFLICT DO NOTHING`
}
export async function markStudied(studentId: number, lessonId: number) {
  const e = await openEnrollment(studentId)
  const [r] = await sql`UPDATE lesson_progress SET studied_at = coalesce(studied_at, now()) WHERE enrollment_id = ${e.id} AND lesson_id = ${lessonId} AND file_opened_at IS NOT NULL RETURNING 1`
  if (!r) throw invalid('Open the file and study it first.')
}
