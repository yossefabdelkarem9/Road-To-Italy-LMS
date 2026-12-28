import * as A from '@/app/actions/staff'
import { ActionForm } from '@/components/action-form'
import { SessionForm } from '@/components/session-form'
import { SessionTag } from '@/components/session-tag'
import { SessionView } from '@/components/session-view'
import { Fold, Input, Page, Section, Table, Tag } from '@/components/ui'
import { or404 } from '@/lib/page'
import { requireRole } from '@/lib/session'
import { attendanceFor, visibleSession } from '@/modules/sessions'

export default async function SessionPage({ params }: PageProps<'/staff/sessions/[id]'>) {
  const user = await requireRole('staff')
  const s = await or404(visibleSession(Number((await params).id) || 0, user))
  const attendance = await attendanceFor(s.id)
  const present = attendance.filter((a) => a.present).length
  return (
    <Page title={s.lesson} sub={`${s.subject} · ${s.teacher}`} actions={<SessionTag s={s} />}>
      {s.status === 'scheduled' && <Section title="البث" note="ابدأ البث على يوتيوب الأول، وبعدها دوس «ابدأ» عشان يظهر للطلبة."><ActionForm action={A.startSessionAction} submit="ابدأ الحصة" button="btn btn-red" hidden={{ id: s.id }} /><Fold title="عدّل الميعاد أو اللينك" open={!s.youtube_id}><SessionForm cohortId={s.cohort_id} s={s} /></Fold><Fold title="إلغاء الحصة"><ActionForm action={A.cancelSessionAction} submit="الغي الحصة" button="btn btn-red btn-sm" hidden={{ id: s.id }} confirm="الحصة هتختفي من عند الطلبة. متأكد؟" /></Fold></Section>}
      {s.status === 'live' && <Section title="الحصة شغالة" note="أول ما تدوس «انتهت»، البث بيختفي والامتحان البسيط بيفتح لكل الطلبة."><ActionForm action={A.endSessionAction} submit="الحصة انتهت" button="btn btn-red" hidden={{ id: s.id }} confirm="الامتحان البسيط هيفتح للطلبة فورًا. الحصة خلصت؟" /></Section>}
      {s.status === 'ended' && <Section title="التسجيل"><ol className="grid gap-5">
        <li className="grid gap-2"><p className="font-medium">1. ارفع الملف على VdoCipher والزق رقم الفيديو {s.recording_status === 'ready' && <Tag tone="green">جاهز</Tag>}{s.recording_status === 'processing' && <Tag tone="amber">بيتجهز</Tag>}</p><Fold title={s.vdocipher_id ? 'غيّر الفيديو' : 'رقم الفيديو'} open={!s.vdocipher_id}><ActionForm action={A.recordingAction} submit="احفظ" hidden={{ id: s.id }}><Input label="Video ID" name="video" dir="ltr" defaultValue={s.vdocipher_id ?? ''} required /></ActionForm></Fold></li>
        {s.youtube_id && <li className="grid gap-2"><p className="font-medium">2. امسح النسخة من يوتيوب {s.youtube_removed_at && <Tag tone="green">اتمسحت</Tag>}</p>{!s.youtube_removed_at && (s.recording_status === 'ready' ? <ActionForm action={A.youtubeRemovedAction} submit="مسحتها من يوتيوب" button="btn btn-line" hidden={{ id: s.id }} /> : <p className="text-sm text-soft">استنى لما التسجيل يجهز، عشان مايضيعش.</p>)}</li>}</ol></Section>}
      <SessionView s={s} user={user} />
      {s.started_at && <Section title={`الحضور (${present} من ${attendance.length})`} note="حاضر = فتح صفحة اللايف نص مدة الحصة أو أكتر"><Table head={['الطالب', 'دقايق', '']} empty="مفيش طلبة متفعلين.">{attendance.map((a) => <tr key={a.student_id}><td>{a.full_name}</td><td className="num">{a.minutes}</td><td><Tag tone={a.present ? 'green' : 'gray'}>{a.present ? 'حاضر' : 'غايب'}</Tag></td></tr>)}</Table></Section>}
    </Page>
  )
}
