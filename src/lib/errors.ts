export type ErrorCode =
  | 'unauthenticated' | 'device_limit_reached' | 'access_closed' | 'not_found'
  | 'locked' | 'attempt_finished' | 'rate_limited' | 'invalid'

const STATUS: Record<ErrorCode, number> = {
  unauthenticated: 401, device_limit_reached: 403, access_closed: 403, not_found: 404,
  locked: 409, attempt_finished: 409, rate_limited: 429, invalid: 400,
}

/** خطأ رسالته مكتوبة للمستخدم. أي خطأ تاني بيتسجل ومش بيظهر نصه. */
export class AppError extends Error {
  code: ErrorCode
  constructor(code: ErrorCode, message: string) {
    super(message)
    this.code = code
  }
  get status() { return STATUS[this.code] }
}

export const notFound = () => new AppError('not_found', 'This page does not exist.')
export const invalid = (message: string) => new AppError('invalid', message)
