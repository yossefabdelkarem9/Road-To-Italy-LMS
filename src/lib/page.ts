import { notFound } from 'next/navigation'
import { AppError } from './errors'

/** AppError من نوع not_found ← صفحة 404 */
export async function or404<T>(p: Promise<T>): Promise<T> {
  try { return await p } catch (e) { if (e instanceof AppError && e.code === 'not_found') notFound(); throw e }
}
