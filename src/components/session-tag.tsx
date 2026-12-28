import type { Session } from '@/modules/sessions'
import { Tag } from './ui'

export function SessionTag({ s }: { s: Session }) {
  if (s.status === 'live') return <Tag tone="red">لايف دلوقتي</Tag>
  if (s.status === 'cancelled') return <Tag>ملغية</Tag>
  if (s.status === 'scheduled') return <Tag tone={s.youtube_id ? 'green' : 'amber'}>{s.youtube_id ? 'جاهزة' : 'من غير لينك'}</Tag>
  return { none: <Tag tone="red">ناقصها التسجيل</Tag>, processing: <Tag tone="amber">التسجيل بيتجهز</Tag>, failed: <Tag tone="red">التسجيل فشل</Tag>, ready: <Tag tone="green">التسجيل جاهز</Tag> }[s.recording_status]
}
