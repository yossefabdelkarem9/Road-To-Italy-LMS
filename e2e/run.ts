import { spawn } from 'node:child_process'
import { readdirSync } from 'node:fs'

// كل ملف اختبار بياخد سيرفر وقاعدة لوحده، فمفيش ملف بيأثر على بيانات التاني
const queue = readdirSync('e2e').filter((f) => f.endsWith('.spec.ts')).sort().map((file, i) => ({ file, port: 3101 + i }))
let failed = false
async function lane() {
  for (let job = queue.shift(); job; job = queue.shift()) {
    const { file, port } = job
    let out = ''
    const child = spawn(process.execPath, ['node_modules/@playwright/test/cli.js', 'test', '--trace', 'off', `e2e/${file}`], { env: { ...process.env, E2E_PORT: String(port) } })
    for (const s of [child.stdout, child.stderr]) s.on('data', (d) => { out += d })
    const code = await new Promise((r) => child.on('close', r))
    console.log(`\n=== ${file} ===\n${out.trim()}`)
    if (code !== 0) failed = true
  }
}
await Promise.all(Array.from({ length: Number(process.env.E2E_LANES ?? 2) }, lane))
process.exit(failed ? 1 : 0)
