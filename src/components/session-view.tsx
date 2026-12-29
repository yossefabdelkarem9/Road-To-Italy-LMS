import { dateTime } from '@/lib/format'
import type { User } from '@/modules/auth'
import { sessionQuestions } from '@/modules/qa'
import type { Session } from '@/modules/sessions'
import { LiveWatch, Player } from './live'
import { QA } from './qa'

export async function SessionView({ s, user, header }: { s: Session; user: User; header?: React.ReactNode }) {
  const questions = await sessionQuestions(s.id, user)
  const note = 'grid min-h-56 place-content-center gap-1 rounded-lg bg-navy p-6 text-center text-white'
  return <>
    {s.recording_status !== 'ready' && <LiveWatch id={s.id} status={s.status} recording={s.recording_status} />}
    {s.status === 'live' && s.youtube_id ? <iframe title={`لايف ${s.lesson}`} className="aspect-video w-full rounded-lg bg-navy" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowFullScreen
      referrerPolicy="strict-origin-when-cross-origin" src={`https://www.youtube-nocookie.com/embed/${s.youtube_id}?rel=0&playsinline=1`} />
      : s.recording_status === 'ready' ? <Player id={s.id} />
      : s.status === 'ended' ? <div className={note}><p className="font-display text-lg">الحصة خلصت</p><p className="text-white/85">التسجيل بيتجهز، وهيظهر هنا لوحده.</p></div>
      : <div className={note}><p className="font-display text-lg">الحصة لسه مابدأتش</p><p className="text-white/85">ميعادها {dateTime(s.scheduled_start)}. سيب الصفحة مفتوحة وهتبدأ لوحدها.</p></div>}
    {header}
    <QA sessionId={s.id} questions={questions} viewer={user} />
  </>
}
