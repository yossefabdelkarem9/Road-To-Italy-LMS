export const TEST_DB = process.env.TEST_DATABASE_URL ?? 'postgres://imat:imat@localhost:5432/imat_test'
process.env.DATABASE_URL = TEST_DB
process.env.STORAGE_DIR = '.data/test'
delete process.env.VDOCIPHER_API_SECRET
delete process.env.RESEND_API_KEY
