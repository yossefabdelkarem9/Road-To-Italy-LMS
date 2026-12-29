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
    <Page title={s.lesson} sub={`${s.subject}, ${s.teacher}`} back={{ href: '/staff/sessions', label: 'Classes' }} actions={<SessionTag s={s} />}>
      {s.status === 'scheduled' && <Section title="Broadcast" note="Start the YouTube stream first, then press “Start class” to show it to students."><ActionForm action={A.startSessionAction} submit="Start class" button="btn btn-red" hidden={{ id: s.id }} /><Fold title="Edit time or link" open><SessionForm cohortId={s.cohort_id} s={s} /></Fold><Fold title="Cancel class"><ActionForm action={A.cancelSessionAction} submit="Cancel class" button="btn btn-red btn-sm" hidden={{ id: s.id }} confirm="Students will no longer see this class. Are you sure?" /></Fold></Section>}
      {s.status === 'live' && <Section title="Class is live" note="When you press “End class”, the stream closes and the quick quiz opens for every student."><ActionForm action={A.endSessionAction} submit="End class" button="btn btn-red" hidden={{ id: s.id }} confirm="The quick quiz opens for students immediately. Has the class finished?" /></Section>}
      {s.status === 'ended' && <Section title="Recording"><ol className="grid gap-5">
        <li className="grid gap-2"><p className="font-medium">1. Upload the file to VdoCipher and paste the video ID {s.recording_status === 'ready' && <Tag tone="green">Ready</Tag>}{s.recording_status === 'processing' && <Tag tone="amber">Processing</Tag>}</p><Fold title={s.vdocipher_id ? 'Change video' : 'Video ID'} open={!s.vdocipher_id}><ActionForm action={A.recordingAction} submit="Save" hidden={{ id: s.id }}><Input label="Video ID" name="video" defaultValue={s.vdocipher_id ?? ''} required /></ActionForm></Fold></li>
        {s.youtube_id && <li className="grid gap-2"><p className="font-medium">2. Delete the YouTube copy {s.youtube_removed_at && <Tag tone="green">Deleted</Tag>}</p>{!s.youtube_removed_at && (s.recording_status === 'ready' ? <ActionForm action={A.youtubeRemovedAction} submit="I deleted it from YouTube" button="btn btn-line" hidden={{ id: s.id }} /> : <p className="text-sm text-soft">Wait until the recording is ready, so it is not lost.</p>)}</li>}</ol></Section>}
      <SessionView s={s} user={user} />
      {s.started_at && <Section title={`Attendance (${present} of ${attendance.length})`} note="Present = kept the live page open for at least half of the class"><Table head={['Student', 'Minutes', '']} empty="No active students.">{attendance.map((a) => <tr key={a.student_id}><td>{a.full_name}</td><td className="num">{a.minutes}</td><td><Tag tone={a.present ? 'green' : 'gray'}>{a.present ? 'Present' : 'Absent'}</Tag></td></tr>)}</Table></Section>}
    </Page>
  )
}
