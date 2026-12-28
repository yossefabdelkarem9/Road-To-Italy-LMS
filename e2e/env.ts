// كل منفذ ليه قاعدته وملفاته، فينفع نشغل كذا ملف اختبار مع بعض: E2E_PORT=3101 npx playwright test --trace off e2e/2-student.spec.ts
export const PORT = Number(process.env.E2E_PORT ?? 3100)
export const URL = `http://localhost:${PORT}`
export const DB = `${process.env.E2E_DATABASE_SERVER ?? 'postgres://imat:imat@localhost:5432'}/imat_e2e_${PORT}`
export const STATES = `.data/e2e-states-${PORT}.json`
