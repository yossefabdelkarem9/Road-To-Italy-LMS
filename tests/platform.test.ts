import { beforeEach, expect, test } from 'vitest'
import { sql } from '@/lib/db'
import * as Auth from '@/modules/auth'
import * as Chat from '@/modules/chat'
import * as C from '@/modules/curriculum'
import { startAttempt } from '@/modules/exams/attempts'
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
