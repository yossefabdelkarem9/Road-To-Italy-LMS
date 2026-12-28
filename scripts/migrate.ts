import { readdir, readFile } from 'node:fs/promises'
import { sql, tx } from '../src/lib/db.ts'

export async function migrate() {
  await sql`CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())`
  const dir = new URL('../migrations/', import.meta.url)
  for (const name of (await readdir(dir)).filter((f) => f.endsWith('.sql')).sort()) {
    await tx(async (t) => {
      await t`SELECT pg_advisory_xact_lock(7001)`
      const [done] = await t`SELECT 1 FROM schema_migrations WHERE name = ${name}`
      if (done) return
      await t.unsafe(await readFile(new URL(name, dir), 'utf8'))
      await t`INSERT INTO schema_migrations (name) VALUES (${name})`
      console.log('applied', name)
    })
  }
}

if (process.argv[1]?.endsWith('migrate.ts')) {
  await migrate()
  await sql.end()
}
