import { sql, tx } from '../src/lib/db'
import { save } from '../src/lib/storage'
import { hashPassword } from '../src/modules/auth'
import { writeQuestion } from '../src/modules/bank'
import { addFile, saveChapter, saveLesson, saveSubject, setSubjectTeacher } from '../src/modules/curriculum'
import { activate, currentCohort, register, setBlocked } from '../src/modules/enrollment'
import { ensureDailyReview, ensureLessonExams, generateFull, publishFull, scheduleExam } from '../src/modules/exams/catalog'
import { markFileOpened, markStudied, saveAnswers, startAttempt, submitAttempt } from '../src/modules/exams/attempts'
import { ask, reply } from '../src/modules/qa'
import { prepareParentReports } from '../src/modules/reports'
import { demoQuestion } from './demo-questions'

/** بيانات تجريبية كاملة. بيشتغل على قاعدة فاضية بس، ومش في الإنتاج */
if (process.env.NODE_ENV === 'production') throw new Error('البيانات التجريبية ممنوعة في الإنتاج.')
if ((await sql`SELECT 1 FROM users LIMIT 1`).length) throw new Error('قاعدة البيانات فيها حسابات بالفعل. مش هلمسها.')

const PASSWORD = 'imat1234'
const HOUR = 3600_000
const ago = (hours: number) => new Date(Date.now() - hours * HOUR)
const day = (offset: number) => sql<{ d: string }[]>`SELECT ((now() AT TIME ZONE 'Africa/Cairo')::date + ${offset}::int) AS d`.then((r) => r[0].d)
const phone = (n: number) => '010000000' + String(n).padStart(2, '0')
type U = { id: number; full_name: string; role: 'student' | 'teacher' | 'staff'; is_owner: boolean; phone: string; email: null; device_id: number }

// ===== الدفعة والفريق =====
await sql`INSERT INTO cohorts (name, starts_on, ends_on, second_due_on, price_piastres, is_current) VALUES ('IMAT 2027 (تجريبي)', ${await day(-21)}, ${await day(200)}, ${await day(5)}, 1200000, true)`
const cohort = await currentCohort()
const hashed = await hashPassword(PASSWORD)
const member = async (role: 'teacher' | 'staff', name: string, n: number, owner = false) =>
  (await sql<U[]>`INSERT INTO users (role, is_owner, full_name, phone, password_hash) VALUES (${role}, ${owner}, ${name}, ${'+2' + phone(n)}, ${hashed}) RETURNING *`)[0]
const owner = await member('staff', 'محمود', 1, true)
await member('staff', 'سارة الفريق', 2)

// ===== المنهج =====
const PLAN = [
  { code: 'BIO', name: 'أحياء', section: 'biology', teachers: ['د. منى سالم', 'د. كريم عادل'], chapters: [['الخلية', ['تركيب الخلية', 'الانقسام المتساوي', 'الانقسام الاختزالي']], ['الوراثة', ['قوانين مندل', 'الحمض النووي']]] },
  { code: 'CHEM', name: 'كيميا', section: 'chemistry', teachers: ['د. هاني فؤاد', 'د. ليلى نصر'], chapters: [['الذرة والمول', ['تركيب الذرة', 'حساب المولات']], ['المحاليل', ['الأحماض والقواعد']]] },
  { code: 'PHYM', name: 'فيزيا ورياضة', section: 'physics_math', teachers: ['م. طارق زكي', 'م. دينا رأفت'], chapters: [['الميكانيكا', ['الحركة', 'الطاقة']]] },
  { code: 'LOGIC', name: 'منطق', section: 'logic', teachers: ['أ. يوسف جلال'], chapters: [['الاستدلال', ['المتتاليات', 'القياس المنطقي']]] },
  { code: 'ENG', name: 'قراءة وإنجليزي', section: 'reading', teachers: ['أ. نور حسين'], chapters: [['القراءة', ['المفردات']]] },
] as const
const teachers: Record<string, U[]> = {}
let t = 10
for (const s of PLAN) {
  await saveSubject({ code: s.code, name: s.name, section: s.section }, owner.id)
  const [{ id: subject }] = await sql<{ id: number }[]>`SELECT id FROM subjects WHERE code = ${s.code}`
  teachers[s.code] = []
  for (const name of s.teachers) {
    const u = await member('teacher', name, ++t)
    teachers[s.code].push(u)
    await setSubjectTeacher(cohort.id, subject, u.id, true, owner.id)
  }
  for (const [ci, [title, lessons]] of s.chapters.entries()) {
    const code = `${s.code}-0${ci + 1}`
    await saveChapter({ subject_id: subject, code, title })
    const [{ id: chapter }] = await sql<{ id: number }[]>`SELECT id FROM chapters WHERE code = ${code}`
    for (const [li, l] of lessons.entries()) await saveLesson({ chapter_id: chapter, code: `${code}-0${li + 1}`, title: l })
  }
}

// ===== بنك الأسئلة: 15 سهل و30 صعب لكل درس، ومحجوز يكفي 3 شامل =====
const lessons = await sql<{ id: number; code: string; title: string; subject: string; subject_id: number }[]>`SELECT l.id, l.code, l.title, s.code AS subject, s.id AS subject_id FROM lessons l JOIN chapters c ON c.id = l.chapter_id JOIN subjects s ON s.id = c.subject_id ORDER BY l.id`
const RESERVED: Record<string, number> = { BIO: 69, CHEM: 45, PHYM: 39, LOGIC: 15, ENG: 12 }
await tx(async (db) => {
  for (const s of PLAN) {
    let i = 0
    const add = async (lesson: (typeof lessons)[number], level: 'easy' | 'hard', pool: 'practice' | 'full_exam') => {
      const q = demoQuestion(s.code, i)
      const at = i % 5
      const options = [...q.wrong.slice(0, at), q.right, ...q.wrong.slice(at)]
      if (new Set(options).size !== 5) throw new Error(`bad demo question ${s.code} ${i}`)
      await writeQuestion(db, { code: `${s.code}-Q${String(++i).padStart(4, '0')}`, lesson_id: lesson.id, topic: q.topic, level, pool, source: 'بيانات تجريبية', stem: q.stem, options, answer: at + 1, explanation: q.explanation, image_key: null }, null)
    }
    const mine = lessons.filter((l) => l.subject === s.code)
    for (const l of mine) for (let k = 0; k < (s.code === 'ENG' ? 48 : 45); k++) await add(l, k % 3 === 0 ? 'easy' : 'hard', 'practice')
    for (let k = 0; k < RESERVED[s.code]; k++) await add(mine[k % mine.length], 'hard', 'full_exam')
  }
})

// ===== ملفات المذاكرة =====
function pdf(line: string) {
  const text = `BT /F1 28 Tf 72 720 Td (${line}) Tj 0 -40 Td /F1 14 Tf (Demo study file - replace it from the staff panel) Tj ET`
  const objects = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>', '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>', `<< /Length ${text.length} >>\nstream\n${text}\nendstream`, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>']
  let out = '%PDF-1.4\n'
  const offsets = objects.map((o, i) => { const at = out.length; out += `${i + 1} 0 obj\n${o}\nendobj\n`; return at })
  const xref = out.length
  out += `xref\n0 6\n0000000000 65535 f \n${offsets.map((o) => String(o).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`
  return Buffer.from(out, 'latin1')
}
for (const l of lessons) await addFile({ cohort_id: cohort.id, lesson_id: l.id, title: `ملف ${l.title}`, key: await save('study', pdf(l.code), 'pdf') }, owner.id)

// ===== الحصص =====
const lesson = (code: string) => lessons.find((l) => l.code === code)!
type S = { status: 'ended' | 'live' | 'scheduled'; recording?: boolean; youtube?: boolean }
async function session(code: string, teacher: number, startHoursAgo: number, s: S) {
  const l = lesson(code)
  const start = ago(startHoursAgo), end = ago(startHoursAgo - 2)
  const [r] = await sql<{ id: number }[]>`INSERT INTO class_sessions ${sql({
    cohort_id: cohort.id, subject_id: l.subject_id, lesson_id: l.id, teacher_id: teachers[l.subject][teacher].id, status: s.status, scheduled_start: start, scheduled_end: end,
    started_at: s.status === 'scheduled' ? null : start, ended_at: s.status === 'ended' ? end : null,
    youtube_id: s.youtube === false ? null : 'jNQXAC9IVRw', youtube_removed_at: s.recording ? end : null, vdocipher_id: s.recording ? 'demo-video-' + code : null, recording_status: s.recording ? 'ready' : 'none',
  })} RETURNING id`
  if (s.status === 'ended') await sql.begin((db) => ensureLessonExams(db, cohort.id, l.id))
  return r.id
}
const D = 24
const first = await session('BIO-01-01', 0, 18 * D, { status: 'ended', recording: true })
await session('BIO-01-01', 1, 17 * D, { status: 'ended', recording: true })
await session('CHEM-01-01', 0, 16 * D, { status: 'ended', recording: true })
await session('PHYM-01-01', 0, 14 * D, { status: 'ended', recording: true })
await session('LOGIC-01-01', 0, 12 * D, { status: 'ended', recording: true })
await session('BIO-01-02', 0, 9 * D, { status: 'ended', recording: true })
await session('CHEM-01-02', 0, 6 * D, { status: 'ended', recording: true })
await session('ENG-01-01', 0, 4 * D, { status: 'ended', recording: true })
await session('BIO-01-03', 0, 5, { status: 'ended' })
await session('LOGIC-01-02', 0, 0.5, { status: 'live' })
await session('PHYM-01-02', 0, -20, { status: 'scheduled' })
await session('CHEM-02-01', 0, -44, { status: 'scheduled', youtube: false })
await session('BIO-02-01', 0, -70, { status: 'scheduled' })

// ===== الطلبة =====
const NAMES = ['أحمد محمد', 'مريم خالد', 'يوسف إبراهيم', 'سلمى أشرف', 'عمر حسام', 'حبيبة وليد', 'زياد شريف', 'فريدة ماجد']
const subjects = await sql<{ id: number; code: string }[]>`SELECT id, code FROM subjects`
const students: (U & { enrollment: number })[] = []
for (const [i, name] of NAMES.entries()) {
  // أرقام أولياء الأمور من النطاق المحجوز للتجارب، عشان مفيش رسالة توصل لحد حقيقي
  await register({ full_name: name, phone: phone(51 + i), email: null, password: PASSWORD, parent_name: `ولي أمر ${name.split(' ')[0]}`, parent_phone: '+120255501' + String(i).padStart(2, '0'), teachers: new Map(subjects.map((s) => [s.id, teachers[s.code][i % 3 === 2 && teachers[s.code].length > 1 ? 1 : 0].id])) })
  const [u] = await sql<(U & { enrollment: number })[]>`SELECT u.*, e.id AS enrollment FROM users u JOIN enrollments e ON e.student_id = u.id WHERE u.phone = ${'+2' + phone(51 + i)}`
  students.push(u)
  if (name === 'حبيبة وليد') continue // مستنية التفعيل
  await activate(u.enrollment, owner.id, { total_piastres: 1200000, paid_piastres: i % 4 === 1 ? 1200000 : 600000, method: i % 2 ? 'bank_transfer' : 'instapay', reference: `DEMO-${i + 1}`, paid_at: ago(20 * D - i * 5), second_due_on: cohort.second_due_on })
  await sql`UPDATE enrollments SET created_at = ${ago(20 * D)}, activated_at = ${ago(20 * D - i)} WHERE id = ${u.enrollment}`
}

/** بيحل امتحان بنسبة صح معينة، وبيرجع تاريخ المحاولة لورا */
async function solve(s: U, code: string, kind: string, accuracy: number, hoursAgo: number) {
  const [e] = await sql<{ id: number }[]>`SELECT e.id FROM exams e JOIN lessons l ON l.id = e.lesson_id WHERE l.code = ${code} AND e.kind = ${kind}`
  const a = await startAttempt(s.id, e.id)
  const items = await sql<{ position: number; right: number; wrong: number }[]>`SELECT i.position, (SELECT id FROM question_options o WHERE o.question_id = i.question_id AND is_correct) AS right,
    (SELECT id FROM question_options o WHERE o.question_id = i.question_id AND NOT is_correct ORDER BY position LIMIT 1) AS wrong FROM attempt_items i WHERE attempt_id = ${a} ORDER BY 1`
  const ok = Math.round(items.length * accuracy)
  await saveAnswers(s.id, a, items.flatMap((x, i) => (i === items.length - 1 && accuracy < 0.9 ? [] : [{ position: x.position, optionId: i < ok ? x.right : x.wrong, seq: 1 }])))
  await submitAttempt(s.id, a)
  await sql`UPDATE attempts SET started_at = started_at - ${hoursAgo} * interval '1 hour', deadline_at = deadline_at - ${hoursAgo} * interval '1 hour', finished_at = finished_at - ${hoursAgo} * interval '1 hour' + interval '11 minutes' WHERE id = ${a}`
}
async function journey(s: (typeof students)[number], code: string, acc: number[], daysAgo: number, upTo: 'simple' | 'hard' | 'cumulative') {
  await solve(s, code, 'simple', acc[0], daysAgo * D)
  if (acc[0] < 0.9) await solve(s, code, 'simple', acc[1], daysAgo * D - 1)
  if (upTo === 'simple') return
  await markFileOpened(s.enrollment, lesson(code).id)
  await markStudied(s.id, lesson(code).id)
  await solve(s, code, 'hard', acc[2], daysAgo * D - 3)
  if (upTo === 'cumulative') await solve(s, code, 'cumulative', acc[2], daysAgo * D - 5)
}
const [ahmed, mariam, youssef, salma, omar, , ziad, farida] = students
await journey(ahmed, 'BIO-01-01', [0.6, 0.9, 0.75], 15, 'hard')
await journey(ahmed, 'CHEM-01-01', [0.8, 0.9, 0.55], 13, 'hard')
await journey(ahmed, 'PHYM-01-01', [0.5, 0.7, 0], 11, 'simple')
await journey(mariam, 'BIO-01-01', [1, 1, 0.95], 16, 'hard')
await journey(mariam, 'BIO-01-02', [0.9, 1, 0.9], 6, 'cumulative')
await journey(mariam, 'CHEM-01-01', [0.9, 1, 0.85], 14, 'hard')
await journey(youssef, 'BIO-01-01', [0.3, 0.5, 0.35], 12, 'hard')
await journey(salma, 'BIO-01-01', [0.5, 0.8, 0.6], 14, 'hard')
await journey(omar, 'BIO-01-01', [0.4, 0.6, 0.4], 13, 'hard')
await journey(ziad, 'BIO-01-01', [0.7, 0.8, 0.5], 15, 'hard')
await journey(farida, 'BIO-01-01', [0.8, 0.9, 0.7], 15, 'hard')
await setBlocked(farida.enrollment, true, owner.id)
await sql`UPDATE installments SET due_on = ${await day(-10)} WHERE enrollment_id = ${ziad.enrollment} AND number = 2`

await sql`INSERT INTO attendance (session_id, student_id, first_seen_at, last_seen_at, present_seconds)
  SELECT s.id, e.student_id, s.started_at, s.ended_at, CASE WHEN (s.id + e.student_id) % 4 = 0 THEN 900 ELSE 6600 END
  FROM class_sessions s, enrollments e WHERE s.status = 'ended' AND e.status = 'active' AND (s.id + e.student_id) % 5 <> 0`

// ===== أسئلة الطلبة =====
await ask(first, ahmed, 'ليه الـ mitochondria ليها DNA خاص بيها؟', null)
const [q] = await sql<{ id: number }[]>`SELECT id FROM qa_questions ORDER BY id LIMIT 1`
await reply(q.id, teachers.BIO[0], 'لأن أصلها بكتيريا دخلت جوه الخلية زمان (endosymbiosis)، ففضلت محتفظة بجزء من الـ DNA بتاعها.', null)
await ask(first, salma, 'إيه الفرق بين الـ rough والـ smooth ER؟', null)

// ===== امتحانات متجدولة =====
await ensureDailyReview()
const bio = subjects.find((s) => s.code === 'BIO')!.id
await scheduleExam({ cohort_id: cohort.id, kind: 'subject', subject_id: bio, title: 'امتحان الأحياء', opens_at: ago(2), closes_at: ago(-46) }, owner.id)
const full = await scheduleExam({ cohort_id: cohort.id, kind: 'full', subject_id: null, title: 'الشامل 1', opens_at: ago(3), closes_at: ago(-45) }, owner.id)
const short = await generateFull(full, owner.id)
if (short.length) throw new Error('demo bank too small for a full exam')
await publishFull(full, owner.id)
await scheduleExam({ cohort_id: cohort.id, kind: 'full', subject_id: null, title: 'الشامل 2', opens_at: ago(-11 * D), closes_at: ago(-13 * D) }, owner.id)
await prepareParentReports(cohort)

console.log(`\nالبيانات التجريبية جاهزة. كلمة السر لكل الحسابات: ${PASSWORD}\n`)
console.table([
  ['صاحب المنصة (محمود)', phone(1)], ['الفريق (سارة)', phone(2)], ['مدرس أحياء (د. منى)', phone(11)], ['مدرس أحياء تاني (د. كريم)', phone(12)], ['مدرس كيميا (د. هاني)', phone(13)],
  ['طالب شغال (أحمد)', phone(51)], ['طالبة متفوقة (مريم)', phone(52)], ['مستنية التفعيل (حبيبة)', phone(56)], ['واقف بسبب الدفع (زياد)', phone(57)], ['موقوفة يدوي (فريدة)', phone(58)],
].map(([الحساب, الموبايل]) => ({ الحساب, الموبايل })))
await sql.end()
