import type { Session } from '@/modules/sessions'
import { Tag } from './ui'

export function SessionTag({ s }: { s: Session }) {
  if (s.status === 'live') return <Tag tone="red">Live now</Tag>
  if (s.status === 'cancelled') return <Tag>Cancelled</Tag>
  if (s.status === 'scheduled') return <Tag tone={s.youtube_id ? 'green' : 'amber'}>{s.youtube_id ? 'Ready' : 'No link'}</Tag>
  return { none: <Tag tone="red">Missing recording</Tag>, processing: <Tag tone="amber">Recording in progress</Tag>, failed: <Tag tone="red">Recording failed</Tag>, ready: <Tag tone="green">Recording ready</Tag> }[s.recording_status]
}
