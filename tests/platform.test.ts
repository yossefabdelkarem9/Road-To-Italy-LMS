import { beforeEach, expect, test } from 'vitest'
import { sql } from '@/lib/db'
import * as Auth from '@/modules/auth'
import * as Chat from '@/modules/chat'
import * as C from '@/modules/curriculum'
import { studyStats } from '@/modules/activity'
import * as Ann from '@/modules/announcements'
import { events, ics } from '@/modules/calendar'
import * as Cert from '@/modules/certificates'
import { markFileOpened, markStudied, startAttempt, submitAttempt } from '@/modules/exams/attempts'
import { practiceSet, savedCount } from '@/modules/exams/practice'
import * as Rev from '@/modules/reviews'
import { setSaved } from '@/modules/saved'
import { search } from '@/modules/search'
import * as N from '@/modules/notes'
import { questions, student, taught, world, type World } from './factory'

let w: World
let s: Awaited<ReturnType<typeof student>>
beforeEach(async () => { w = await world(); s = await student(w) })
const liveSession = async () => {
  const id = await taught(w)
  await sql`UPDATE class_sessions SET status = 'live', ended_at = NULL WHERE id = ${id}`
  return id
}

test('login works with the email or the mobile number, and both count as the same account', async () => {
  const hash = await Auth.hashPassword('password1')
  await sql`UPDATE users SET email = ${`t${s.id}@example.test`}, password_hash = ${hash} WHERE id = ${s.id}`
  const go = (login: string, password = 'password1') => Auth.login({ login, password, deviceLabel: 'x' })
  expect((await go(`T${s.id}@Example.test`)).role).toBe('student')
  for (let i = 0; i < 3; i++) await expect(go(`t${s.id}@example.test`, 'nope')).rejects.toMatchObject({ code: 'invalid' })
  for (let i = 0; i < 2; i++) await expect(go(s.phone, 'nope')).rejects.toMatchObject({ code: 'invalid' })
  await expect(go(`t${s.id}@example.test`)).rejects.toMatchObject({ code: 'rate_limited' })
  await expect(go('nobody@example.test')).rejects.toMatchObject({ code: 'invalid' })
})

test('the cumulative exam opens after all chapters up to its mark are taught, and covers only them', async () => {
  const [c2] = await sql`INSERT INTO chapters (subject_id, code, title, sort) VALUES (${w.subject.id}, ${w.subject.code + '-02'}, 'two', 2) RETURNING *`
  const [l4] = await sql<{ id: number; code: string }[]>`INSERT INTO lessons (chapter_id, code, title, sort) VALUES (${c2.id}, ${w.subject.code + '-02-01'}, 'four', 1) RETURNING *`
  await questions(l4.id, 'hard', 20)
  w.lessons.push(l4)
  await C.setCheckpoint(c2.id, true, w.cohort.id, w.staff.id)
  const exam = async () => (await sql`SELECT id, question_count AS n FROM exams WHERE cohort_id = ${w.cohort.id} AND kind = 'checkpoint'`)[0]
  for (const i of [0, 1, 3]) await taught(w, i)
  expect(await exam()).toBeUndefined()
  await taught(w, 2)
  const e = await exam()
  expect(e.n).toBe(50)
  const a = await startAttempt(s.id, e.id)
  const from = await sql`SELECT DISTINCT q.lesson_id AS l FROM attempt_items i JOIN questions q ON q.id = i.question_id WHERE i.attempt_id = ${a}`
  expect(from.map((x) => x.l).sort()).toEqual(w.lessons.map((l) => l.id).sort())
  // حد دخله: شيل العلامة مابيمسحوش
  await C.setCheckpoint(c2.id, false, w.cohort.id, w.staff.id)
  expect(await exam()).toBeDefined()
  // علامة على شابتر اتشرح خلاص: الامتحان بيتعمل فورًا، ويتشال لو محدش دخله
  const count = async () => (await sql`SELECT count(*)::int AS n FROM exams WHERE cohort_id = ${w.cohort.id} AND kind = 'checkpoint' AND chapter_id = ${w.chapter.id}`)[0].n
  await C.setCheckpoint(w.chapter.id, true, w.cohort.id, w.staff.id)
  expect(await count()).toBe(1)
  await C.setCheckpoint(w.chapter.id, false, w.cohort.id, w.staff.id)
  expect(await count()).toBe(0)
})

test('chat: names are short for students, updates arrive by rev, and only the class teacher moderates', async () => {
  const id = await liveSession()
  const other = await student(w)
  await sql`UPDATE users SET full_name = 'Laila Hassan Omar' WHERE id = ${s.id}`
  const m = await Chat.send(id, s, 'Hello', null)
  const seen = await Chat.feed(id, other, 0)
  expect(seen.messages.map((x) => [x.name, x.user_id, x.mine])).toEqual([['Laila H.', 0, false]])
  expect((await Chat.feed(id, w.t1, 0)).messages[0].name).toBe('Laila Hassan Omar')
  expect((await Chat.feed(id, other, seen.last)).messages).toEqual([])
  await Chat.act(id, m.id, other, 'like')
  const liked = await Chat.feed(id, s, seen.last)
  expect(liked.messages.map((x) => [x.id, x.likes, x.liked])).toEqual([[m.id, 1, false]])
  await expect(Chat.act(id, m.id, other, 'remove')).rejects.toMatchObject({ code: 'not_found' })
  await expect(Chat.act(id, m.id, w.t2, 'pin')).rejects.toMatchObject({ code: 'not_found' })
  await Chat.act(id, m.id, w.t1, 'pin')
  await Chat.act(id, m.id, w.t1, 'remove')
  const gone = await Chat.feed(id, other, liked.last)
  expect(gone.messages.map((x) => [x.removed, x.body, x.pinned])).toEqual([[true, '', false]])
  expect((await Chat.feed(id, other, 0)).messages).toEqual([])
})

test('chat: spam, muting, pausing and the end of the class all stop writing', async () => {
  const id = await liveSession()
  const m = await Chat.send(id, s, 'one', null)
  await expect(Chat.send(id, s, 'one', null)).rejects.toMatchObject({ code: 'invalid' })
  await Chat.send(id, s, 'two', m.id); await Chat.send(id, s, 'three', null)
  await expect(Chat.send(id, s, 'four', null)).rejects.toMatchObject({ code: 'rate_limited' })
  await Chat.act(id, m.id, w.t1, 'mute')
  await expect(Chat.send(id, s, 'five', null)).rejects.toMatchObject({ code: 'locked' })
  await Chat.unmute(w.cohort.id, s.id, w.staff.id)
  const other = await student(w)
  await Chat.setChat(id, w.t1, false)
  await expect(Chat.send(id, other, 'hi', null)).rejects.toMatchObject({ code: 'locked' })
  await Chat.send(id, w.t1, 'Listen now', null)
  await Chat.setChat(id, w.t1, true)
  await sql`UPDATE class_sessions SET status = 'ended', ended_at = now() WHERE id = ${id}`
  await expect(Chat.send(id, other, 'hi', null)).rejects.toMatchObject({ code: 'locked' })
  expect((await Chat.feed(id, other, 0)).closed).toMatch(/ended/)
  // طالب من دفعة تانية
  await sql`UPDATE enrollments SET status = 'cancelled' WHERE student_id = ${other.id}`
  await expect(Chat.feed(id, other, 0)).rejects.toBeDefined()
})

test('chat: 60 messages at the same moment all arrive, in order', async () => {
  const id = await liveSession()
  const many = await Promise.all(Array.from({ length: 30 }, () => student(w)))
  let last = 0
  const got = new Set<number>()
  const reader = async () => { for (let i = 0; i < 25; i++) { const f = await Chat.feed(id, s, last); last = f.last; f.messages.forEach((m) => got.add(m.id)); await new Promise((r) => setTimeout(r, 8)) } }
  await Promise.all([reader(), ...many.flatMap((x) => ['a', 'b'].map((t) => Chat.send(id, x, t, null)))])
  ;(await Chat.feed(id, s, last)).messages.forEach((m) => got.add(m.id))
  expect(got.size).toBe(60)
})

test('notes are private and keep their time', async () => {
  const id = await taught(w)
  await N.saveNote(s.id, { id: null, lesson: w.lessons[0].id, session: id, at: N.seconds('1:02:30'), body: 'x' })
  const [n] = await N.notes(s.id, w.lessons[0].id)
  expect(n.at_seconds).toBe(3750)
  expect(() => N.seconds('abc')).toThrow('12:30')
  const other = await student(w)
  expect(await N.notes(other.id)).toEqual([])
  await expect(N.saveNote(other.id, { id: n.id, lesson: n.lesson_id, session: null, at: null, body: 'y' })).rejects.toMatchObject({ code: 'not_found' })
  await N.deleteNote(other.id, n.id)
  expect((await N.notes(s.id)).length).toBe(1)
})

const solve = async (id: number, examKind = 'simple') => {
  const [e] = await sql`SELECT id FROM exams WHERE cohort_id = ${w.cohort.id} AND kind = ${examKind} ORDER BY id LIMIT 1`
  const a = await startAttempt(id, e.id)
  await submitAttempt(id, a)
  return { a, exam: e.id }
}

test('study stats: today does not break a streak, and the week starts on Saturday', () => {
  const days = ['2026-12-20', '2026-12-26', '2026-12-27', '2026-12-28'].map((d) => ({ d, n: 1 }))
  const s = studyStats(days, '2026-12-29', 4)
  expect([s.streak, s.best, s.done]).toEqual([3, 3, 3])
  expect(s.week[0].d).toBe('2026-12-26')
  expect(s.week.filter((d) => d.future).length).toBe(3)
  expect(studyStats(days, '2026-12-30', 4).streak).toBe(0)
  expect(studyStats([], '2026-12-30', 4)).toMatchObject({ streak: 0, best: 0, done: 0 })
})

test('saved questions: only from finished exams, and practised only once answers are out', async () => {
  await taught(w)
  const { a, exam } = await solve(s.id)
  const [q] = await sql`SELECT q.code FROM attempt_items i JOIN questions q ON q.id = i.question_id WHERE i.attempt_id = ${a} LIMIT 1`
  await setSaved(s.id, q.code, true); await setSaved(s.id, q.code, true)
  await expect(setSaved((await student(w)).id, q.code, true)).rejects.toMatchObject({ code: 'not_found' })
  expect(await savedCount(s.id, w.cohort.id)).toBe(0)
  await sql`UPDATE attempts SET declined_retry_at = now() WHERE exam_id = ${exam} AND student_id = ${s.id}`
  expect((await practiceSet(s.id, w.cohort.id, { only: 'saved' })).map((x) => [x.code, x.saved])).toEqual([[q.code, true]])
  await setSaved(s.id, q.code, false)
  expect(await practiceSet(s.id, w.cohort.id, { only: 'saved' })).toEqual([])
})

test('announcements: teachers write to their own courses only, and removing one clears its notification', async () => {
  const post = (by: Auth.User, subject_id: number | null) => Ann.publish({ cohort_id: w.cohort.id, subject_id, title: 'Hi', body: 'x', pinned: false }, by)
  await expect(post(w.t1, null)).rejects.toMatchObject({ code: 'invalid' })
  const [other] = await sql`SELECT id FROM subjects WHERE id <> ${w.subject.id} LIMIT 1`
  if (other) await expect(post(w.t1, other.id)).rejects.toMatchObject({ code: 'invalid' })
  const id = await post(w.t1, w.subject.id)
  const got = async () => (await sql`SELECT user_id FROM notifications WHERE dedupe_key = ${`announcement:${id}`}`).map((r) => r.user_id)
  expect(await got()).toContain(s.id); expect(await got()).not.toContain(w.t1.id)
  await expect(Ann.remove(id, w.t2)).rejects.toMatchObject({ code: 'not_found' })
  await Ann.remove(id, w.staff)
  expect(await got()).toEqual([]); expect(await Ann.announcements(w.cohort.id)).toEqual([])
})

test('reviews need an exam first, use a short name, and hidden ones do not count', async () => {
  await taught(w)
  await expect(Rev.saveReview(s.id, w.subject.id, 5, 'x')).rejects.toMatchObject({ code: 'invalid' })
  await solve(s.id)
  await Rev.saveReview(s.id, w.subject.id, 2, 'x'); await Rev.saveReview(s.id, w.subject.id, 4, 'Good')
  await sql`UPDATE users SET full_name = 'Laila Hassan' WHERE id = ${s.id}`
  const [r] = await Rev.courseReviews(w.subject.id)
  expect([r.name, r.stars, r.body]).toEqual(['Laila H.', 4, 'Good'])
  expect((await Rev.ratings()).get(w.subject.id)).toMatchObject({ stars: 4, n: 1 })
  await Rev.setHidden(r.id, true, w.staff.id)
  await Rev.saveReview(s.id, w.subject.id, 5, 'Again')
  expect(await Rev.courseReviews(w.subject.id)).toEqual([]); expect((await Rev.ratings()).has(w.subject.id)).toBe(false)
})

test('a certificate needs the whole course, and is issued once', async () => {
  await taught(w)
  await expect(Cert.issueCertificate(s.id, w.cohort.id, w.subject.id)).rejects.toMatchObject({ code: 'invalid' })
  // كورس تاني فيه درس واحد، بيخلص كله
  const [sub] = await sql`INSERT INTO subjects (code, name, sort) VALUES (${w.subject.code + 'X'}, 'One lesson', 9) RETURNING *`
  const [c] = await sql`INSERT INTO chapters (subject_id, code, title, sort) VALUES (${sub.id}, ${sub.code + '-01'}, 'c', 1) RETURNING *`
  await sql`UPDATE lessons SET chapter_id = ${c.id} WHERE id = ${w.lessons[0].id}`
  await solve(s.id)
  const [e] = await sql`SELECT id FROM enrollments WHERE student_id = ${s.id}`
  await sql`INSERT INTO study_files (cohort_id, lesson_id, title, storage_key, uploaded_by) VALUES (${w.cohort.id}, ${w.lessons[0].id}, 'f', ${'k' + s.id}, ${w.staff.id})`
  await markFileOpened(e.id, w.lessons[0].id); await markStudied(s.id, w.lessons[0].id)
  await expect(Cert.issueCertificate(s.id, w.cohort.id, sub.id)).rejects.toMatchObject({ code: 'invalid' })
  await solve(s.id, 'hard')
  const code = await Cert.issueCertificate(s.id, w.cohort.id, sub.id)
  expect(code).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/)
  expect(await Cert.issueCertificate(s.id, w.cohort.id, sub.id)).toBe(code)
  expect(await Cert.certificate(code.toLowerCase())).toMatchObject({ course: 'One lesson', lessons: 1 })
  expect(await Cert.certificate('NOPE')).toBeUndefined()
})

test('reset by email: quiet for unknown emails, one link every few minutes, and the link works once', async () => {
  const mail = `r${s.id}@example.test`
  await sql`UPDATE users SET email = ${mail}, password_hash = ${await Auth.hashPassword('password1')} WHERE id = ${s.id}`
  expect(await Auth.requestReset('nobody@example.test')).toBeNull()
  const path = (await Auth.requestReset(mail.toUpperCase()))!
  expect(await Auth.requestReset(mail)).toBeNull()
  await Auth.setPassword(path.split('/').pop()!, 'password2')
  await expect(Auth.setPassword(path.split('/').pop()!, 'password3')).rejects.toMatchObject({ code: 'invalid' })
  expect((await Auth.login({ login: mail, password: 'password2', deviceLabel: 'x' })).role).toBe('student')
})

test('changing the password or email needs the current password, and logs out other devices', async () => {
  const mail = `c${s.id}@example.test`
  await sql`UPDATE users SET email = ${mail}, password_hash = ${await Auth.hashPassword('password1')} WHERE id = ${s.id}`
  await sql`UPDATE devices SET revoked_at = now(), revoked_by = ${w.staff.id} WHERE user_id = ${s.id}`
  const a = await Auth.login({ login: mail, password: 'password1', deviceLabel: 'a' }), b = await Auth.login({ login: mail, password: 'password1', deviceLabel: 'b' })
  const me = (await Auth.userBySession(a.session))!
  await expect(Auth.changePassword(me, 'wrong', 'password2')).rejects.toMatchObject({ code: 'invalid' })
  await Auth.changePassword(me, 'password1', 'password2')
  expect(await Auth.userBySession(b.session)).toBeNull(); expect(await Auth.userBySession(a.session)).not.toBeNull()
  const other = await student(w)
  await sql`UPDATE users SET email = 'taken@example.test' WHERE id = ${other.id}`
  await expect(Auth.changeEmail(s.id, 'Taken@example.test', 'password2')).rejects.toMatchObject({ code: 'invalid' })
  await Auth.changeEmail(s.id, `new${mail}`, 'password2')
  for (let i = 0; i < 4; i++) await expect(Auth.changeEmail(s.id, 'x@example.test', 'nope')).rejects.toMatchObject({ code: 'invalid' })
  await expect(Auth.changeEmail(s.id, 'x@example.test', 'password2')).rejects.toMatchObject({ code: 'rate_limited' })
})

test('search stays inside what each role can open', async () => {
  const [me] = await sql<Auth.User[]>`UPDATE users SET full_name = 'Zeyad Unique' WHERE id = ${s.id} RETURNING *`
  const names = async (u: Auth.User, q: string) => (await search(u, q)).flatMap((g) => g.items.map((i) => i.title))
  expect(await names(w.staff, 'zeyad uni')).toEqual(['Zeyad Unique'])
  expect(await names(w.t1, 'Zeyad Uni')).toEqual(['Zeyad Unique'])
  expect(await names(w.t2, 'Zeyad Uni')).toEqual([])
  expect(await names({ ...me, device_id: 1 }, 'Zeyad Uni')).toEqual([])
  expect(await names(w.staff, '%%')).toEqual([])
  expect(await names(w.staff, 'z')).toEqual([])
})

test('calendar: roles see their own events, and the file is valid for long and special titles', async () => {
  const id = await taught(w)
  const from = new Date(Date.now() - 40 * 86400_000), to = new Date(Date.now() + 86400_000)
  const [me] = await sql<Auth.User[]>`SELECT * FROM users WHERE id = ${s.id}`
  expect((await events({ ...me, device_id: 1 }, w.cohort.id, from, to)).find((e) => e.kind === 'class')?.href).toBe(`/sessions/${id}`)
  expect(await events(w.t2, w.cohort.id, from, to)).toEqual([])
  const file = ics([{ key: 'k', kind: 'class', title: 'Acids, bases; and “salts” '.repeat(6), sub: 'x', at: new Date('2026-12-29T10:00:00Z'), end: null, href: '/x' }], 'https://x.test')
  expect(file).toContain('DTSTART:20261229T100000Z\r\nDTEND:20261229T103000Z')
  expect(file).toContain('Acids\\, bases\\; and')
  for (const line of file.split('\r\n')) expect(Buffer.byteLength(line)).toBeLessThanOrEqual(75)
})
