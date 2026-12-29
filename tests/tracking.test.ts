import { readdirSync } from 'node:fs'
import { beforeEach, expect, test } from 'vitest'
import { sql } from '@/lib/db'
import { cairoDay } from '@/lib/format'
import { findHelp, forRole, HELP, helpFor } from '@/lib/help'
import { gettingStarted, hideGuide } from '@/modules/onboarding'
import { addTask, bucket, plan, removeTask, setTaskDone } from '@/modules/plan'
import * as H from '@/modules/support'
import { assess, estimate, examResults, imatEstimate, scoreTrend, sortTracked, spread, timeline, tracking, type Raw } from '@/modules/tracking'
import { examId, solve, student, study, taught, world, type World } from './factory'

let w: World
let s: Awaited<ReturnType<typeof student>>
beforeEach(async () => { w = await world(); s = await student(w) })
const NOW = Date.parse('2027-01-15T12:00:00Z')
const raw = (x: Partial<Raw> = {}): Raw => ({ id: 1, full_name: 'A', last_at: new Date(NOW), joined: new Date(NOW), days: 5, attended: 4, classes: 4, watched: 0, quizzes: 8, quizzes_done: 8, late: 0, exams: 6, avg: 80, recent: 80, before: 80, ...x })

test('tracking level: each sign, and when it becomes serious', () => {
  const level = (x: Partial<Raw>) => assess(raw(x), NOW).level
  expect(level({})).toBe('ok')
  expect(level({ last_at: new Date(NOW - 6 * 86400_000) })).toBe('ok')
  expect(level({ last_at: new Date(NOW - 7 * 86400_000) })).toBe('risk')
  expect(level({ late: 1 })).toBe('watch')
  expect(level({ late: 4, quizzes: 20 })).toBe('watch')
  expect(level({ late: 4, quizzes: 8 })).toBe('risk')
  expect(level({ avg: 69 })).toBe('watch')
  expect(level({ avg: 49 })).toBe('risk')
  // امتحان أو اتنين مش كفاية للحكم
  expect(level({ avg: 30, exams: 2 })).toBe('ok')
  expect(level({ attended: 1 })).toBe('watch')
  expect(level({ attended: 1, watched: 3 })).toBe('ok')
  expect(level({ late: 1, avg: 65, recent: 55, before: 75 })).toBe('risk')
  expect(assess(raw({ recent: 55, before: 75 }), NOW)).toMatchObject({ trend: -20, reasons: ['Scores down 20 points in two weeks'] })
  // فترة واحدة بس = مفيش مقارنة
  expect(assess(raw({ before: null }), NOW).trend).toBeNull()
  expect(assess(raw({ last_at: null, joined: new Date(NOW - 9 * 86400_000) }), NOW).reasons).toEqual(['Has not started yet'])
})

test('tracking counts classes, quizzes and scores, and a teacher sees only their own students', async () => {
  const other = await student(w, w.t2)
  const c = await taught(w, 0, w.t1, 60)
  await sql`INSERT INTO attendance (session_id, student_id, first_seen_at, last_seen_at, present_seconds) VALUES (${c}, ${s.id}, now(), now(), 7000)`
  await solve(s.id, await examId(w, 'simple'), 8, 2)
  const all = await tracking(w.cohort.id)
  expect(all.map((r) => r.id).sort()).toEqual([s.id, other.id].sort())
  const me = all.find((r) => r.id === s.id)!
  // الامتحان الصعب اتأخر، والأول اتحل: 8 × 1.5 − 2 × 0.4 من 15
  expect(me).toMatchObject({ classes: 1, attended: 1, quizzes: 2, quizzes_done: 1, late: 1, exams: 1, avg: 75, recent: 75, before: null, trend: null, level: 'watch' })
  expect((await tracking(w.cohort.id, { teacherId: w.t1.id })).map((r) => r.id)).toEqual([s.id])
  expect((await tracking(w.cohort.id, { teacherId: w.t2.id })).map((r) => r.id)).toEqual([other.id])
  expect(await tracking(w.cohort.id, { studentId: s.id })).toHaveLength(1)
  expect(sortTracked([assess(raw({ full_name: 'B' }), NOW), assess(raw({ late: 1, full_name: 'C' }), NOW)], 'level').map((r) => r.full_name)).toEqual(['C', 'B'])
})

test('weekly average uses first attempts, and another teacher’s courses are left out', async () => {
  await taught(w)
  const e = await examId(w, 'simple')
  await solve(s.id, e, 5); await solve(s.id, e, 9)
  expect((await scoreTrend(s.id, w.cohort.id)).map((r) => ({ v: r.value, n: r.exams }))).toEqual([{ v: 50, n: 1 }])
  expect(await scoreTrend(s.id, w.cohort.id, w.t2.id)).toEqual([])
  const [{ sat }] = await sql`SELECT extract(dow FROM ${(await scoreTrend(s.id, w.cohort.id))[0].d}::date)::int AS sat`
  expect(sat).toBe(6)
})

test('IMAT estimate: hidden until each section has 20 answers, and full marks give 90', async () => {
  const full = ['reading', 'logic', 'biology', 'chemistry', 'physics_math'].map((section) => ({ section, correct: 20, wrong: 0, total: 20 }))
  expect(estimate(full).total).toBe(90)
  expect(estimate(full.map((x) => ({ ...x, correct: 0, wrong: 20 }))).total).toBe(-24)
  const part = estimate(full.slice(1))
  expect(part.total).toBeNull()
  expect(part.parts[0]).toMatchObject({ ready: false, points: null, answers: 0 })
  await taught(w)
  await solve(s.id, await examId(w, 'simple'), 10)
  expect((await imatEstimate(s.id, w.cohort.id)).parts.find((p) => p.answers)).toMatchObject({ answers: 10, ready: false })
})

test('timeline: newest first, and a teacher does not see another course', async () => {
  const c = await taught(w)
  await solve(s.id, await examId(w, 'simple'), 10)
  await study(s, w.lessons[0].id)
  await sql`INSERT INTO qa_questions (student_id, session_id, assigned_teacher_id, body, due_at) VALUES (${s.id}, ${c}, ${w.t1.id}, 'why', now())`
  const all = await timeline(s.id, w.cohort.id)
  expect(new Set(all.map((m) => m.kind))).toEqual(new Set(['exam', 'file', 'question']))
  expect(all.map((m) => m.at.getTime())).toEqual(all.map((m) => m.at.getTime()).toSorted((a, b) => b - a))
  expect(await timeline(s.id, w.cohort.id, { teacherId: w.t2.id })).toEqual([])
})

test('exam results: who has not taken it, the average, and the spread', async () => {
  await taught(w)
  const e = await examId(w, 'simple'), other = await student(w)
  await solve(s.id, e, 10)
  const r = await examResults(e, w.cohort.id)
  expect(r).toMatchObject({ average: 100, passed: 1, first: [100] })
  expect(r.missing.map((m) => m.id)).toEqual([other.id])
  const b = spread([0, 9, 10, 100])
  expect(b).toHaveLength(10)
  expect([b[0].n, b[1].n, b[9].n]).toEqual([2, 1, 1])
})

test('study plan: buckets, own tasks, and nobody touches another student’s task', async () => {
  expect([bucket('2027-01-14', '2027-01-15'), bucket('2027-01-15', '2027-01-15'), bucket('2027-01-22', '2027-01-15'), bucket('2027-01-23', '2027-01-15')]).toEqual(['Overdue', 'Today', 'Next 7 days', 'Later'])
  await taught(w, 0, w.t1, 72)
  await addTask(s.id, 'Revise', cairoDay())
  await expect(addTask(s.id, 'Old', '2020-01-01')).rejects.toMatchObject({ code: 'invalid' })
  const p = await plan(s.id, s.enrollment, w.cohort.id)
  expect(p.items[0]).toMatchObject({ kind: 'lesson', href: `/lessons/${w.lessons[0].id}` })
  expect(bucket(p.items[0].day, p.today)).toBe('Overdue')
  const task = p.items.find((i) => i.kind === 'own')!.task!
  const other = await student(w)
  await expect(setTaskDone(other.id, task, true)).rejects.toMatchObject({ code: 'not_found' })
  await expect(removeTask(other.id, task)).rejects.toMatchObject({ code: 'not_found' })
  await setTaskDone(s.id, task, true)
  expect((await plan(s.id, s.enrollment, w.cohort.id)).done.map((t) => t.id)).toEqual([task])
  await removeTask(s.id, task)
})

test('support: status follows who wrote last, private to its owner, and the other side is notified', async () => {
  const other = await student(w)
  const id = await H.openTicket(s, { category: 'exam', subject: 'Help', body: 'x', image: null })
  const status = async () => (await H.getTicket(id, w.staff)).status
  expect(await status()).toBe('open')
  await expect(H.getTicket(id, other)).rejects.toMatchObject({ code: 'not_found' })
  await expect(H.getTicket(id, w.t1)).rejects.toMatchObject({ code: 'not_found' })
  await expect(H.replyTicket(id, other, 'mine now', null)).rejects.toMatchObject({ code: 'not_found' })
  await expect(H.closeTicket(id, other)).rejects.toMatchObject({ code: 'not_found' })
  await H.replyTicket(id, w.staff, 'done', null)
  expect(await status()).toBe('answered')
  expect((await sql`SELECT payload->>'href' AS href FROM notifications WHERE user_id = ${s.id} AND kind = 'ticket'`).map((r) => r.href)).toEqual([`/support/${id}`])
  await H.closeTicket(id, s)
  expect(await status()).toBe('closed')
  await H.replyTicket(id, s, 'again', null)
  expect(await status()).toBe('open')
  expect((await H.getTicket(id, s)).thread.map((m) => m.body)).toEqual(['x', 'done', 'again'])
  for (let i = 0; i < 9; i++) await H.openTicket(s, { category: 'other', subject: 't', body: 'x', image: null })
  await expect(H.openTicket(s, { category: 'other', subject: 't', body: 'x', image: null })).rejects.toMatchObject({ code: 'rate_limited' })
})

test('contact details: local numbers become international, and bad ones are refused', async () => {
  await H.saveContact({ whatsapp: '010 1234 5678', email: null, hours: null })
  expect((await H.getContact()).whatsapp).toBe('+201012345678')
  await expect(H.saveContact({ whatsapp: '12', email: null, hours: null })).rejects.toMatchObject({ code: 'invalid' })
  await H.saveContact({ whatsapp: null, email: null, hours: null })
})

test('getting started: follows real data for each role, and stays hidden', async () => {
  for (const u of [s, w.t1, w.staff]) expect((await gettingStarted(u, w.cohort.id))!.length).toBeGreaterThan(3)
  expect((await gettingStarted(s, w.cohort.id))!.every((x) => !x.done)).toBe(true)
  await addTask(s.id, 'x', cairoDay())
  expect((await gettingStarted(s, w.cohort.id))!.find((x) => x.href === '/plan')!.done).toBe(true)
  await hideGuide(s.id)
  expect(await gettingStarted(s, w.cohort.id)).toBeNull()
})

test('help: every link and page exists, roles see only their articles, and each main page has one', () => {
  // المسارات الحقيقية من ملفات app، من غير الأقواس
  const pages: string[] = []
  const walk = (dir: string, url: string) => { for (const f of readdirSync(dir, { withFileTypes: true })) { if (f.name === 'page.tsx') pages.push(url || '/'); else if (f.isDirectory()) walk(`${dir}/${f.name}`, f.name.startsWith('(') ? url : `${url}/${f.name}`) } }
  walk('src/app', '')
  const exists = (p: string) => pages.includes(p) || pages.some((x) => x.startsWith(p + '/'))
  expect(new Set(HELP.map((a) => a.slug)).size).toBe(HELP.length)
  for (const a of HELP) {
    const links = [...JSON.stringify(a.body).matchAll(/\]\((\/[^)]*)\)/g)].map((m) => m[1])
    for (const l of [...links, ...(a.paths ?? [])]) expect(exists(l.split('?')[0]), `${a.slug}: ${l}`).toBe(true)
    // المقال مايوديش طالب لصفحات الفريق
    if (a.roles.includes('student')) expect(links.filter((l) => /^\/(staff|teacher)/.test(l))).toEqual([])
    if (a.roles.includes('teacher')) expect(links.filter((l) => l.startsWith('/staff'))).toEqual([])
  }
  expect(forRole(null).every((a) => a.guest)).toBe(true)
  expect(helpFor(forRole('student'), '/lessons/7')!.slug).toBe('lesson-steps')
  expect(helpFor(forRole('student'), '/account', 'payments')!.slug).toBe('payments')
  expect(helpFor(forRole('staff'), '/staff/tracking')!.slug).toBe('staff-tracking')
  expect(findHelp(forRole('student'), 'two devices')[0].slug).toBe('two-devices')
  expect(findHelp(HELP, 'zzzz')).toEqual([])
})
