import path from 'node:path'
import { readSheet } from 'read-excel-file/node'
import writeExcelFile from 'write-excel-file/node'
import { unzipSync } from 'fflate'
import { sql, tx, type Sql } from '@/lib/db'
import { invalid, notFound } from '@/lib/errors'
import { renderText } from '@/lib/math'
import { isImage, load, save, sniff } from '@/lib/storage'
import { audit } from './audit'

export const COLUMNS = ['code', 'subject', 'chapter', 'lesson', 'topic', 'level', 'pool', 'source', 'stem',
  'option_1', 'option_2', 'option_3', 'option_4', 'option_5', 'answer', 'explanation', 'image'] as const
const REQUIRED = COLUMNS.filter((c) => !['topic', 'pool', 'image'].includes(c))

export type Row = {
  code: string; lesson_id: number; topic: string | null; level: 'easy' | 'hard'; pool: 'practice' | 'full_exam'; source: string
  stem: string; options: string[]; answer: number; explanation: string; image: string | null
}
export type RowError = { row: number; column: string; message: string }
export type Report = { total: number; added: number; changed: number; same: number; errors: RowError[]; lessons: { code: string; easy: number; hard: number; full: number }[] }

type LessonRef = { id: number; code: string; chapter: string; subject: string }

/** مراجعة الصفوف من غير ما تلمس القاعدة. كل الأخطاء بترجع مرة واحدة */
export function parseRows(rows: unknown[][], lessons: LessonRef[], images: Set<string>): { rows: Row[]; errors: RowError[] } {
  const errors: RowError[] = []
  const header = (rows[0] ?? []).map((h) => String(h ?? '').trim().toLowerCase())
  const index = Object.fromEntries(COLUMNS.map((c) => [c, header.indexOf(c)])) as Record<(typeof COLUMNS)[number], number>
  for (const c of [...REQUIRED, 'topic' as const]) if (index[c] < 0) errors.push({ row: 1, column: c, message: 'This column is missing' })
  if (errors.length) return { rows: [], errors }

  const byCode = new Map(lessons.map((l) => [l.code, l]))
  const seen = new Map<string, number>()
  const out: Row[] = []
  rows.slice(1).forEach((r, i) => {
    const row = i + 2
    const get = (c: (typeof COLUMNS)[number]) => { const v = index[c] < 0 ? '' : r[index[c]]; return v === null || v === undefined ? '' : String(v).trim() }
    if (COLUMNS.every((c) => get(c) === '')) return
    const before = errors.length
    const fail = (column: string, message: string) => errors.push({ row, column, message })
    for (const c of REQUIRED) if (get(c) === '') fail(c, 'Blank')

    const code = get('code').toUpperCase()
    if (code && !/^[A-Z0-9][A-Z0-9_-]*$/.test(code)) fail('code', 'English letters, numbers and dashes only')
    if (seen.has(code)) fail('code', `Repeats row ${seen.get(code)}`)
    else if (code) seen.set(code, row)

    const lesson = byCode.get(get('lesson').toUpperCase())
    if (get('lesson') && !lesson) fail('lesson', 'No lesson has this code')
    if (lesson && get('chapter').toUpperCase() !== lesson.chapter) fail('chapter', `This lesson is in chapter ${lesson.chapter}`)
    if (lesson && get('subject').toUpperCase() !== lesson.subject) fail('subject', `This lesson is in subject ${lesson.subject}`)

    const level = get('level').toLowerCase()
    if (level && level !== 'easy' && level !== 'hard') fail('level', 'easy or hard only')
    const pool = get('pool').toLowerCase() || 'practice'
    if (pool !== 'practice' && pool !== 'full_exam') fail('pool', 'practice, full_exam or empty')
    if (pool === 'practice' && get('topic') === '') fail('topic', 'Empty. Practice questions need a topic')

    const options = [1, 2, 3, 4, 5].map((k) => get(`option_${k}` as 'option_1'))
    const dup = options.findIndex((o, k) => o !== '' && options.indexOf(o) !== k)
    if (dup >= 0) fail(`option_${dup + 1}`, 'Repeated option')
    const answer = Number(get('answer'))
    if (get('answer') && !(Number.isInteger(answer) && answer >= 1 && answer <= 5)) fail('answer', 'A number from 1 to 5')

    const math: [string, string][] = [['stem', get('stem')], ['explanation', get('explanation')], ...options.map((o, k): [string, string] => [`option_${k + 1}`, o])]
    for (const [c, text] of math) {
      try { renderText(text, { strict: true }) } catch (e) { fail(c, 'Formula cannot be displayed: ' + (e as Error).message.replace('KaTeX parse error: ', '').slice(0, 120)) }
    }
    const image = get('image') || null
    if (image && !images.has(image.toLowerCase())) fail('image', `Image ${image} is not in the ZIP`)
    if (errors.length > before) return
    out.push({ code, lesson_id: lesson!.id, topic: get('topic') || null, level: level as Row['level'], pool: pool as Row['pool'], source: get('source'), stem: get('stem'), options, answer, explanation: get('explanation'), image })
  })
  if (out.length === 0 && errors.length === 0) errors.push({ row: 2, column: 'code', message: 'The file has no questions' })
  return { rows: out, errors }
}

const MAX_IMAGE = 5 * 1024 * 1024
/** الصور بس، وبحد أقصى للحجم بعد الفك عشان ملف مضغوط بشكل خبيث */
export function readImages(zip: Uint8Array): Map<string, { data: Uint8Array; type: string }> {
  let total = 0
  const files = unzipSync(zip, {
    filter: (f) => {
      if (!/\.(png|jpe?g|webp)$/i.test(f.name) || f.name.includes('__MACOSX')) return false
      total += f.originalSize
      if (f.originalSize > MAX_IMAGE) throw invalid(`Image ${path.basename(f.name)} is larger than 5MB.`)
      if (total > 300 * 1024 * 1024) throw invalid('All images together are larger than 300MB.')
      return true
    },
  })
  const out = new Map<string, { data: Uint8Array; type: string }>()
  for (const [name, data] of Object.entries(files)) {
    const type = sniff(data)
    if (type && isImage(type)) out.set(path.basename(name).toLowerCase(), { data, type })
  }
  return out
}

type Existing = { id: number; code: string; lesson_id: number; topic: string | null; level: string; pool: string; source: string; stem: string; explanation: string; image_key: string | null; options: string[]; answer: number }
const existing = (db: Sql, codes: string[]) => codes.length === 0 ? Promise.resolve([] as Existing[]) : db<Existing[]>`
  SELECT q.id, q.code, q.lesson_id, t.name AS topic, q.level, q.pool, q.source, q.stem, q.explanation, q.image_key,
    (SELECT json_agg(o.body ORDER BY o.position) FROM question_options o WHERE o.question_id = q.id) AS options,
    (SELECT o.position FROM question_options o WHERE o.question_id = q.id AND o.is_correct) AS answer
  FROM questions q LEFT JOIN topics t ON t.id = q.topic_id WHERE q.retired_at IS NULL AND q.code IN ${db(codes)}`

const sameText = (a: Row, b: Existing) => a.lesson_id === b.lesson_id && a.topic === b.topic && a.level === b.level && a.pool === b.pool && a.source === b.source
  && a.stem === b.stem && a.explanation === b.explanation && a.answer === b.answer && a.options.every((o, i) => o === b.options[i])
// صورة جديدة في الملف = تعديل دايمًا، لأن المحتوى ممكن يكون اتغير بنفس الاسم
const unchanged = (a: Row, b: Existing) => sameText(a, b) && !a.image && !b.image_key

async function readUpload(sheet: Uint8Array, zip: Uint8Array | null) {
  let rows: unknown[][]
  try { rows = (await readSheet(Buffer.from(sheet))) as unknown[][] } catch { throw invalid('This is not a valid Excel file (.xlsx).') }
  if (rows.length > 10_001) throw invalid('10,000 questions per file at most.')
  let images: ReturnType<typeof readImages> = new Map()
  if (zip) {
    try { images = readImages(zip) } catch (e) { throw e instanceof Error && 'code' in e && e.code === 'invalid' ? e : invalid('The image file is not a valid ZIP.') }
  }
  const lessons = await sql<LessonRef[]>`SELECT l.id, l.code, c.code AS chapter, s.code AS subject FROM lessons l JOIN chapters c ON c.id = l.chapter_id JOIN subjects s ON s.id = c.subject_id`
  return { ...parseRows(rows, lessons, new Set(images.keys())), images, lessons }
}

export async function previewImport(file: { name: string; data: Uint8Array }, zip: Uint8Array | null, by: number): Promise<number> {
  const { rows, errors, lessons } = await readUpload(file.data, zip)
  const old = new Map((await existing(sql, rows.map((r) => r.code))).map((q) => [q.code, q]))
  const report: Report = { total: rows.length, added: 0, changed: 0, same: 0, errors: errors.slice(0, 500), lessons: [] }
  const perLesson = new Map<number, { easy: number; hard: number; full: number }>()
  for (const r of rows) {
    const o = old.get(r.code)
    if (!o) report.added++
    else if (unchanged(r, o)) report.same++
    else report.changed++
    const c = perLesson.get(r.lesson_id) ?? { easy: 0, hard: 0, full: 0 }
    c[r.pool === 'full_exam' ? 'full' : r.level]++
    perLesson.set(r.lesson_id, c)
  }
  report.lessons = lessons.filter((l) => perLesson.has(l.id)).map((l) => ({ code: l.code, ...perLesson.get(l.id)! }))
  const key = await save('imports', file.data, 'xlsx')
  const zipKey = zip ? await save('imports', zip, 'zip') : null
  const [i] = await sql<{ id: number }[]>`INSERT INTO question_imports (file_name, storage_key, images_key, report, uploaded_by) VALUES (${file.name}, ${key}, ${zipKey}, ${sql.json(report)}, ${by}) RETURNING id`
  return i.id
}

export const getImport = async (id: number) => (await sql<{ id: number; file_name: string; storage_key: string; images_key: string | null; report: Report; committed_at: Date | null; created_at: Date }[]>`SELECT * FROM question_imports WHERE id = ${id}`)[0]

export async function commitImport(id: number, by: number) {
  const imp = await getImport(id)
  if (!imp) throw notFound()
  const sheet = await load(imp.storage_key)
  const zip = imp.images_key ? await load(imp.images_key) : null
  if (!sheet) throw invalid('The original file is missing. Upload it again.')
  const { rows, errors, images } = await readUpload(sheet, zip)
  if (errors.length) throw invalid('The file has errors. Fix them and upload it again.')
  const keys = new Map<string, string>()
  for (const name of new Set(rows.flatMap((r) => (r.image ? [r.image.toLowerCase()] : [])))) {
    const img = images.get(name)!
    keys.set(name, await save('images', img.data, img.type))
  }
  return tx(async (t) => {
    const [lock] = await t`UPDATE question_imports SET committed_at = now() WHERE id = ${id} AND committed_at IS NULL RETURNING id`
    if (!lock) throw invalid('This file was already approved.')
    await t`SELECT pg_advisory_xact_lock(7003)`
    const old = new Map((await existing(t, rows.map((r) => r.code))).map((q) => [q.code, q]))
    let saved = 0
    for (const r of rows) {
      const o = old.get(r.code)
      if (o && unchanged(r, o)) continue
      await writeQuestion(t, { ...r, image_key: r.image ? keys.get(r.image.toLowerCase())! : null }, id)
      saved++
    }
    await audit(t, by, 'questions.import', 'question_imports', id, { saved })
    return saved
  })
}

export type QuestionInput = Omit<Row, 'image'> & { image_key: string | null }

/** نسخة جديدة دايمًا: القديمة بتتقفل والمحاولات القديمة تفضل عليها */
export async function writeQuestion(t: Sql, q: QuestionInput, importId: number | null) {
  const [old] = await t<{ id: number }[]>`UPDATE questions SET retired_at = now() WHERE code = ${q.code} AND retired_at IS NULL RETURNING id`
  let topicId: number | null = null
  if (q.topic) {
    const [tp] = await t<{ id: number }[]>`INSERT INTO topics (lesson_id, name) VALUES (${q.lesson_id}, ${q.topic}) ON CONFLICT (lesson_id, name) DO UPDATE SET name = excluded.name RETURNING id`
    topicId = tp.id
  }
  const [n] = await t<{ id: number }[]>`INSERT INTO questions (code, version, lesson_id, topic_id, level, pool, source, stem, image_key, explanation, import_id)
    VALUES (${q.code}, (SELECT coalesce(max(version), 0) + 1 FROM questions WHERE code = ${q.code}), ${q.lesson_id}, ${topicId}, ${q.level}, ${q.pool}, ${q.source}, ${q.stem}, ${q.image_key}, ${q.explanation}, ${importId}) RETURNING id`
  await t`INSERT INTO question_options ${t(q.options.map((body, i) => ({ question_id: n.id, position: i + 1, body, is_correct: i + 1 === q.answer })))}`
  // شامل لسه مابدأش وفيه النسخة القديمة: ياخد الجديدة
  if (old && q.pool === 'full_exam') await t`UPDATE full_exam_questions f SET question_id = ${n.id} FROM exams e WHERE f.question_id = ${old.id} AND e.id = f.exam_id AND e.opens_at > now()`
  return n.id
}

export type BankQuestion = Existing & { version: number; lesson: string; lesson_code: string; uses: number }
export async function getQuestion(id: number) {
  const [q] = await sql<BankQuestion[]>`SELECT q.id, q.code, q.version, q.lesson_id, t.name AS topic, q.level, q.pool, q.source, q.stem, q.explanation, q.image_key, l.title AS lesson, l.code AS lesson_code,
      (SELECT json_agg(o.body ORDER BY o.position) FROM question_options o WHERE o.question_id = q.id) AS options,
      (SELECT o.position FROM question_options o WHERE o.question_id = q.id AND o.is_correct) AS answer,
      (SELECT count(*)::int FROM attempt_items i WHERE i.question_id = q.id) AS uses
    FROM questions q JOIN lessons l ON l.id = q.lesson_id LEFT JOIN topics t ON t.id = q.topic_id WHERE q.id = ${id} AND q.retired_at IS NULL`
  if (!q) throw notFound()
  return q
}

export async function reviseQuestion(id: number, input: { stem: string; options: string[]; explanation: string; topic: string | null; level: 'easy' | 'hard' }, by: number) {
  for (const x of [input.stem, input.explanation, ...input.options]) {
    if (!x) throw invalid('No field can be empty.')
    try { renderText(x, { strict: true }) } catch { throw invalid(`A formula cannot be displayed: ${x.slice(0, 60)}`) }
  }
  if (new Set(input.options).size !== 5) throw invalid('An option is repeated.')
  const q = await getQuestion(id)
  if (q.pool === 'practice' && !input.topic) throw invalid('Enter the topic.')
  return tx(async (t) => {
    const newId = await writeQuestion(t, { ...input, code: q.code, lesson_id: q.lesson_id, pool: q.pool as Row['pool'], source: q.source, answer: q.answer, image_key: q.image_key }, null)
    await audit(t, by, 'question.revise', 'questions', newId, { code: q.code })
    return newId
  })
}

export const retireQuestion = (id: number, by: number) => tx(async (t) => {
  const [used] = await t`SELECT 1 FROM full_exam_questions f JOIN exams e ON e.id = f.exam_id WHERE f.question_id = ${id} AND e.closes_at > now()`
  if (used) throw invalid('This question is in an upcoming full mock. Generate that paper again first.')
  await t`UPDATE questions SET retired_at = now() WHERE id = ${id}`
  await audit(t, by, 'question.retire', 'questions', id)
})

export const searchQuestions = (f: { q?: string; lessonId?: number; pool?: string }, limit = 50, offset = 0) => {
  const like = f.q ? '%' + f.q.replace(/[\\%_]/g, '\\$&') + '%' : null
  return sql<{ id: number; code: string; stem: string; level: string; pool: string; lesson: string; topic: string | null; total: number }[]>`
    SELECT count(*) OVER ()::int AS total, q.id, q.code, q.stem, q.level, q.pool, l.title AS lesson, t.name AS topic FROM questions q JOIN lessons l ON l.id = q.lesson_id LEFT JOIN topics t ON t.id = q.topic_id
    WHERE q.retired_at IS NULL ${like ? sql`AND (q.code ILIKE ${like} OR q.stem ILIKE ${like})` : sql``} ${f.lessonId ? sql`AND q.lesson_id = ${f.lessonId}` : sql``}
      ${f.pool ? sql`AND q.pool = ${f.pool}` : sql``} ORDER BY q.code LIMIT ${limit} OFFSET ${offset}`
}

/** المستهدف لكل درس: 15 سهل و30 صعب (البسيط والصعب ومحاولة تانية نصها جديد) */
export const TARGET = { easy: 15, hard: 30 }
export const lessonCoverage = () => sql<{ id: number; code: string; title: string; subject: string; easy: number; hard: number; full: number; next: Date | null }[]>`
  SELECT l.id, l.code, l.title, s.name AS subject,
    count(q.id) FILTER (WHERE q.pool = 'practice' AND q.level = 'easy')::int AS easy, count(q.id) FILTER (WHERE q.pool = 'practice' AND q.level = 'hard')::int AS hard,
    count(q.id) FILTER (WHERE q.pool = 'full_exam')::int AS full,
    (SELECT min(cs.scheduled_start) FROM class_sessions cs WHERE cs.lesson_id = l.id AND cs.status IN ('scheduled', 'live')) AS next
  FROM lessons l JOIN chapters c ON c.id = l.chapter_id JOIN subjects s ON s.id = c.subject_id LEFT JOIN questions q ON q.lesson_id = l.id AND q.retired_at IS NULL
  GROUP BY l.id, s.id, c.id ORDER BY s.sort, c.sort, l.sort`

export async function template(): Promise<Buffer> {
  const [l] = await sql<LessonRef[]>`SELECT l.id, l.code, c.code AS chapter, s.code AS subject FROM lessons l JOIN chapters c ON c.id = l.chapter_id JOIN subjects s ON s.id = c.subject_id ORDER BY l.id LIMIT 1`
  const sample = ['BIO-0001', l?.subject ?? 'BIO', l?.chapter ?? 'BIO-01', l?.code ?? 'BIO-01-01', 'Cell membrane', 'easy', 'practice', 'IMAT 2022',
    'What is the value of $x^2$ when $x = 3$?', '9', '6', '3', '12', '$\\frac{1}{9}$', '1', 'Because $3^2 = 9$. Chemistry looks like $\\ce{H2SO4}$.', '']
  return toExcel([[...COLUMNS], sample])
}

export function toExcel(rows: (string | number)[][]): Promise<Buffer> {
  return writeExcelFile(rows.map((r, i) => r.map((value) => ({ value, type: typeof value === 'number' ? Number : String, ...(i === 0 ? { fontWeight: 'bold' as const } : {}) }))) as never).toBuffer() as Promise<Buffer>
}
