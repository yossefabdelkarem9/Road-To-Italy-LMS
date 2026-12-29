import { expect, test } from '@playwright/test'
import { as, db, DESKTOP, noOverflow, PHONE, shot, signIn, WHO } from './helpers'

const id = async (q: string) => (await db.unsafe(q))[0].id as number
const PAGES = async (): Promise<Record<string, [string, string][]>> => {
  const lesson = await id(`SELECT id FROM lessons WHERE code = 'BIO-01-01'`)
  const rec = await id(`SELECT id FROM class_sessions WHERE recording_status = 'ready' ORDER BY id LIMIT 1`)
  const live = await id(`SELECT id FROM class_sessions WHERE status = 'live'`)
  const soon = await id(`SELECT id FROM class_sessions WHERE status = 'scheduled' ORDER BY id LIMIT 1`)
  const ahmed = await id(`SELECT id FROM users WHERE full_name = 'Ahmed Mohamed'`)
  const result = await id(`SELECT id FROM attempts WHERE student_id = ${ahmed} AND number = 2 LIMIT 1`)
  const ticket = await id(`SELECT id FROM tickets WHERE user_id = ${ahmed}`), full = await id(`SELECT id FROM exams WHERE title = 'Full mock 1'`)
  return {
    ahmed: [['home', '/learn'], ['practice', '/practice'], ['subjects', '/subjects'], ['subject', '/subjects/BIO'], ['lesson', `/lessons/${lesson}`], ['session-recorded', `/sessions/${rec}`], ['session-live', `/sessions/${live}`], ['session-soon', `/sessions/${soon}`],
      ['exams', '/exams'], ['progress', '/progress'], ['account', '/account'], ['result', `/attempts/${result}/result`], ['calendar', '/calendar'], ['notes', '/notes'], ['announcements', '/announcements'], ['notifications', '/notifications'], ['plan', '/plan'], ['exams-soon', '/exams?tab=soon'], ['exams-results', '/exams?tab=results'], ['progress-study', '/progress?tab=study'], ['progress-scores', '/progress?tab=scores'],
      ['account-teachers', '/account?tab=teachers'], ['account-devices', '/account?tab=devices'], ['account-security', '/account?tab=security'], ['help', '/help'], ['help-search', '/help?q=recording'], ['help-article', '/help/lesson-steps'], ['support', '/support'], ['ticket', `/support/${ticket}`]],
    mona: [['home', '/teacher'], ['questions', '/teacher/questions'], ['courses', '/teacher/courses'], ['calendar', '/teacher/calendar'], ['announcements', '/teacher/announcements'], ['profile', '/teacher/profile'], ['sessions', '/teacher/sessions'], ['session', `/teacher/sessions/${rec}`], ['students', '/teacher/students'], ['student', `/teacher/students/${ahmed}`], ['hard', '/teacher/hard-questions'], ['times', '/teacher/response-times'],
      ['question', `/teacher/questions/${await id('SELECT id FROM qa_questions ORDER BY id LIMIT 1')}`], ['notifications', '/notifications'], ['student-scores', `/teacher/students/${ahmed}?tab=scores`], ['student-activity', `/teacher/students/${ahmed}?tab=activity`], ['sessions-past', '/teacher/sessions?tab=past'], ['help', '/help'], ['help-article', '/help/teacher-tracking'], ['support', '/support']],
    owner: [['home', '/staff'], ['actions', '/staff/actions'], ['calendar', '/staff/calendar'], ['announcements', '/staff/announcements'], ['reviews', '/staff/reviews'], ['activity', '/staff/activity'], ['profile', '/staff/profile'], ['students', '/staff/students'], ['student', `/staff/students/${ahmed}`], ['pending', `/staff/students/${await id(`SELECT id FROM users WHERE full_name = 'Habiba Walid'`)}`], ['sessions', '/staff/sessions'], ['session-live', `/staff/sessions/${live}`], ['session-ended', `/staff/sessions/${rec}`], ['session-soon', `/staff/sessions/${soon}`],
      ['curriculum', '/staff/curriculum'], ['subject', `/staff/curriculum/${await id(`SELECT id FROM subjects WHERE code = 'BIO'`)}`], ['questions', '/staff/questions'], ['question', `/staff/questions/${await id('SELECT id FROM questions ORDER BY id LIMIT 1')}`], ['import', '/staff/questions/import'],
      ['exams', '/staff/exams'], ['exam-full', `/staff/exams/${await id(`SELECT id FROM exams WHERE title = 'Full mock 1'`)}`], ['exam-draft', `/staff/exams/${await id(`SELECT id FROM exams WHERE title = 'Full mock 2'`)}`], ['reports', '/staff/reports'], ['parents', '/staff/parents'], ['statements', '/staff/statements'], ['team', '/staff/team'], ['settings', '/staff/settings'], ['notifications', '/notifications'],
      ['tracking', '/staff/tracking'], ['tracking-risk', '/staff/tracking?tab=risk'], ['support', '/staff/support'], ['support-closed', '/staff/support?tab=closed'], ['ticket', `/staff/support/${ticket}`], ...['scores', 'activity', 'payments', 'account'].map((t): [string, string] => [`student-${t}`, `/staff/students/${ahmed}?tab=${t}`]),
      ...['chapters', 'lessons', 'daily', 'schedule'].map((t): [string, string] => [`exams-${t}`, `/staff/exams?tab=${t}`]), ...['missing', 'paper'].map((t): [string, string] => [`exam-${t}`, `/staff/exams/${full}?tab=${t}`]), ...['quizzes', 'attendance', 'payments', 'replies'].map((t): [string, string] => [`reports-${t}`, `/staff/reports?tab=${t}`]),
      ...['exams', 'contact', 'new'].map((t): [string, string] => [`settings-${t}`, `/staff/settings?tab=${t}`]), ['coverage', '/staff/questions?tab=coverage'], ['questions-2', '/staff/questions?page=2'], ['sessions-past', '/staff/sessions?tab=past'], ['help', '/help'], ['help-article', '/help/staff-tracking']],
  }
}

for (const who of ['ahmed', 'mona', 'owner'] as const)
  for (const [size, viewport] of [['mobile', PHONE], ['desktop', DESKTOP]] as const)
    test(`every page of ${who} opens cleanly (${size})`, async ({ browser }) => {
      const page = await as(browser, WHO[who], viewport)
      const problems: string[] = []
      page.on('pageerror', (e) => problems.push(`${page.url()} ${e.message}`))
      // مشغل يوتيوب مالوش نت هنا، فأخطاؤه مش محسوبة
      page.on('console', (m) => { if (m.type() === 'error' && !/youtube|ERR_|Failed to load resource/.test(m.text())) problems.push(`${page.url()} ${m.text()}`) })
      page.on('response', (r) => { if (r.url().includes('localhost') && r.status() >= 400) problems.push(`${r.status()} ${r.url()}`) })
      for (const [name, path] of (await PAGES())[who]) {
        await page.goto(path)
        await expect(page).toHaveURL(new RegExp(path.replace(/[?]/g, '\\?') + '$'))
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
        await noOverflow(page)
        await shot(page, `${who}-${name}-${size}`)
      }
      expect(problems).toEqual([])
    })

test('logged out: everything returns to the login page', async ({ page }) => {
  for (const p of ['/learn', '/practice', '/subjects', '/teacher', '/staff', '/staff/students', '/notifications', '/attempts/1']) {
    await page.goto(p)
    await expect(page).toHaveURL(/\/login$/)
  }
  for (const p of ['/api/files/1', '/api/attempts/1']) expect((await page.request.get(p)).status()).toBe(401)
  expect((await page.request.get('/api/images/images/x.png')).status()).toBe(404)
  await page.setViewportSize(PHONE)
  for (const [n, p] of [['login', '/login'], ['register', '/register']]) { await page.goto(p); await noOverflow(page); await shot(page, `${n}-mobile`) }
  await page.setViewportSize(DESKTOP)
  await page.goto('/login'); await shot(page, 'login-desktop')
})

test('visitor: the price is not shown, or sent to the browser', async ({ page }) => {
  for (const p of ['/', '/courses/BIO', '/register', '/login']) {
    await page.goto(p)
    expect(await page.content()).not.toMatch(/EGP|12,000|1200000|price_piastres/)
  }
})

test('visitor: home with courses, each course page, and an interactive question', async ({ page }) => {
  const problems: string[] = []
  page.on('pageerror', (e) => problems.push(e.message))
  for (const [size, viewport] of [['mobile', PHONE], ['desktop', DESKTOP]] as const) {
    await page.setViewportSize(viewport)
    await page.goto('/'); await noOverflow(page); await shot(page, `landing-${size}`)
    await page.goto('/courses/BIO'); await noOverflow(page); await shot(page, `course-${size}`)
  }
  await page.goto('/')
  const quiz = page.getByRole('region', { name: 'Try IMAT questions' })
  for (const [pick, next] of [[1, 'Next question'], [0, 'Next question'], [2, 'See your score']] as const) {
    await quiz.getByRole('group').getByRole('button').nth(pick).click()
    await quiz.getByRole('button', { name: next }).click()
  }
  // 2×1.5 − 0.4
  await expect(quiz.getByText('2.6', { exact: true })).toBeVisible()
  const subjects = await db`SELECT code, name FROM subjects`
  await expect(page.locator('#courses li')).toHaveCount(subjects.length)
  await page.locator('#courses').getByRole('link', { name: /Biology/ }).click()
  await expect(page).toHaveURL(/courses\/BIO$/)
  await expect(page.getByText('Mitosis')).toBeVisible()
  // محتوى الكورس عناوين بس: مفيش لينك لدرس أو ملف أو حصة
  expect(await page.content()).not.toMatch(/\/lessons\/|\/api\/files|youtu/)
  await page.getByRole('main').getByRole('link', { name: 'Create an account' }).click()
  await expect(page).toHaveURL(/register$/)
  expect((await page.goto('/courses/NOPE'))!.status()).toBe(404)
  expect(problems).toEqual([])
})

test('each role is blocked from the others’ pages', async ({ browser }) => {
  const student = await as(browser, WHO.ahmed)
  const teacher = await as(browser, WHO.mona)
  for (const p of ['/staff', '/staff/students', '/staff/settings', '/teacher']) { await student.goto(p); await expect(student).toHaveURL(/\/learn$/) }
  for (const p of ['/staff', '/staff/team', '/']) { await teacher.goto(p); await expect(teacher).toHaveURL(/\/teacher$/) }
  // إجابات طالب تاني، ونتيجته، وملفات الفريق
  const [other] = await db`SELECT a.id FROM attempts a JOIN users u ON u.id = a.student_id WHERE u.full_name = 'Mariam Khaled' LIMIT 1`
  expect((await student.request.get(`/api/attempts/${other.id}`)).status()).toBe(404)
  expect((await student.goto(`/attempts/${other.id}/result`))!.status()).toBe(404)
  await student.goto('/')
  expect((await student.request.get('/api/staff/statements/1')).status()).toBe(404)
  const template = await student.request.get('/api/staff/template', { maxRedirects: 0 })
  expect(template.status()).toBe(307)
  // مدرس الكيميا مش بيشوف حصص الأحياء ولا طلبتها
  const hany = await as(browser, WHO.hany)
  const [bio] = await db`SELECT id FROM class_sessions WHERE lesson_id = (SELECT id FROM lessons WHERE code = 'BIO-01-01') LIMIT 1`
  expect((await hany.goto(`/teacher/sessions/${bio.id}`))!.status()).toBe(404)
  // POST من موقع تاني مرفوض
  const res = await student.request.post(`/api/sessions/${bio.id}/heartbeat`, { headers: { origin: 'https://evil.example' } })
  expect(res.status()).toBe(404)
})

test('a blocked account only sees the reason', async ({ browser }) => {
  for (const [who, title] of [['habiba', 'Your account is waiting for activation'], ['ziad', 'Your account is paused until the payment is recorded'], ['farida', 'Your account is suspended']] as const) {
    const page = await as(browser, WHO[who], PHONE)
    for (const p of ['/', '/subjects', '/exams', '/progress']) { await page.goto(p); await expect(page).toHaveURL(/\/waiting$/) }
    await expect(page.getByRole('heading', { name: title })).toBeVisible()
    await shot(page, `waiting-${who}`)
    const [e] = await db`SELECT id FROM exams WHERE kind = 'simple' LIMIT 1`
    expect((await page.request.post(`/api/exams/${e.id}/attempts`)).status()).toBe(403)
    const [f] = await db`SELECT id FROM study_files LIMIT 1`
    expect((await page.request.get(`/api/files/${f.id}`)).status()).toBe(403)
  }
})

test('a wrong password, and it stops after 5 tries', async ({ page }) => {
  for (let i = 0; i < 5; i++) { await signIn(page, WHO.omar, 'wrong-pass'); await expect(page.getByText('Wrong login details or password.')).toBeVisible() }
  // الرقم بيفضل مكتوب بعد الخطأ
  await expect(page.getByLabel('Mobile number')).toHaveValue(WHO.omar)
  await signIn(page, WHO.omar)
  await expect(page.getByText('Too many wrong attempts')).toBeVisible()
  await db`DELETE FROM login_failures`
})
