import { beforeEach, expect, test } from 'vitest'
import { sql } from '@/lib/db'
import * as A from '@/modules/exams/attempts'
import { ensureDailyReview, FULL_SECTIONS, generateFull, publishFull, scheduleExam } from '@/modules/exams/catalog'
import { practiceCounts, practiceSet } from '@/modules/exams/practice'
import { examId, questions, solve, student, study, taught, world, type World } from './factory'

let w: World
let s: Awaited<ReturnType<typeof student>>
beforeEach(async () => {
  await sql`DELETE FROM heartbeat`
  w = await world()
  s = await student(w)
})
const item = async (a: number, position: number) => (await sql`SELECT to_json(option_order) AS o, chosen_option_id AS c, client_seq AS seq FROM attempt_items WHERE attempt_id = ${a} AND position = ${position}`)[0]
const attempt = async (id: number) => (await sql<A.Attempt[]>`SELECT * FROM attempts WHERE id = ${id}`)[0]
const shiftDeadline = (id: number, seconds: number) => sql`UPDATE attempts SET deadline_at = now() + ${seconds} * interval '1 second', started_at = now() - interval '1 hour' WHERE id = ${id}`

test('1: two start presses at the same moment = one attempt', async () => {
  await taught(w)
  const e = await examId(w, 'simple')
  const ids = await Promise.all(Array.from({ length: 8 }, () => A.startAttempt(s.id, e)))
  expect(new Set(ids).size).toBe(1)
})

test('100 students start together without connections blocking each other', async () => {
  await taught(w)
  const e = await examId(w, 'simple')
  const many = await Promise.all(Array.from({ length: 100 }, () => student(w)))
  const ids = await Promise.all(many.map((x) => A.startAttempt(x.id, e)))
  expect(new Set(ids).size).toBe(100)
})

test('2: an older save does not overwrite a newer one, repeats are accepted, and an option of another question is rejected', async () => {
  await taught(w)
  const a = await A.startAttempt(s.id, await examId(w, 'simple'))
  const { o } = await item(a, 1)
  await A.saveAnswers(s.id, a, [{ position: 1, optionId: o[2], seq: 5 }])
  expect((await A.saveAnswers(s.id, a, [{ position: 1, optionId: o[0], seq: 3 }])).accepted).toEqual([])
  expect((await A.saveAnswers(s.id, a, [{ position: 1, optionId: o[2], seq: 5 }])).accepted).toEqual([1])
  expect((await item(a, 1)).c).toBe(o[2])
  const other = (await item(a, 2)).o[0]
  expect((await A.saveAnswers(s.id, a, [{ position: 1, optionId: other, seq: 9 }])).accepted).toEqual([])
  await A.saveAnswers(s.id, a, [{ position: 1, optionId: null, seq: 10 }])
  expect((await item(a, 1)).c).toBeNull()
})

test('3: 30 seconds of grace after the end, then the attempt closes with its answers', async () => {
  await taught(w)
  const a = await A.startAttempt(s.id, await examId(w, 'simple'))
  const { o } = await item(a, 1)
  await shiftDeadline(a, -28)
  await A.saveAnswers(s.id, a, [{ position: 1, optionId: o[0], seq: 1 }])
  await shiftDeadline(a, -31)
  await expect(A.saveAnswers(s.id, a, [{ position: 1, optionId: o[1], seq: 2 }])).rejects.toMatchObject({ code: 'attempt_finished' })
  expect(await attempt(a)).toMatchObject({ status: 'expired', blank_count: 9 })
})

test('4: the student and the worker submitting together = graded once', async () => {
  await taught(w)
  const a = await A.startAttempt(s.id, await examId(w, 'simple'))
  await shiftDeadline(a, -40)
  await Promise.all([A.submitAttempt(s.id, a), A.finishExpired(), A.submitAttempt(s.id, a)])
  expect(await attempt(a)).toMatchObject({ status: 'expired', blank_count: 10, score_tenths: 0 })
})

test('5: a 7 minute outage gives back 7 minutes, once', async () => {
  await taught(w)
  const a = await A.startAttempt(s.id, await examId(w, 'simple'))
  await sql`UPDATE attempts SET started_at = now() - interval '10 minutes', deadline_at = now() + interval '5 minutes' WHERE id = ${a}`
  const before = (await attempt(a)).deadline_at.getTime()
  await sql`INSERT INTO heartbeat (beat_at) VALUES (now() - interval '7 minutes')`
  await A.beat()
  await A.beat()
  expect(Math.abs((await attempt(a)).deadline_at.getTime() - before - 420_000)).toBeLessThan(2000)
})

test('6: an outage across the end: the attempt stays open, saving works, and the same time remains', async () => {
  await taught(w)
  const a = await A.startAttempt(s.id, await examId(w, 'simple'))
  // العطل بدأ من 20 دقيقة، وكان فاضل 5 دقايق
  await sql`UPDATE attempts SET started_at = now() - interval '30 minutes', deadline_at = now() - interval '15 minutes' WHERE id = ${a}`
  await sql`INSERT INTO heartbeat (beat_at) VALUES (now() - interval '20 minutes')`
  expect(await A.finishExpired()).toBe(0)
  const { o } = await item(a, 1)
  await A.saveAnswers(s.id, a, [{ position: 1, optionId: o[0], seq: 1 }])
  expect(await A.attemptForRunner(s.id, a)).not.toBeNull()
  await A.beat()
  await A.finishExpired()
  const after = await attempt(a)
  expect(after.status).toBe('in_progress')
  expect(Math.abs(after.deadline_at.getTime() - Date.now() - 300_000)).toBeLessThan(3000)
})

test('7: second attempt = everything wrong or blank + new questions on the same topics', async () => {
  await taught(w)
  const e = await examId(w, 'simple')
  const a1 = await solve(s.id, e, 6, 2)
  const a2 = await A.startAttempt(s.id, e)
  const wrong = (await sql`SELECT question_id FROM attempt_items WHERE attempt_id = ${a1.id} AND NOT is_correct`).map((r) => r.question_id)
  const items = await sql`SELECT i.question_id, i.origin, q.level FROM attempt_items i JOIN questions q ON q.id = i.question_id WHERE attempt_id = ${a2}`
  expect(items.length).toBe(10)
  expect(items.filter((i) => i.origin === 'retry').map((i) => i.question_id).sort()).toEqual(wrong.sort())
  // البنك 15 سهل: 10 اتشافوا، فالجديد 5 والسادس من القديم
  expect(items.filter((i) => i.origin === 'fallback').length).toBe(1)
  const seen = new Set((await sql`SELECT question_id FROM attempt_items WHERE attempt_id = ${a1.id}`).map((r) => r.question_id))
  for (const i of items.filter((x) => x.origin === 'new')) expect(seen.has(i.question_id)).toBe(false)
  expect(items.every((i) => i.level === 'easy')).toBe(true)
})

test('7b: a short bank uses what exists and tells the team', async () => {
  w = await world({ easy: 6 })
  s = await student(w)
  await taught(w)
  const e = await examId(w, 'simple')
  const a1 = await solve(s.id, e, 3)
  expect(a1.max_tenths).toBe(90)
  const a2 = await A.startAttempt(s.id, e)
  expect((await sql`SELECT 1 FROM attempt_items WHERE attempt_id = ${a2}`).length).toBe(6)
  expect((await sql`SELECT 1 FROM notifications WHERE user_id = ${w.staff.id} AND kind = 'shortage'`).length).toBe(1)
})

test('7c: all correct or given up = no second attempt', async () => {
  await taught(w)
  const e = await examId(w, 'simple')
  await solve(s.id, e, 10)
  await expect(A.startAttempt(s.id, e)).rejects.toMatchObject({ code: 'locked' })
  const s2 = await student(w)
  const a = await solve(s2.id, e, 5)
  expect((await A.attemptResult(s2.id, a.id))!.items[0].explanation).toBeNull()
  await A.declineRetry(s2.id, a.id)
  await expect(A.startAttempt(s2.id, e)).rejects.toMatchObject({ code: 'locked' })
  expect((await A.attemptResult(s2.id, a.id))!.items[0].explanation).toContain('SECRET')
})

test('practice: questions enter only after their answers are revealed, and only for that student', async () => {
  await taught(w)
  const e = await examId(w, 'simple')
  const all = () => practiceSet(s.id, w.cohort.id, { wrong: false })
  const a = await solve(s.id, e, 4, 3)
  expect(await all()).toEqual([])
  // المحاولة التانية شغالة: لسه مستخبي
  const busy = await student(w)
  await solve(busy.id, e, 4, 3)
  await A.startAttempt(busy.id, e)
  expect(await practiceSet(busy.id, w.cohort.id, { wrong: false })).toEqual([])
  await A.declineRetry(s.id, a.id)
  expect((await all()).length).toBe(10)
  const wrong = await practiceSet(s.id, w.cohort.id, { wrong: true, code: w.subject.code })
  const missed = await sql`SELECT question_id FROM attempt_items WHERE attempt_id = ${a.id} AND NOT is_correct`
  expect(wrong.map((q) => q.id).sort()).toEqual(missed.map((r) => r.question_id).sort())
  expect(wrong.every((q) => q.options.filter((o) => o.right).length === 1)).toBe(true)
  expect((await practiceCounts(s.id, w.cohort.id)).find((c) => c.subject_id === w.subject.id)).toMatchObject({ total: 10, wrong: 6 })
  expect(await practiceSet((await student(w)).id, w.cohort.id, { wrong: false })).toEqual([])
  // الشامل: مستخبي لحد ما كل الطلبة يخلصوا، حتى لو ليه محاولة واحدة
  await sql`UPDATE exams SET kind = 'full', max_attempts = 1, lesson_id = NULL, subject_id = NULL, chapter_id = NULL, opens_at = now() - interval '2 hours', closes_at = now() - interval '1 second' WHERE id = ${e}`
  expect(await all()).toEqual([])
  await sql`UPDATE exams SET closes_at = now() - duration_seconds * interval '1 second' - interval '1 second' WHERE id = ${e}`
  expect((await all()).length).toBe(10)
})

test('8: full mock: distribution, and no question repeats in another mock or in practice', async () => {
  for (const x of FULL_SECTIONS) {
    const other = await world({ easy: 0, hard: 0, section: x.section })
    await questions(other.lessons[0].id, 'hard', x.count, 'full_exam')
  }
  const plan = (h: number) => scheduleExam({ cohort_id: w.cohort.id, kind: 'full', subject_id: null, title: 'Full mock', opens_at: new Date(Date.now() - h * 60000), closes_at: new Date(Date.now() + 3600000) }, w.staff.id)
  const e1 = await plan(1)
  await expect(A.startAttempt(s.id, e1)).rejects.toMatchObject({ code: 'not_found' })
  await expect(publishFull(e1, w.staff.id)).rejects.toThrow()
  expect(await generateFull(e1, w.staff.id)).toEqual([])
  await publishFull(e1, w.staff.id)
  const run = await A.attemptForRunner(s.id, await A.startAttempt(s.id, e1))
  expect(run!.items.length).toBe(60)
  expect(run!.items.map((i) => i.section)).toEqual(FULL_SECTIONS.flatMap((x) => Array(x.count).fill(x.section)))
  const shortage = await generateFull(await plan(2), w.staff.id)
  expect(shortage.length).toBe(5)
  // المحاولة واحدة، والإجابات مش بتظهر قبل ما الامتحان يقفل للكل
  await A.submitAttempt(s.id, run!.id)
  const r = await A.attemptResult(s.id, run!.id)
  expect([r!.canRetry, r!.reveal]).toEqual([false, false])
  await expect(A.startAttempt(s.id, e1)).rejects.toMatchObject({ code: 'locked' })
})

test('9: scores', async () => {
  await taught(w)
  const e = await examId(w, 'simple')
  expect((await solve(s.id, e, 10)).score_tenths).toBe(150)
  expect((await solve((await student(w)).id, e, 0, 10)).score_tenths).toBe(-40)
  expect((await solve((await student(w)).id, e, 0)).score_tenths).toBe(0)
  expect((await solve((await student(w)).id, e, 7, 2)).score_tenths).toBe(97)
})

test('10: no answer, explanation or source is sent while solving', async () => {
  await taught(w)
  const run = JSON.stringify(await A.attemptForRunner(s.id, await A.startAttempt(s.id, await examId(w, 'simple'))))
  expect(run).not.toMatch(/SECRET|correct|explanation|source/)
})

test('the lesson journey in order, with each step locked before the previous one', async () => {
  await taught(w, 0)
  await taught(w, 1)
  const l = w.lessons[1].id
  const hard = await examId(w, 'hard', 1)
  const cum = await examId(w, 'cumulative', 1)
  await expect(A.startAttempt(s.id, hard)).rejects.toMatchObject({ code: 'locked' })
  await expect(A.markStudied(s.id, l)).rejects.toThrow()
  await solve(s.id, await examId(w, 'simple', 1), 0)
  await study(s, l)
  await expect(A.startAttempt(s.id, cum)).rejects.toMatchObject({ code: 'locked' })
  await solve(s.id, hard, 5, 5)
  const c = await A.startAttempt(s.id, cum)
  const by = await sql`SELECT q.lesson_id, count(*)::int AS n FROM attempt_items i JOIN questions q ON q.id = i.question_id WHERE attempt_id = ${c} GROUP BY 1`
  expect(Object.fromEntries(by.map((r) => [r.lesson_id, r.n]))).toEqual({ [w.lessons[0].id]: 10, [l]: 10 })
  // أول درس مالوش تراكمي
  await expect(A.startAttempt(s.id, await examId(w, 'cumulative', 0))).rejects.toMatchObject({ code: 'locked' })
})

test('the chapter exam opens after the last lesson only, and the review after the first quick quiz', async () => {
  await ensureDailyReview()
  await ensureDailyReview()
  await taught(w, 0)
  await taught(w, 1)
  expect((await sql`SELECT 1 FROM exams WHERE cohort_id = ${w.cohort.id} AND kind = 'chapter'`).length).toBe(0)
  await taught(w, 2)
  const c = await A.startAttempt(s.id, await examId(w, 'chapter'))
  expect((await sql`SELECT 1 FROM attempt_items WHERE attempt_id = ${c}`).length).toBe(40)
  const daily = await examId(w, 'daily_review')
  await expect(A.startAttempt(s.id, daily)).rejects.toMatchObject({ code: 'locked' })
  await solve(s.id, await examId(w, 'simple'), 4)
  expect((await sql`SELECT 1 FROM attempt_items WHERE attempt_id = ${await A.startAttempt(s.id, daily)}`).length).toBe(10)
})

test('manual extension reopens a finished attempt, and fixing the key regrades', async () => {
  await taught(w)
  const e = await examId(w, 'simple')
  const a = await solve(s.id, e, 10)
  const [{ question_id }] = await sql`SELECT question_id FROM attempt_items WHERE attempt_id = ${a.id} LIMIT 1`
  await A.fixAnswerKey(question_id, 2, w.staff.id)
  expect((await attempt(a.id)).score_tenths).toBe(9 * 15 - 4)
  await A.extendAttempt(a.id, 10, 'lost connection', w.staff.id)
  expect(await attempt(a.id)).toMatchObject({ status: 'in_progress', score_tenths: null })
  await A.submitAttempt(s.id, a.id)
  expect((await attempt(a.id)).score_tenths).toBe(131)
})

test('a student cannot see another student’s attempt, and a suspended one cannot start but can finish', async () => {
  await taught(w)
  const e = await examId(w, 'simple')
  const a = await A.startAttempt(s.id, e)
  const other = await student(w)
  await expect(A.attemptForRunner(other.id, a)).rejects.toMatchObject({ code: 'not_found' })
  await expect(A.submitAttempt(other.id, a)).rejects.toMatchObject({ code: 'not_found' })
  await sql`UPDATE enrollments SET manual_block_at = now() WHERE student_id IN (${s.id}, ${other.id})`
  await expect(A.startAttempt(other.id, e)).rejects.toMatchObject({ code: 'access_closed' })
  expect(await A.attemptForRunner(s.id, a)).not.toBeNull()
  await A.submitAttempt(s.id, a)
})
