import { expect, test, type Locator, type Page } from '@playwright/test'
import { accept, as, db, noOverflow, PASSWORD, PHONE, section, shot, signIn, WHO } from './helpers'
import { png } from './png'

const attemptId = (page: Page) => Number(page.url().match(/attempts\/(\d+)/)![1])
const rightIds = async (id: number) => (await db`SELECT o.id FROM attempt_items i JOIN question_options o ON o.question_id = i.question_id AND o.is_correct WHERE i.attempt_id = ${id} ORDER BY i.position`).map((r) => r.id as number)
const order = async (id: number) => (await db`SELECT to_json(option_order) AS o FROM attempt_items WHERE attempt_id = ${id} ORDER BY position`).map((r) => r.o as number[])
const options = (page: Page) => page.getByRole('group', { name: 'الاختيارات' }).locator('button:not([aria-label])')
/** زرار البداية بيفتح التعليمات الأول، والعداد مش بيبدأ غير بعد التأكيد */
const begin = async (scope: Page | Locator, name = 'ابدأ الامتحان') => { await scope.getByRole('button', { name }).click(); await scope.getByRole('button', { name: 'ابدأ دلوقتي' }).click() }
const finishButton = (page: Page) => page.getByRole('button', { name: /^(كل الأسئلة|إنهاء وتسليم)$/ }).filter({ visible: true })

/** بيحل من الشاشة: أول right سؤال صح، والباقي غلط */
async function solve(page: Page, right: number, answered = Infinity) {
  await page.waitForURL(/attempts\/\d+$/)
  const id = attemptId(page)
  const [ids, ord] = [await rightIds(id), await order(id)]
  for (let i = 0; i < ids.length && i < answered; i++) {
    if (i) await page.getByRole('button', { name: 'التالي' }).click()
    const pos = ord[i].indexOf(ids[i])
    await options(page).nth(i < right ? pos : (pos + 1) % 5).click()
  }
  await expect(page.getByText('كل إجاباتك محفوظة')).toBeVisible()
  return id
}
async function submit(page: Page) {
  await finishButton(page).click()
  await page.getByRole('button', { name: 'سلّم الامتحان' }).click()
  await page.waitForURL(/result$/)
}

test('رحلة درس كاملة: بسيط، محاولة تانية، ملف، صعب، تراكمي', async ({ browser }) => {
  const page = await as(browser, WHO.ahmed, PHONE)
  accept(page)
  await page.goto('/')
  await page.getByRole('link', { name: /الانقسام المتساوي/ }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'الانقسام المتساوي' })).toBeVisible()
  await expect(page.getByText('بيفتح بعد الامتحان البسيط')).toBeVisible()
  const [file] = await db`SELECT f.id FROM study_files f JOIN lessons l ON l.id = f.lesson_id WHERE l.code = 'BIO-01-02'`
  const [hard] = await db`SELECT e.id FROM exams e JOIN lessons l ON l.id = e.lesson_id WHERE l.code = 'BIO-01-02' AND e.kind = 'hard'`
  // الملف والصعب مقفولين فعلًا على السيرفر، مش في الشكل بس
  expect((await page.request.get(`/api/files/${file.id}`)).status()).toBe(409)
  expect((await page.request.post(`/api/exams/${hard.id}/attempts`)).status()).toBe(409)

  await begin(page)
  await page.waitForURL(/attempts/)
  const raw = await (await page.request.get(`/api/attempts/${attemptId(page)}`)).text()
  expect(raw).not.toMatch(/is_correct|explanation|source|بيانات تجريبية/)
  await shot(page, 'runner-mobile')
  await noOverflow(page)
  await solve(page, 6, 9)
  await finishButton(page).click()
  await expect(page.getByText(/لسه 1 من غير إجابة/)).toBeVisible()
  await shot(page, 'runner-map-mobile')
  await page.getByRole('button', { name: 'سلّم الامتحان' }).click()
  await page.waitForURL(/result$/)
  // 6×1.5 − 3×0.4 = 7.8
  await expect(page.getByText(/^\u2066?7\.8\u2069?$/)).toBeVisible()
  await expect(page.getByText('الشرح', { exact: true })).toHaveCount(0)
  await expect(page.getByText('الصح', { exact: true })).toHaveCount(0)
  await shot(page, 'result-hidden-mobile')

  await begin(page, 'ابدأ المحاولة التانية')
  await page.waitForURL(/attempts\/\d+$/)
  await solve(page, 10)
  await submit(page)
  await expect(page.getByText('الشرح', { exact: true })).toHaveCount(10)
  await page.getByRole('link', { name: 'رجوع للدرس' }).click()

  await page.getByRole('button', { name: 'ذاكرت الملف' }).click()
  await expect(page.getByText('افتح الملف وذاكره الأول.')).toBeVisible()
  const res = await page.request.get(`/api/files/${file.id}`)
  expect(res.headers()['content-type']).toBe('application/pdf')
  await page.getByRole('button', { name: 'ذاكرت الملف' }).click()
  await begin(page)
  await page.waitForURL(/attempts/)
  await solve(page, 15)
  await submit(page)
  await page.getByRole('button', { name: 'وريني الإجابات بدالها' }).click()
  await expect(page.getByText('الشرح', { exact: true })).toHaveCount(20)
  expect((await page.request.post(`/api/exams/${hard.id}/attempts`)).status()).toBe(409)

  await page.getByRole('link', { name: 'رجوع للدرس' }).click()
  await begin(page)
  await page.waitForURL(/attempts/)
  const cumulative = await solve(page, 20)
  await submit(page)
  // التراكمي من الحصة دي واللي قبلها في نفس المادة
  const from = await db`SELECT DISTINCT l.code FROM attempt_items i JOIN questions q ON q.id = i.question_id JOIN lessons l ON l.id = q.lesson_id WHERE attempt_id = ${cumulative} ORDER BY 1`
  expect(from.map((r) => r.code)).toEqual(['BIO-01-01', 'BIO-01-02'])
  await expect(page.getByText(/30 .*\(100%\)|100%/).first()).toBeVisible()
})

test('النت بيقطع: الإجابات بتتحفظ وتتبعت، والصفحة بتتقفل وترجع', async ({ browser }) => {
  const page = await as(browser, WHO.mariam, PHONE)
  accept(page)
  const [l] = await db`SELECT id FROM lessons WHERE code = 'LOGIC-01-01'`
  await page.goto(`/lessons/${l.id}`)
  await begin(page)
  await page.waitForURL(/attempts\/\d+$/)
  const id = attemptId(page)
  const ord = await order(id)
  const saved = async () => (await db`SELECT count(*)::int AS n FROM attempt_items WHERE attempt_id = ${id} AND chosen_option_id IS NOT NULL`)[0].n
  await options(page).nth(0).click()
  await expect.poll(saved).toBe(1)
  await page.context().setOffline(true)
  await page.getByRole('button', { name: 'التالي' }).click()
  await options(page).nth(2).click()
  await page.getByRole('button', { name: 'التالي' }).click()
  await options(page).nth(3).click()
  await expect(page.getByText('مفيش نت. كمّل')).toBeVisible()
  await shot(page, 'runner-offline-mobile')
  // التسليم من غير نت مش بيضيع حاجة
  await finishButton(page).click()
  await page.getByRole('button', { name: 'سلّم الامتحان' }).click()
  await expect(page.getByText('مقدرناش نسلم دلوقتي').first()).toBeVisible()
  expect(await saved()).toBe(1)
  await page.context().setOffline(false)
  await expect.poll(saved, { timeout: 15_000 }).toBe(3)
  await page.reload()
  await finishButton(page).click()
  await page.getByRole('button', { name: /سؤال 3،/ }).click()
  await expect(options(page).nth(3)).toHaveAttribute('aria-pressed', 'true')
  expect((await db`SELECT chosen_option_id AS c FROM attempt_items WHERE attempt_id = ${id} AND position = 3`)[0].c).toBe(ord[2][3])
  // إلغاء الاختيار
  await options(page).nth(3).click()
  await expect.poll(saved).toBe(2)
  await submitAndCheck(page)
})
async function submitAndCheck(page: Page) { await submit(page); await expect(page.getByRole('button', { name: 'ابدأ المحاولة التانية' })).toBeVisible() }

test('الوقت بيخلص: بيتسلم لوحده، والمقفول مش بيقبل إجابات', async ({ browser }) => {
  const page = await as(browser, WHO.mariam)
  accept(page)
  const [l] = await db`SELECT id FROM lessons WHERE code = 'PHYM-01-01'`
  await page.goto(`/lessons/${l.id}`)
  await begin(page)
  await page.waitForURL(/attempts\/\d+$/)
  const id = attemptId(page)
  await options(page).nth(1).click()
  await expect(page.getByText('كل إجاباتك محفوظة')).toBeVisible()
  await db`UPDATE attempts SET deadline_at = now() + interval '4 seconds' WHERE id = ${id}`
  await page.reload()
  await page.waitForURL(/result$/, { timeout: 20_000 })
  await expect(page.getByText('الوقت خلص')).toBeVisible()
  const res = await page.request.put(`/api/attempts/${id}/answers`, { data: { answers: [{ position: 2, optionId: null, seq: 99 }] } })
  expect(res.status()).toBe(409)
  expect((await page.request.put(`/api/attempts/${id}/answers`, { data: { nope: 1 } })).status()).toBe(400)
})

test('الشامل: 60 سؤال بتوزيع IMAT، محاولة واحدة، والإجابات مستخبية', async ({ browser }) => {
  const page = await as(browser, WHO.mariam)
  accept(page)
  await page.goto('/exams')
  await begin(page.locator('li').filter({ hasText: 'الشامل 1' }).filter({ has: page.getByRole('button') }).last())
  await page.waitForURL(/attempts\/\d+$/)
  const id = attemptId(page)
  const split = await db`SELECT s.section, count(*)::int AS n FROM attempt_items i JOIN questions q ON q.id = i.question_id JOIN lessons l ON l.id = q.lesson_id JOIN chapters c ON c.id = l.chapter_id JOIN subjects s ON s.id = c.subject_id WHERE attempt_id = ${id} GROUP BY 1`
  expect(Object.fromEntries(split.map((r) => [r.section, r.n]))).toEqual({ reading: 4, logic: 5, biology: 23, chemistry: 15, physics_math: 13 })
  await shot(page, 'runner-full-desktop')
  await solve(page, 45, 55)
  await submit(page)
  await expect(page.getByText(/^\u2066?63\.5\u2069?$/)).toBeVisible()
  await expect(page.getByText('بعد ما كل الطلبة يخلصوا')).toBeVisible()
  await expect(page.getByText('الشرح', { exact: true })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'ابدأ المحاولة التانية' })).toHaveCount(0)
  await page.goto('/progress'); await expect(page.getByText('الشامل 1')).toBeVisible()
})

test('التسجيل بالعلامة المائية، وسؤال بصورة، والتنبيهات', async ({ browser }) => {
  const page = await as(browser, WHO.ahmed, PHONE)
  const [s] = await db`SELECT id FROM class_sessions WHERE recording_status = 'ready' ORDER BY id LIMIT 1`
  await page.goto(`/sessions/${s.id}`)
  await page.getByRole('button', { name: 'شغّل التسجيل' }).click()
  await expect(page.locator('.watermark')).toHaveText('أحمد محمد +201000000051')
  await page.getByLabel(/^سؤالك/).fill('إيه وظيفة الـ ribosome؟')
  await page.getByLabel(/^صورة/).setInputFiles({ name: 'q.png', mimeType: 'image/png', buffer: png() })
  await page.getByRole('button', { name: 'ابعت السؤال' }).click()
  await expect(page.getByText('سؤالك وصل للمدرس')).toBeVisible()
  const item = page.locator('li').filter({ hasText: 'ribosome' })
  await expect(item.getByRole('img')).toBeVisible()
  expect(await item.getByRole('img').evaluate((i: HTMLImageElement) => i.naturalWidth)).toBe(60)
  await page.getByLabel(/^صورة/).setInputFiles({ name: 'q.png', mimeType: 'image/png', buffer: Buffer.from('not an image') })
  await page.getByRole('button', { name: 'ابعت السؤال' }).click()
  await expect(page.getByText('الصورة لازم تكون PNG')).toBeVisible()
  // طالب تاني بيشوف السؤال من غير اسم صاحبه
  const other = await as(browser, WHO.mariam)
  await other.goto(`/sessions/${s.id}`)
  await expect(other.getByText('ribosome')).toBeVisible()
  expect(await other.content()).not.toContain('أحمد')
  await page.goto('/notifications')
  await page.getByRole('button', { name: 'علّم الكل مقروء' }).click()
  await expect(page.getByRole('button', { name: 'علّم الكل مقروء' })).toHaveCount(0)
})

test('اللايف: بيتعرض، والحضور بيتسجل', async ({ browser }) => {
  const page = await as(browser, WHO.ahmed)
  const [s] = await db`SELECT id FROM class_sessions WHERE status = 'live'`
  await page.goto('/')
  await page.getByText('ادخل الحصة').click()
  await expect(page.locator('iframe')).toHaveAttribute('src', /youtube-nocookie.com\/embed\/jNQXAC9IVRw/)
  await expect.poll(async () => (await db`SELECT count(*)::int AS n FROM attendance WHERE session_id = ${s.id}`)[0].n).toBe(1)
})

test('حد الجهازين: التالت مرفوض، ولما الفريق يمسح جهاز بيدخل', async ({ browser }) => {
  const open = async () => { const c = await browser.newContext(); const p = await c.newPage(); await signIn(p, WHO.youssef); return p }
  const inside = async () => { const p = await open(); await expect(p.getByRole('heading', { name: 'أهلًا يوسف' })).toBeVisible(); return p }
  const a = await inside()
  await inside()
  const c = await open()
  await expect(c.getByText('حسابك شغال على جهازين بالفعل')).toBeVisible()
  const staff = await as(browser, WHO.staff)
  accept(staff)
  const [u] = await db`SELECT id FROM users WHERE full_name = 'يوسف إبراهيم'`
  await staff.goto(`/staff/students/${u.id}`)
  await section(staff, 'الأجهزة').getByRole('button', { name: 'امسح الجهاز' }).first().click()
  await expect(section(staff, 'الأجهزة').getByRole('button', { name: 'امسح الجهاز' })).toHaveCount(1)
  await a.goto('/learn'); await expect(a).toHaveURL(/login/)
  await signIn(c, WHO.youssef, PASSWORD)
  await expect(c.getByRole('heading', { name: 'أهلًا يوسف' })).toBeVisible()
  // خروج ودخول من نفس الجهاز مش بيستهلك جهاز جديد
  await c.getByRole('button', { name: 'خروج' }).click()
  await expect(c).toHaveURL(/login/)
  await signIn(c, WHO.youssef)
  await expect(c.getByRole('heading', { name: 'أهلًا يوسف' })).toBeVisible()
})

test('أدوات الامتحان: الكيبورد والعلامة والاستبعاد بيفضلوا بعد التحديث', async ({ browser }) => {
  const page = await as(browser, WHO.salma)
  // أي درس اتشرح وسلمى لسه مادخلتش امتحانه
  const [l] = await db`SELECT e.lesson_id AS id FROM exams e WHERE e.kind = 'simple' AND EXISTS (SELECT 1 FROM class_sessions c WHERE c.lesson_id = e.lesson_id AND c.status = 'ended')
    AND NOT EXISTS (SELECT 1 FROM attempts a JOIN users u ON u.id = a.student_id WHERE a.exam_id = e.id AND u.full_name LIKE 'سلمى%') ORDER BY e.id LIMIT 1`
  await page.goto(`/lessons/${l.id}`)
  await page.getByRole('button', { name: 'ابدأ الامتحان' }).click()
  // «مش دلوقتي» مابتبدأش محاولة
  await page.getByRole('button', { name: 'مش دلوقتي' }).click()
  await expect(page).toHaveURL(/lessons/)
  await begin(page)
  await page.waitForURL(/attempts\/\d+$/)
  const id = attemptId(page)
  const ord = await order(id)
  await expect(page.getByText('كل إجاباتك محفوظة')).toBeVisible()
  await page.keyboard.press('b')
  await expect(options(page).nth(1)).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'استبعد C' }).click()
  await page.keyboard.press('f')
  await page.keyboard.press('ArrowLeft')
  await expect(page.getByRole('heading', { name: /سؤال 2/ })).toBeVisible()
  await page.keyboard.press('3')
  await expect.poll(async () => (await db`SELECT chosen_option_id AS c FROM attempt_items WHERE attempt_id = ${id} ORDER BY position LIMIT 2`).map((r) => r.c)).toEqual([ord[0][1], ord[1][2]])
  await page.reload()
  await expect(page.getByRole('button', { name: 'هتراجعه' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'استبعد C' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('button', { name: /سؤال 1، متجاوب، عليه علامة/ }).first()).toBeVisible()
  await shot(page, 'runner-tools-desktop')
  await submit(page)
})

test('التدريب: من الأسئلة اللي إجاباتها ظهرت بس، وبيصحح فورًا', async ({ browser }) => {
  const page = await as(browser, WHO.ahmed)
  await page.goto('/practice'); await noOverflow(page); await shot(page, 'practice-desktop')
  await page.getByRole('link', { name: 'كل الأسئلة' }).first().click()
  await expect(options(page)).toHaveCount(5)
  await options(page).first().click()
  await expect(page.getByText(/^إجابتك (صح|غلط)$/)).toBeVisible()
  await shot(page, 'practice-answer-desktop')
  for (let i = 1; await page.getByRole('button', { name: 'السؤال اللي بعده' }).count(); i++) {
    await page.getByRole('button', { name: 'السؤال اللي بعده' }).click()
    await expect(page.getByRole('heading', { name: new RegExp(`سؤال ${i + 1} `) })).toBeVisible()
    await options(page).first().click()
  }
  await page.getByRole('button', { name: 'شوف النتيجة' }).click()
  await expect(page.getByRole('heading', { name: 'خلصت التدريب' })).toBeVisible()
  await shot(page, 'practice-end-desktop')
})
