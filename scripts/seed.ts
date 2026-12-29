import { sql, tx } from '../src/lib/db'
import { cairoDay } from '../src/lib/format'
import { save } from '../src/lib/storage'
import { hashPassword } from '../src/modules/auth'
import { writeQuestion } from '../src/modules/bank'
import { addFile, saveChapter, saveLesson, saveSubject, setCheckpoint, setSubjectTeacher } from '../src/modules/curriculum'
import { activate, currentCohort, register, setBlocked } from '../src/modules/enrollment'
import { ensureDailyReview, ensureLessonExams, generateFull, publishFull, scheduleExam } from '../src/modules/exams/catalog'
import { markFileOpened, markStudied, saveAnswers, startAttempt, submitAttempt } from '../src/modules/exams/attempts'
import { ask, reply } from '../src/modules/qa'
import { publish } from '../src/modules/announcements'
import { issueCertificate } from '../src/modules/certificates'
import { prepareParentReports } from '../src/modules/reports'
import { demoQuestion } from './demo-questions'
import { addTask } from '../src/modules/plan'
import { closeTicket, openTicket, replyTicket, saveContact } from '../src/modules/support'

/** بيانات تجريبية كاملة. بيشتغل على قاعدة فاضية بس، ومش في الإنتاج */
if (process.env.NODE_ENV === 'production') throw new Error('Demo data is not allowed in production.')
if ((await sql`SELECT 1 FROM users LIMIT 1`).length) throw new Error('The database already has accounts, so nothing was changed.')

const PASSWORD = 'imat1234'
const HOUR = 3600_000
const ago = (hours: number) => new Date(Date.now() - hours * HOUR)
const day = (offset: number) => sql<{ d: string }[]>`SELECT ((now() AT TIME ZONE 'Africa/Cairo')::date + ${offset}::int) AS d`.then((r) => r[0].d)
// .test نطاق محجوز للتجارب، فمفيش إيميل ممكن يوصل لحد حقيقي
const email = (name: string) => `${name}@roadtoitaly.test`
const phone = (n: number) => '010000000' + String(n).padStart(2, '0')
type U = { id: number; full_name: string; role: 'student' | 'teacher' | 'staff'; is_owner: boolean; phone: string; email: string | null; device_id: number }

// ===== الدفعة والفريق =====
await sql`INSERT INTO cohorts (name, starts_on, ends_on, second_due_on, price_piastres, is_current) VALUES ('IMAT 2027 (demo)', ${await day(-21)}, ${await day(200)}, ${await day(5)}, 1200000, true)`
const cohort = await currentCohort()
const hashed = await hashPassword(PASSWORD)
const member = async (role: 'teacher' | 'staff', name: string, n: number, mail: string, owner = false, headline: string | null = null, bio: string | null = null) =>
  (await sql<U[]>`INSERT INTO users (role, is_owner, full_name, phone, email, headline, bio, password_hash) VALUES (${role}, ${owner}, ${name}, ${'+2' + phone(n)}, ${email(mail)}, ${headline}, ${bio}, ${hashed}) RETURNING *`)[0]
const owner = await member('staff', 'Mahmoud Hassan', 1, 'owner', true)
await member('staff', 'Sara Nabil', 2, 'sara')
await member('staff', 'Hoda Ramzy', 3, 'hoda')

// ===== المنهج =====
type Plan = { code: string; name: string; section: string; teachers: [name: string, mail: string, headline: string, bio: string][]; chapters: [title: string, lessons: string[], checkpoint?: true][] }
/** true = بعد الشابتر ده فيه امتحان تراكمي */
const PLAN: Plan[] = [
  { code: 'BIO', name: 'Biology', section: 'biology', teachers: [['Dr. Mona Salem', 'mona', 'Cell biology and genetics', 'Medical doctor who has taught pre-med biology for nine years. Her classes start from exam questions and work back to the idea behind them.'], ['Dr. Karim Adel', 'karim', 'Human physiology', 'Teaches physiology with diagrams drawn live in class, then turns each one into the questions the IMAT asks.']],
    chapters: [['Cell biology', ['Cell structure', 'Mitosis', 'Meiosis']], ['Genetics', ['Mendel’s laws', 'DNA and protein synthesis'], true], ['Human physiology', ['Circulation and respiration', 'The nervous system']], ['Evolution and ecology', ['Natural selection'], true]] },
  { code: 'CHEM', name: 'Chemistry', section: 'chemistry', teachers: [['Dr. Hany Fouad', 'hany', 'General chemistry', 'Focuses on fast, reliable calculation without a calculator.'], ['Dr. Laila Nasr', 'laila', 'Organic chemistry', 'Teaches organic chemistry through patterns instead of memorising reactions.']],
    chapters: [['Atoms and moles', ['Atomic structure', 'Mole calculations']], ['Solutions', ['Acids and bases'], true], ['Reactions and energy', ['Reaction rates']], ['Organic chemistry', ['Functional groups'], true]] },
  { code: 'PHYM', name: 'Physics and maths', section: 'physics_math', teachers: [['Eng. Tarek Zaki', 'tarek', 'Mechanics and electricity', 'Engineer who teaches each law with the question types that use it.'], ['Eng. Dina Raafat', 'dina', 'Algebra and probability', 'Covers only the maths the IMAT needs, in the shortest method that works.']],
    chapters: [['Mechanics', ['Motion', 'Energy']], ['Electricity', ['Circuits'], true], ['Algebra and functions', ['Equations and graphs']], ['Probability', ['Counting and probability'], true]] },
  { code: 'LOGIC', name: 'Logic', section: 'logic', teachers: [['Mr. Youssef Galal', 'galal', 'Logic and problem solving', 'Trains one method per question type until it becomes automatic.']],
    chapters: [['Reasoning', ['Sequences', 'Syllogisms']], ['Problem solving', ['Tables and conditions'], true]] },
  { code: 'ENG', name: 'Reading and general knowledge', section: 'reading', teachers: [['Ms. Nour Hussein', 'nour', 'Reading and general knowledge', 'Reads one short academic text with students every class.']],
    chapters: [['Vocabulary', ['Academic vocabulary']], ['Academic texts', ['Main idea and inference'], true], ['Culture and society', ['European institutions']]] },
]
const teachers: Record<string, U[]> = {}
let t = 10
for (const s of PLAN) {
  await saveSubject({ code: s.code, name: s.name, section: s.section }, owner.id)
  const [{ id: subject }] = await sql<{ id: number }[]>`SELECT id FROM subjects WHERE code = ${s.code}`
  teachers[s.code] = []
  for (const [name, mail, headline, bio] of s.teachers) {
    const u = await member('teacher', name, ++t, mail, false, headline, bio)
    teachers[s.code].push(u)
    await setSubjectTeacher(cohort.id, subject, u.id, true, owner.id)
  }
  for (const [ci, [title, lessons, checkpoint]] of s.chapters.entries()) {
    const code = `${s.code}-0${ci + 1}`
    await saveChapter({ subject_id: subject, code, title })
    const [{ id: chapter }] = await sql<{ id: number }[]>`SELECT id FROM chapters WHERE code = ${code}`
    for (const [li, l] of lessons.entries()) await saveLesson({ chapter_id: chapter, code: `${code}-0${li + 1}`, title: l })
    if (checkpoint) await setCheckpoint(chapter, true, cohort.id, owner.id)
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
      await writeQuestion(db, { code: `${s.code}-Q${String(++i).padStart(4, '0')}`, lesson_id: lesson.id, topic: q.topic, level, pool, source: 'Demo data', stem: q.stem, options, answer: at + 1, explanation: q.explanation, image_key: null }, null)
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
for (const l of lessons) await addFile({ cohort_id: cohort.id, lesson_id: l.id, title: l.title, key: await save('study', pdf(l.code), 'pdf') }, owner.id)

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
await session('ENG-02-01', 0, 2 * D, { status: 'ended', recording: true })
await session('ENG-03-01', 0, 1 * D, { status: 'ended', recording: true })
await session('BIO-01-03', 0, 5, { status: 'ended' })
await session('LOGIC-01-02', 0, 0.5, { status: 'live' })
await session('PHYM-01-02', 0, -20, { status: 'scheduled' })
await session('CHEM-02-01', 0, -44, { status: 'scheduled', youtube: false })
await session('BIO-02-01', 0, -70, { status: 'scheduled' })

// ===== الطلبة =====
const NAMES = ['Ahmed Mohamed', 'Mariam Khaled', 'Youssef Ibrahim', 'Salma Ashraf', 'Omar Hossam', 'Habiba Walid', 'Ziad Sherif', 'Farida Maged']
const subjects = await sql<{ id: number; code: string }[]>`SELECT id, code FROM subjects`
const students: (U & { enrollment: number })[] = []
for (const [i, name] of NAMES.entries()) {
  // أرقام أولياء الأمور من النطاق المحجوز للتجارب، عشان مفيش رسالة توصل لحد حقيقي
  await register({ full_name: name, phone: phone(51 + i), email: email(name.split(' ')[0].toLowerCase()), password: PASSWORD, parent_name: `Mr. ${name.split(' ')[1]}`, parent_phone: '+120255501' + String(i).padStart(2, '0'), teachers: new Map(subjects.map((s) => [s.id, teachers[s.code][i % 3 === 2 && teachers[s.code].length > 1 ? 1 : 0].id])) })
  const [u] = await sql<(U & { enrollment: number })[]>`SELECT u.*, e.id AS enrollment FROM users u JOIN enrollments e ON e.student_id = u.id WHERE u.phone = ${'+2' + phone(51 + i)}`
  students.push(u)
  if (name === 'Habiba Walid') continue // مستنية التفعيل
  await activate(u.enrollment, owner.id, { total_piastres: 1200000, paid_piastres: i % 4 === 1 ? 1200000 : 600000, method: i % 2 ? 'bank_transfer' : 'instapay', reference: `DEMO-${i + 1}`, paid_at: ago(20 * D - i * 5), second_due_on: cohort.second_due_on })
  await sql`UPDATE enrollments SET created_at = ${ago(20 * D)}, activated_at = ${ago(20 * D - i)} WHERE id = ${u.enrollment}`
}

/** بيحل امتحان بنسبة صح معينة، وبيرجع تاريخ المحاولة لورا */
async function solve(s: U, code: string, kind: string, accuracy: number, hoursAgo: number) {
  const [e] = await sql<{ id: number }[]>`SELECT e.id FROM exams e JOIN lessons l ON l.id = e.lesson_id WHERE l.code = ${code} AND e.kind = ${kind}`
  await take(s, e.id, accuracy, hoursAgo)
}
async function take(s: U, exam: number, accuracy: number, hoursAgo: number) {
  const a = await startAttempt(s.id, exam)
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
// مريم خلصت كورس القراءة كله، فليها شهادة
await journey(mariam, 'ENG-01-01', [0.9, 0.95, 0.85], 3, 'hard')
await journey(mariam, 'ENG-02-01', [1, 1, 0.9], 1.5, 'cumulative')
await journey(mariam, 'ENG-03-01', [0.95, 1, 0.9], 0.5, 'cumulative')
await journey(youssef, 'BIO-01-01', [0.3, 0.5, 0.35], 12, 'hard')
await journey(salma, 'BIO-01-01', [0.5, 0.8, 0.6], 14, 'hard')
await journey(omar, 'BIO-01-01', [0.4, 0.6, 0.4], 13, 'hard')
await journey(ziad, 'BIO-01-01', [0.7, 0.8, 0.5], 15, 'hard')
await journey(farida, 'BIO-01-01', [0.8, 0.9, 0.7], 15, 'hard')
await journey(ahmed, 'LOGIC-01-01', [0.8, 0.9, 0.7], 5, 'simple')
await journey(salma, 'CHEM-01-01', [0.6, 0.8, 0.7], 11, 'hard')
await journey(salma, 'BIO-01-02', [0.8, 0.9, 0.75], 5, 'hard')
await journey(salma, 'ENG-01-01', [0.9, 1, 0.85], 2, 'hard')
await journey(omar, 'ENG-01-01', [0.5, 0.6, 0], 3, 'simple')
await journey(farida, 'ENG-01-01', [0.6, 0.7, 0], 3, 'simple')
const chapterExam = async (code: string) => (await sql<{ id: number }[]>`SELECT e.id FROM exams e JOIN chapters c ON c.id = e.chapter_id WHERE e.kind = 'chapter' AND c.code = ${code}`)[0].id
const culture = await chapterExam('ENG-03')
for (const [s, acc] of [[ahmed, 0.72], [mariam, 0.95], [salma, 0.8], [omar, 0.45], [farida, 0.62]] as const) await take(s, culture, acc, 14)
await setBlocked(farida.enrollment, true, owner.id)
await sql`UPDATE installments SET due_on = ${await day(-10)} WHERE enrollment_id = ${ziad.enrollment} AND number = 2`

await sql`INSERT INTO attendance (session_id, student_id, first_seen_at, last_seen_at, present_seconds)
  SELECT s.id, e.student_id, s.started_at, s.ended_at, CASE WHEN (s.id + e.student_id) % 4 = 0 THEN 900 ELSE 6600 END
  FROM class_sessions s, enrollments e WHERE s.status = 'ended' AND e.status = 'active' AND (s.id + e.student_id) % 5 <> 0`

// ===== أسئلة الطلبة =====
await ask(first, ahmed, 'Why do mitochondria have their own DNA?', null)
const [q] = await sql<{ id: number }[]>`SELECT id FROM qa_questions ORDER BY id LIMIT 1`
await reply(q.id, teachers.BIO[0], 'Because they began as bacteria that entered an early cell (endosymbiosis), and they kept part of their own DNA.', null)
await ask(first, salma, 'What is the difference between rough and smooth ER?', null)

// ===== امتحانات متجدولة =====
await ensureDailyReview()
const bio = subjects.find((s) => s.code === 'BIO')!.id
await scheduleExam({ cohort_id: cohort.id, kind: 'subject', subject_id: bio, title: 'Biology subject exam', opens_at: ago(2), closes_at: ago(-46) }, owner.id)
const full = await scheduleExam({ cohort_id: cohort.id, kind: 'full', subject_id: null, title: 'Full mock 1', opens_at: ago(3), closes_at: ago(-45) }, owner.id)
const short = await generateFull(full, owner.id)
if (short.length) throw new Error('demo bank too small for a full exam')
await publishFull(full, owner.id)
for (const [s, acc] of [[youssef, 0.84], [salma, 0.71], [omar, 0.42]] as const) await take(s, full, acc, 2)
await scheduleExam({ cohort_id: cohort.id, kind: 'full', subject_id: null, title: 'Full mock 2', opens_at: ago(-11 * D), closes_at: ago(-13 * D) }, owner.id)
await prepareParentReports(cohort)

// ===== إعلانات وتقييمات وشهادة =====
await publish({ cohort_id: cohort.id, subject_id: null, title: 'The first full mock is open', body: 'You have 100 minutes and one attempt, like the real exam. Answers appear for everyone once it closes.\n\nFind a quiet place, put your phone away, and skip any question that takes more than two minutes.', pinned: true }, owner)
await publish({ cohort_id: cohort.id, subject_id: bio, title: 'Bring your genetics questions to the next class', body: 'We start Mendel’s laws this week. Read the study file first, and write down anything that is not clear. We will solve your questions in the first 15 minutes.', pinned: false }, teachers.BIO[0])
const rate = async (s: U, code: string, stars: number, body: string | null) => { await sql`INSERT INTO reviews (student_id, subject_id, stars, body) VALUES (${s.id}, ${subjects.find((x) => x.code === code)!.id}, ${stars}, ${body})` }
await rate(mariam, 'BIO', 5, 'Every class starts from real exam questions, so I always knew why we were studying each part.')
await rate(ahmed, 'BIO', 4, 'Clear explanations. I would like a few more solved examples on division.')
await rate(salma, 'BIO', 5, null)
await rate(mariam, 'CHEM', 4, 'The calculation shortcuts saved me a lot of time.')
await rate(mariam, 'ENG', 5, 'Short texts every class, and the vocabulary finally stays with me.')
await issueCertificate(mariam.id, cohort.id, subjects.find((x) => x.code === 'ENG')!.id)

// شات الحصة اللايف وحصة خلصت، وملاحظات
const who = async (name: string) => (await sql<U[]>`SELECT *, NULL AS device_id FROM users WHERE full_name = ${name}`)[0]
const [galal, mona] = await Promise.all(['Mr. Youssef Galal', 'Dr. Mona Salem'].map(who))
const [liveNow] = await sql<{ id: number; lesson_id: number }[]>`SELECT id, lesson_id FROM class_sessions WHERE status = 'live'`
type Line = [{ id: number }, string, number?]
async function talk(session: number, lines: Line[]) {
  const ids: number[] = []
  for (const [i, [u, body, reply]] of lines.entries()) {
    const [m] = await sql<{ id: number }[]>`INSERT INTO chat_messages (session_id, user_id, body, reply_to, sent_at) VALUES (${session}, ${u.id}, ${body}, ${reply === undefined ? null : ids[reply]}, now() - ${(lines.length - i) * 70} * interval '1 second') RETURNING id`
    ids.push(m.id)
  }
  return ids
}
const chat = await talk(liveNow.id, [
  [galal, 'Welcome everyone. Today is syllogisms: keep a pen and paper next to you, we will draw every one of them.'],
  [mariam, 'Good evening! Sound and picture are clear'],
  [ahmed, 'Clear here too'],
  [salma, 'Is “some” the same as “at least one”?'],
  [galal, 'Yes. In the IMAT, “some” means at least one, and it does not exclude “all”.', 3],
  [salma, 'That explains my mistake in the last quiz, thank you 🙏'],
  [omar, 'Can we conclude “some B are A” from “all A are B”?'],
  [galal, 'Only if you know that at least one A exists. We solve one like this in five minutes.', 6],
])
await sql`UPDATE chat_messages SET pinned = true WHERE id = ${chat[0]}`
for (const [m, users] of [[4, [ahmed, mariam, salma, omar]], [6, [mariam, ahmed]]] as const) for (const u of users) await sql`INSERT INTO chat_likes VALUES (${chat[m]}, ${u.id})`
const [mitosis] = await sql<{ id: number; lesson_id: number }[]>`SELECT s.id, s.lesson_id FROM class_sessions s JOIN lessons l ON l.id = s.lesson_id WHERE s.recording_status = 'ready' ORDER BY l.code LIMIT 1`
await talk(mitosis.id, [[mona, 'The recording and the study file will be on this page after the class.'], [ahmed, 'Thank you doctor'], [mariam, 'The diagram at the end was very helpful']])
for (const [at, body] of [[312, 'Mitochondria and chloroplasts have their own DNA. Comes up often.'], [1145, 'Rough ER has ribosomes, smooth ER makes lipids.']] as const)
  await sql`INSERT INTO notes (user_id, lesson_id, session_id, at_seconds, body) VALUES (${ahmed.id}, ${mitosis.lesson_id}, ${mitosis.id}, ${at}, ${body})`

// ===== الدعم والمهام وبيانات التواصل =====
await saveContact({ whatsapp: '+12025550100', email: 'team@roadtoitaly.test', hours: 'every day, 10 am to 10 pm' })
const t1 = await openTicket(ahmed, { category: 'exam', subject: 'My internet stopped during the hard quiz', body: 'I lost the connection for about five minutes in the hard quiz on cell structure. My answers were saved, but the time ran out. Can I get another try?', image: null })
await replyTicket(t1, owner, 'We checked and your answers reached us up to question 14. You still have your second attempt, so take it when your connection is stable. If it drops again, write here at once and we add the lost time.', null)
await openTicket(salma, { category: 'content', subject: 'A label is missing in the study file', body: 'In the cell structure file, the last diagram has an arrow with no name next to it. Is it the Golgi body?', image: null })
await openTicket(mona, { category: 'class', subject: 'Move Thursday’s class one hour later', body: 'I have a faculty meeting that ends at 6. Can we start at 7 this Thursday only?', image: null })
const t4 = await openTicket(mariam, { category: 'payment', subject: 'Receipt for the second payment', body: 'I paid by InstaPay yesterday. Did it arrive?', image: null })
await replyTicket(t4, owner, 'Yes, it is recorded. You can see it in your account.', null)
await closeTicket(t4, mariam)
await addTask(ahmed.id, 'Revise the cell membrane notes', cairoDay())
await addTask(ahmed.id, 'Learn 20 new English words', cairoDay(ago(-3 * D)))

console.log(`\nDemo data is ready. Every account uses the password: ${PASSWORD}\n`)
console.table((await sql<{ role: string; name: string; email: string; mobile: string }[]>`SELECT CASE WHEN is_owner THEN 'owner' WHEN role = 'staff' THEN 'admin' ELSE role::text END AS role, full_name AS name, email, replace(phone, '+2', '') AS mobile FROM users ORDER BY id`).map((x) => ({ ...x })))
await sql.end()
