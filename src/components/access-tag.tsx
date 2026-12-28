import type { Access } from '@/modules/enrollment'
import { Tag } from './ui'

const T: Record<Access, [string, 'green' | 'red' | 'amber' | 'gray']> = { open: ['شغال', 'green'], pending: ['مستني التفعيل', 'amber'], overdue: ['واقف: دفعة متأخرة', 'red'], blocked: ['موقوف يدوي', 'red'], ended: ['خلص', 'gray'], cancelled: ['ملغي', 'gray'] }
export const ACCESS_AR = Object.fromEntries(Object.entries(T).map(([k, v]) => [k, v[0]])) as Record<Access, string>
export const AccessTag = ({ a }: { a: Access }) => <Tag tone={T[a][1]}>{T[a][0]}</Tag>
