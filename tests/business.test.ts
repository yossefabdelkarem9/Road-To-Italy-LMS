import { beforeEach, expect, test } from 'vitest'
import { zipSync } from 'fflate'
import { sql } from '@/lib/db'
import { renderText } from '@/lib/math'
import { youtubeId } from '@/lib/video'
import * as Auth from '@/modules/auth'
import * as Bank from '@/modules/bank'
import * as E from '@/modules/enrollment'
import * as QA from '@/modules/qa'
import * as R from '@/modules/reports'
import * as S from '@/modules/sessions'
import { examId, solve, student, taught, world, type World } from './factory'

let w: World
beforeEach(async () => { w = await world() })
const access = async (id: number) => (await E.studentEnrollment(id)).access
const today = async (plus = 0) => (await sql`SELECT ((now() AT TIME ZONE 'Africa/Cairo')::date + ${plus}::int) AS d`)[0].d as string
const PAY = { method: 'instapay' as const, reference: null }
let k = 0
const newPhone = () => '0111' + String(Date.now() % 100000).padStart(5, '0') + String(k++ % 100).padStart(2, '0')

async function registered() {
  const phone = newPhone()
  await E.register({ full_name: 'Sara Ahmed', phone, email: null, password: 'password1', parent_name: 'Ahmed', parent_phone: '01099999999', teachers: new Map([[w.subject.id, w.t1.id]]) })
  const [u] = await sql`SELECT u.id, e.id AS enrollment FROM users u JOIN enrollments e ON e.student_id = u.id WHERE phone = ${'+2' + phone}`
  return { id: u.id as number, enrollment: u.enrollment as number, phone }
}

test('sign up, activate, pause after 3 grace days, and reopen immediately on payment', async () => {
  const s = await registered()
  expect(await access(s.id)).toBe('pending')
  const act = { ...PAY, total_piastres: 1_000_001, paid_at: new Date(), second_due_on: await today() }
  await expect(E.activate(s.enrollment, w.staff.id, { ...act, paid_piastres: 100 })).rejects.toThrow()
  await E.activate(s.enrollment, w.staff.id, { ...act, paid_piastres: 500_001 })
  expect(await access(s.id)).toBe('open')
  const [i2] = await sql`SELECT * FROM installments WHERE enrollment_id = ${s.enrollment} AND number = 2`
  expect(i2.amount_piastres).toBe(500_000)
  await E.setDueDate(i2.id, await today(-3), w.staff.id)
  expect(await access(s.id)).toBe('open')
  await E.setDueDate(i2.id, await today(-4), w.staff.id)
  expect(await access(s.id)).toBe('overdue')
  await expect(E.recordPayment(i2.id, w.staff.id, { ...PAY, amount: 500_001, paid_at: new Date() })).rejects.toThrow()
  await E.recordPayment(i2.id, w.staff.id, { ...PAY, amount: 200_000, paid_at: new Date() })
  expect(await access(s.id)).toBe('overdue')
  await E.recordPayment(i2.id, w.staff.id, { ...PAY, amount: 300_000, paid_at: new Date() })
  expect(await access(s.id)).toBe('open')
  const [p] = await sql`SELECT id FROM payments WHERE amount_piastres = 300000 ORDER BY id DESC LIMIT 1`
  await E.reversePayment(p.id, w.staff.id)
  expect(await access(s.id)).toBe('overdue')
  await expect(E.reversePayment(p.id, w.staff.id)).rejects.toThrow()
})

test('payment reminder one week before, sent once', async () => {
  const s = await registered()
  await E.activate(s.enrollment, w.staff.id, { ...PAY, total_piastres: 1000, paid_piastres: 500, paid_at: new Date(), second_due_on: await today(8) })
  const count = async () => (await sql`SELECT 1 FROM notifications WHERE user_id = ${s.id} AND kind = 'payment_reminder'`).length
  await E.paymentReminders()
  expect(await count()).toBe(0)
  await sql`UPDATE installments SET due_on = ${await today(7)} WHERE enrollment_id = ${s.enrollment} AND number = 2`
  await E.paymentReminders()
  await E.paymentReminders()
  expect(await count()).toBe(1)
})

test('two devices per student, removing one ends its session, and guessing stops after 5', async () => {
  const s = await registered()
  const login = (deviceToken?: string, password = 'password1') => Auth.login({ login: s.phone, password, deviceToken, deviceLabel: 'x' })
  const a = await login()
  await login()
  expect((await login(a.deviceToken)).deviceToken).toBeUndefined()
  await expect(login()).rejects.toMatchObject({ code: 'device_limit_reached' })
  const [d] = await Auth.listDevices(s.id)
  await Auth.revokeDevice(d.id, w.staff.id)
  expect(await Auth.userBySession(a.session)).toBeNull()
  await login()
  for (let i = 0; i < 5; i++) await expect(login(undefined, 'nope')).rejects.toMatchObject({ code: 'invalid' })
  await expect(login()).rejects.toMatchObject({ code: 'rate_limited' })
})

test('password link works once', async () => {
  const path = await E.createMember({ role: 'teacher', full_name: 'x', phone: newPhone(), email: null }, w.staff.id)
  const token = path.split('/').pop()!
  await Auth.setPassword(token, 'password2')
  await expect(Auth.setPassword(token, 'password3')).rejects.toThrow()
})

test('switching teacher once, in the first week only', async () => {
  const s = await student(w)
  const me = { id: s.id, role: 'student' }
  await expect(E.changeTeacher(s.enrollment, w.subject.id, w.t2.id, me)).rejects.toThrow('has ended')
  await sql`UPDATE cohorts SET starts_on = (now() AT TIME ZONE 'Africa/Cairo')::date - 6 WHERE id = ${w.cohort.id}`
  await E.changeTeacher(s.enrollment, w.subject.id, w.t2.id, me)
  await expect(E.changeTeacher(s.enrollment, w.subject.id, w.t1.id, me)).rejects.toThrow('only do it once')
  await expect(R.assertTeacherOf(w.t1.id, s.id, w.cohort.id)).rejects.toMatchObject({ code: 'not_found' })
  await R.assertTeacherOf(w.t2.id, s.id, w.cohort.id)
  await E.changeTeacher(s.enrollment, w.subject.id, w.t1.id, { id: w.staff.id, role: 'staff' })
})

test('a question goes to the main teacher even on another teacher’s class, and a team reply does not stop the clock', async () => {
  const s = await student(w, w.t2)
  const session = await taught(w, 0, w.t1)
  await QA.ask(session, s, 'Why?', null)
  const [q] = await QA.teacherQuestions(w.t2.id, true)
  expect(q.body).toBe('Why?')
  await expect(QA.reply(q.id, w.t1, 'x', null)).rejects.toMatchObject({ code: 'not_found' })
  await QA.reply(q.id, w.staff, 'Team reply', null)
  expect((await QA.teacherQuestions(w.t2.id, true)).length).toBe(1)
  await QA.reply(q.id, w.t2, 'Teacher reply', null)
  expect((await QA.teacherQuestions(w.t2.id, true)).length).toBe(0)
  const other = await student(w)
  const [seen] = await QA.sessionQuestions(session, other)
  expect([seen.student, seen.student_id, seen.replies.length]).toEqual(['A student', 0, 2])
})

test('class cycle: no start without a link, and ending it opens the quiz and notifies once', async () => {
  const s = await student(w)
  const start = new Date(), end = new Date(Date.now() + 7200000)
  const base = { cohort_id: w.cohort.id, lesson_id: w.lessons[0].id, start, end }
  const a = await S.saveSession({ ...base, teacher_id: w.t1.id, youtube: null }, w.staff.id)
  await expect(S.startSession(a, w.staff.id)).rejects.toThrow('YouTube')
  await S.saveSession({ ...base, id: a, teacher_id: w.t1.id, youtube: 'https://youtu.be/dQw4w9WgXcQ' }, w.staff.id)
  await S.startSession(a, w.staff.id)
  await S.sessionHeartbeat(a, s)
  await sql`UPDATE attendance SET last_seen_at = now() - interval '10 minutes'`
  await S.sessionHeartbeat(a, s)
  expect((await sql`SELECT present_seconds AS n FROM attendance WHERE session_id = ${a}`)[0].n).toBe(45)
  await S.endSession(a, w.staff.id)
  const b = await S.saveSession({ ...base, teacher_id: w.t2.id, youtube: 'dQw4w9WgXcQ' }, w.staff.id)
  await S.startSession(b, w.staff.id)
  await sql`UPDATE class_sessions SET scheduled_end = now() - interval '61 minutes', scheduled_start = now() - interval '3 hours', started_at = now() - interval '3 hours' WHERE id = ${b}`
  await S.closeForgotten()
  expect((await S.getSession(b))!.status).toBe('ended')
  expect((await sql`SELECT 1 FROM notifications WHERE user_id = ${s.id} AND kind = 'exam_open'`).length).toBe(1)
  await S.setRecording(a, 'abcd1234', w.staff.id)
  expect(await S.startPlayback(a, s)).toMatchObject({ provider: 'demo' })
  await sql`UPDATE enrollments SET manual_block_at = now() WHERE id = ${s.enrollment}`
  await expect(S.startPlayback(a, s)).rejects.toMatchObject({ code: 'access_closed' })
})

test('student number 31 by payment order, even after a reversal', async () => {
  const list: number[] = []
  for (let i = 0; i < 33; i++) {
    const s = await student(w)
    const [inst] = await sql`INSERT INTO installments (enrollment_id, number, amount_piastres, due_on) VALUES (${s.enrollment}, 1, 1000, ${await today()}) RETURNING id`
    await E.recordPayment(inst.id, w.staff.id, { ...PAY, amount: 1000, paid_at: new Date(Date.now() - (100 - i) * 1000) })
    list.push(inst.id)
  }
  const rows = () => R.statementRows(w.cohort.id, w.t1.id, '2000-01-01', '2100-01-01')
  expect((await rows()).filter((r) => r.counts).map((r) => r.rank)).toEqual([31, 32, 33])
  const [p] = await sql`SELECT id FROM payments WHERE installment_id = ${list[0]}`
  await E.reversePayment(p.id, w.staff.id)
  expect((await rows()).filter((r) => r.counts).map((r) => r.rank)).toEqual([31, 32])
  await R.issueStatement(w.cohort.id, w.t1.id, '2027-01-01', '2100-01-01', w.staff.id)
  await expect(R.issueStatement(w.cohort.id, w.t1.id, '2027-01-01', '2100-01-01', w.staff.id)).rejects.toThrow()
})

test('admin, teacher and parent reports', async () => {
  await taught(w, 0, w.t1, 50)
  await taught(w, 1)
  await taught(w, 2)
  const students = await Promise.all(Array.from({ length: 5 }, () => student(w)))
  const e = await examId(w, 'simple')
  const ch = await examId(w, 'chapter')
  await solve(students[0].id, ch, 30, 10) // 68%
  await solve(students[1].id, ch, 31, 9) // 72%
  expect((await R.belowPass(w.cohort.id)).map((r) => [r.student_id, r.pct])).toEqual([[students[0].id, 68]])
  for (const s of students) await solve(s.id, e, 0, 10)
  const late = await R.lateStudents(w.cohort.id)
  expect(late.length).toBe(5)
  expect(late[0].missing).toBe('Hard quiz')
  expect((await R.hardQuestions(w.t1.id, w.cohort.id)).length).toBeGreaterThan(0)
  expect(await R.hardQuestions(w.t2.id, w.cohort.id)).toEqual([])
  expect((await R.teacherStudents(w.t1.id, w.cohort.id)).length).toBe(5)
  expect((await R.attendanceReport(w.cohort.id))[0]).toMatchObject({ attended: 0, total: 3 })
  expect((await R.weakTopics(students[0].id, w.cohort.id)).length).toBeGreaterThan(0)
  expect(await R.prepareParentReports(w.cohort)).toBe(5)
  expect(await R.prepareParentReports(w.cohort)).toBe(0)
  expect((await R.parentReports(w.cohort.id))[0].body).toContain('الحضور: 0 من 3')
})

const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 0, 0, 0, 0, 0])
test('Excel: every error by row, then upload once fixed, and re-uploading does not duplicate', async () => {
  const [subject, , ] = w.lessons[0].code.split('-')
  const chapter = subject + '-01'
  const row = (code: string, o: Record<string, string> = {}) => {
    const base: Record<string, string> = { code, subject, chapter, lesson: w.lessons[0].code, topic: 'topic', level: 'easy', pool: '', source: 'x', stem: 'What is $x^2$?', option_1: 'a', option_2: 'b', option_3: 'c', option_4: 'd', option_5: 'e', answer: '2', explanation: '$\\ce{H2O}$', image: '' }
    return Bank.COLUMNS.map((c) => ({ ...base, ...o })[c])
  }
  const c = 'IMP' + w.cohort.id
  const file = async (rows: string[][]) => ({ name: 'q.xlsx', data: new Uint8Array(await Bank.toExcel([[...Bank.COLUMNS], ...rows])) })
  const bad = await Bank.previewImport(await file([
    row(c + '-1'), row(c + '-1'), row(c + '-3', { answer: '7' }), row(c + '-4', { option_2: 'a' }), row(c + '-5', { stem: 'bad $\\frac{1$' }), row(c + '-6', { image: 'no.png' }),
    row(c + '-7', { lesson: 'ZZ-1' }), row(c + '-8', { level: 'medium' }), row(c + '-9', { topic: '' }), row(c + '-10', { explanation: '' }), row(c + '-11', { chapter: 'X' }),
  ]), null, w.staff.id)
  const errors = (await Bank.getImport(bad)).report.errors
  expect(errors.map((e) => [e.row, e.column])).toEqual([[3, 'code'], [4, 'answer'], [5, 'option_2'], [6, 'stem'], [7, 'image'], [8, 'lesson'], [9, 'level'], [10, 'topic'], [11, 'explanation'], [12, 'chapter']])
  await expect(Bank.commitImport(bad, w.staff.id)).rejects.toThrow()

  const good = await file([row(c + '-1'), row(c + '-2', { image: 'cell.PNG' })])
  const id = await Bank.previewImport(good, zipSync({ 'images/cell.png': PNG, 'x/evil.html': PNG }), w.staff.id)
  expect((await Bank.getImport(id)).report).toMatchObject({ added: 2, errors: [] })
  expect(await Bank.commitImport(id, w.staff.id)).toBe(2)
  await expect(Bank.commitImport(id, w.staff.id)).rejects.toThrow()
  const again = await Bank.previewImport(await file([row(c + '-1')]), null, w.staff.id)
  expect((await Bank.getImport(again)).report).toMatchObject({ added: 0, same: 1, changed: 0 })
  const [q] = await Bank.searchQuestions({ q: c + '-1' })
  await Bank.reviseQuestion(q.id, { stem: 'new', options: ['1', '2', '3', '4', '5'], explanation: 'e', topic: 'topic', level: 'easy' }, w.staff.id)
  expect((await sql`SELECT version, retired_at IS NULL AS live FROM questions WHERE code = ${c + '-1'} ORDER BY version`).map((r) => [r.version, r.live])).toEqual([[1, false], [2, true]])
})

test('text is safe and formulas render', () => {
  expect(renderText('<img onerror=x> $x<1$ \\$5')).toMatch(/&lt;img onerror=x&gt;.*katex.* \$5/)
  expect(renderText('$\\href{javascript:alert(1)}{x}$')).not.toContain('href="javascript')
  expect(() => renderText('a $b', { strict: true })).toThrow()
  expect(youtubeId('https://www.youtube.com/live/dQw4w9WgXcQ?si=1')).toBe('dQw4w9WgXcQ')
  expect(youtubeId('https://evil.com/x')).toBeNull()
  expect(Auth.normalizePhone('٠١٠ ١٢٣٤ ٥٦٧٨')).toBe('+201012345678')
})
