import type { Access } from '@/modules/enrollment'
import { Tag } from './ui'

const T: Record<Access, [string, 'green' | 'red' | 'amber' | 'gray']> = { open: ['Active', 'green'], pending: ['Waiting for activation', 'amber'], overdue: ['Paused: payment overdue', 'red'], blocked: ['Suspended by admin', 'red'], ended: ['Done', 'gray'], cancelled: ['Cancelled', 'gray'] }
export const ACCESS_AR = Object.fromEntries(Object.entries(T).map(([k, v]) => [k, v[0]])) as Record<Access, string>
export const AccessTag = ({ a }: { a: Access }) => <Tag tone={T[a][1]}>{T[a][0]}</Tag>
