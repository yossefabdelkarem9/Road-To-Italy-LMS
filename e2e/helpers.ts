import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { expect, type Browser, type BrowserContext, type Locator, type Page } from '@playwright/test'
import postgres from 'postgres'
import { DB, STATES } from './env'

export const db = postgres(DB, { max: 2, types: { bigint: { to: 20, from: [20], parse: Number, serialize: String } } })
export const WHO = { owner: '01000000001', staff: '01000000002', mona: '01000000011', karim: '01000000012', hany: '01000000013', galal: '01000000017', ahmed: '01000000051', mariam: '01000000052', youssef: '01000000053', salma: '01000000054', omar: '01000000055', habiba: '01000000056', ziad: '01000000057', farida: '01000000058' }
export const PASSWORD = 'imat1234'
export const PHONE = { width: 360, height: 740 }
export const DESKTOP = { width: 1280, height: 860 }

type State = Awaited<ReturnType<BrowserContext['storageState']>>
// في ملف عشان لو اختبار وقع وPlaywright بدأ عملية جديدة، مانستهلكش جهاز زيادة. prepare.ts بيمسحه
const states = new Map<string, State>(existsSync(STATES) ? Object.entries(JSON.parse(readFileSync(STATES, 'utf8'))) : [])

export async function signIn(page: Page, phone: string, password = PASSWORD) {
  await page.goto('/login')
  await page.getByLabel('Email or mobile number').fill(phone)
  await page.getByLabel('Password').fill(password)
  await page.getByRole('button', { name: 'Log in' }).click()
}
/** صفحة لمستخدم داخل. نفس الجهاز كل مرة، عشان حد الجهازين */
export async function as(browser: Browser, phone: string, viewport = DESKTOP): Promise<Page> {
  const known = states.get(phone)
  const context = await browser.newContext({ viewport, storageState: known })
  const page = await context.newPage()
  if (!known) {
    await signIn(page, phone)
    await page.waitForURL((u) => u.pathname !== '/login')
    states.set(phone, await context.storageState())
    writeFileSync(STATES, JSON.stringify(Object.fromEntries(states)))
  }
  return page
}
export const section = (page: Page, title: string | RegExp): Locator => page.locator('section').filter({ has: page.getByRole('heading', { name: title }) }).last()
/** بيوافق على رسالة التأكيد */
export const accept = (page: Page) => page.on('dialog', (d) => d.accept())
export async function shot(page: Page, name: string) {
  if (!process.env.SHOTS) return
  mkdirSync(process.env.SHOTS, { recursive: true })
  await page.screenshot({ path: `${process.env.SHOTS}/${name}.png`, fullPage: true })
}
export async function noOverflow(page: Page) {
  const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(extra, `Page ${page.url()} is wider than the screen`).toBeLessThanOrEqual(0)
}
export const cairoInput = (d: Date) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Africa/Cairo', dateStyle: 'short', timeStyle: 'short' }).format(d).replace(' ', 'T')
