import { sql, tx, type Sql } from '@/lib/db'
import { invalid, notFound } from '@/lib/errors'
import { video, youtubeId } from '@/lib/video'
import { audit } from './audit'
import type { User } from './auth'
import { openEnrollment } from './enrollment'
import { ensureLessonExams } from './exams/catalog'
import { notify, notifyStaff } from './notifications'

export type Session = {
  id: number; cohort_id: number; subject_id: number; lesson_id: number; teacher_id: number
  status: 'scheduled' | 'live' | 'ended' | 'cancelled'; scheduled_start: Date; scheduled_end: Date
  started_at: Date | null; ended_at: Date | null; chat_on: boolean; youtube_id: string | null; youtube_removed_at: Date | null
  vdocipher_id: string | null; recording_status: 'none' | 'processing' | 'ready' | 'failed'
  lesson: string; lesson_code: string; subject: string; subject_code: string; teacher: string
}
const SELECT = () => sql`SELECT cs.*, l.title AS lesson, l.code AS lesson_code, s.name AS subject, s.code AS subject_code, u.full_name AS teacher
  FROM class_sessions cs JOIN lessons l ON l.id = cs.lesson_id JOIN subjects s ON s.id = cs.subject_id JOIN users u ON u.id = cs.teacher_id`

export const getSession = async (id: number) => (await sql<Session[]>`${SELECT()} WHERE cs.id = ${id}`)[0] as Session | undefined
export const lessonSessions = (lessonId: number, cohortId: number) =>
  sql<Session[]>`${SELECT()} WHERE cs.lesson_id = ${lessonId} AND cs.cohort_id = ${cohortId} AND cs.status <> 'cancelled' ORDER BY cs.scheduled_start`
export const upcoming = (cohortId: number, opts: { teacherId?: number; limit?: number } = {}) =>
  sql<Session[]>`${SELECT()} WHERE cs.cohort_id = ${cohortId} AND (cs.status = 'live' OR (cs.status = 'scheduled' AND cs.scheduled_end > now()))
    ${opts.teacherId ? sql`AND cs.teacher_id = ${opts.teacherId}` : sql``} ORDER BY cs.status = 'live' DESC, cs.scheduled_start LIMIT ${opts.limit ?? 5}`
export const allSessions = (cohortId: number, teacherId?: number) =>
  sql<Session[]>`${SELECT()} WHERE cs.cohort_id = ${cohortId}
    ${teacherId ? sql`AND cs.subject_id IN (SELECT subject_id FROM subject_teachers WHERE teacher_id = ${teacherId} AND cohort_id = ${cohortId})` : sql``}
    ORDER BY cs.scheduled_start DESC`

/** الطالب: أي حصة في دفعته وحسابه مفتوح. المدرس: حصص مواده. الفريق: الكل */
export async function visibleSession(id: number, user: User): Promise<Session> {
  const s = await getSession(id)
  if (!s) throw notFound()
  if (user.role === 'student') {
    const e = await openEnrollment(user.id)
    if (s.cohort_id !== e.cohort_id || s.status === 'cancelled') throw notFound()
  } else if (user.role === 'teacher') {
    const [ok] = await sql`SELECT 1 FROM subject_teachers WHERE cohort_id = ${s.cohort_id} AND subject_id = ${s.subject_id} AND teacher_id = ${user.id}`
    if (!ok) throw notFound()
  }
  return s
}

export async function saveSession(i: { id?: number; cohort_id: number; lesson_id: number; teacher_id: number; start: Date; end: Date; youtube: string | null }, by: number) {
  if (i.end <= i.start) throw invalid('The class must end after it starts.')
  const yt = i.youtube ? youtubeId(i.youtube) : null
  if (i.youtube && !yt) throw invalid('The YouTube link is not valid.')
  return tx(async (t) => {
    const [l] = await t<{ subject_id: number }[]>`SELECT c.subject_id FROM lessons l JOIN chapters c ON c.id = l.chapter_id WHERE l.id = ${i.lesson_id}`
    if (!l) throw invalid('Choose a lesson.')
    const [ok] = await t`SELECT 1 FROM subject_teachers WHERE cohort_id = ${i.cohort_id} AND subject_id = ${l.subject_id} AND teacher_id = ${i.teacher_id}`
    if (!ok) throw invalid('This teacher does not teach the subject of this lesson.')
    let id = i.id
    if (id) {
      const [r] = await t`UPDATE class_sessions SET scheduled_start = ${i.start}, scheduled_end = ${i.end}, youtube_id = ${yt} WHERE id = ${id} AND status IN ('scheduled', 'live') RETURNING id`
      if (!r) throw notFound()
    } else {
      const [r] = await t<{ id: number }[]>`INSERT INTO class_sessions (cohort_id, subject_id, lesson_id, teacher_id, scheduled_start, scheduled_end, youtube_id)
        VALUES (${i.cohort_id}, ${l.subject_id}, ${i.lesson_id}, ${i.teacher_id}, ${i.start}, ${i.end}, ${yt})
        ON CONFLICT (cohort_id, lesson_id, teacher_id) DO UPDATE SET status = 'scheduled', scheduled_start = excluded.scheduled_start, scheduled_end = excluded.scheduled_end, youtube_id = excluded.youtube_id
          WHERE class_sessions.status = 'cancelled' RETURNING id`
      if (!r) throw invalid('This teacher already has a class for this lesson.')
      id = r.id
    }
    await audit(t, by, 'session.save', 'class_sessions', id!)
    return id!
  })
}

export const startSession = (id: number, by: number) => tx(async (t) => {
  const [s] = await t<{ youtube_id: string | null; status: string }[]>`SELECT youtube_id, status FROM class_sessions WHERE id = ${id} FOR UPDATE`
  if (!s) throw notFound()
  if (s.status !== 'scheduled') throw invalid('This class has already started.')
  if (!s.youtube_id) throw invalid('Add a YouTube link first.')
  await t`UPDATE class_sessions SET status = 'live', started_at = now() WHERE id = ${id}`
  await audit(t, by, 'session.start', 'class_sessions', id)
})

async function end(t: Sql, id: number, by: number | null) {
  const [s] = await t<{ cohort_id: number; lesson_id: number; lesson: string }[]>`UPDATE class_sessions cs SET status = 'ended', ended_at = now(),
      started_at = coalesce(started_at, scheduled_start)
    FROM lessons l WHERE cs.id = ${id} AND l.id = cs.lesson_id AND cs.status = 'live' RETURNING cs.cohort_id, cs.lesson_id, l.title AS lesson`
  if (!s) return false
  const firstTime = await ensureLessonExams(t, s.cohort_id, s.lesson_id)
  if (firstTime) {
    const students = await t<{ student_id: number }[]>`SELECT student_id FROM enrollment_access WHERE cohort_id = ${s.cohort_id} AND access = 'open'`
    await notify(students.map((x) => x.student_id), 'exam_open', `simple-${s.cohort_id}-${s.lesson_id}`,
      { title: `The quick quiz for “${s.lesson}” is open`, href: `/lessons/${s.lesson_id}` }, t)
  }
  await audit(t, by, by ? 'session.end' : 'session.autoclose', 'class_sessions', id)
  return true
}

export const endSession = (id: number, by: number) => tx(async (t) => {
  if (!(await end(t, id, by))) throw invalid('This class is not live right now.')
})

export const cancelSession = (id: number, by: number) => tx(async (t) => {
  const [r] = await t`UPDATE class_sessions SET status = 'cancelled' WHERE id = ${id} AND status = 'scheduled' RETURNING id`
  if (!r) throw invalid('You cannot cancel a class that has started.')
  await audit(t, by, 'session.cancel', 'class_sessions', id)
})

/** الحصة الشغالة اللي حد نسي يقفلها */
export async function closeForgotten() {
  const rows = await sql<{ id: number }[]>`SELECT id FROM class_sessions WHERE status = 'live' AND greatest(scheduled_end, started_at) < now() - interval '60 minutes'`
  for (const r of rows) {
    await tx((t) => end(t, r.id, null))
    await notifyStaff('session_autoclosed', `autoclose-${r.id}`, { title: 'A class was closed automatically because nobody pressed “End class”', href: `/staff/sessions/${r.id}` })
  }
}

/** نبضة كل 30 ثانية من صفحة اللايف */
export async function sessionHeartbeat(id: number, user: User) {
  const s = await visibleSession(id, user)
  if (s.status === 'live' && user.role === 'student') {
    await sql`INSERT INTO attendance (session_id, student_id) VALUES (${id}, ${user.id})
      ON CONFLICT (session_id, student_id) DO UPDATE SET last_seen_at = now(),
        present_seconds = attendance.present_seconds + least(45, extract(epoch FROM now() - attendance.last_seen_at))::int`
  }
  return { status: s.status, recording: s.recording_status }
}

export async function startPlayback(id: number, user: User) {
  const s = await visibleSession(id, user)
  if (s.recording_status !== 'ready' || !s.vdocipher_id) throw invalid('The recording is not ready yet.')
  const p = await video().playback(s.vdocipher_id, { id: user.id, name: user.full_name, phone: user.phone })
  await sql`INSERT INTO playback_grants (session_id, user_id, device_id) VALUES (${id}, ${user.id}, ${user.device_id})`
  return p
}

export async function setRecording(id: number, videoId: string, by: number) {
  const v = videoId.trim()
  if (!/^[\w-]{4,64}$/.test(v)) throw invalid('The video ID is not valid.')
  const [s] = await sql`UPDATE class_sessions SET vdocipher_id = ${v}, recording_status = 'processing' WHERE id = ${id} AND status = 'ended' RETURNING id`
  if (!s) throw invalid('The class has to end first.')
  await audit(sql, by, 'recording.set', 'class_sessions', id)
  await refreshRecordings()
}

export async function refreshRecordings() {
  const rows = await sql<{ id: number; vdocipher_id: string }[]>`SELECT id, vdocipher_id FROM class_sessions WHERE recording_status = 'processing'`
  for (const r of rows) {
    const status = await video().status(r.vdocipher_id).catch((e) => (console.error('recording status', r.id, e.message), 'processing' as const))
    if (status === 'processing') continue
    await sql`UPDATE class_sessions SET recording_status = ${status} WHERE id = ${r.id} AND vdocipher_id = ${r.vdocipher_id}`
    await notifyStaff('recording', `rec-${r.id}-${status}`, status === 'ready'
      ? { title: 'The recording is ready. Delete the YouTube copy now', href: `/staff/sessions/${r.id}` }
      : { title: 'Recording failed to process. Upload it again', href: `/staff/sessions/${r.id}` })
  }
}

export const markYoutubeRemoved = (id: number, by: number) => tx(async (t) => {
  const [r] = await t`UPDATE class_sessions SET youtube_removed_at = now() WHERE id = ${id} AND status = 'ended' RETURNING id`
  if (!r) throw notFound()
  await audit(t, by, 'youtube.removed', 'class_sessions', id)
})

/** تذكير لو نسخة يوتيوب لسه موجودة بعد 24 ساعة من نهاية الحصة */
export async function remindYoutubeCleanup() {
  const rows = await sql<Session[]>`${SELECT()} WHERE cs.status = 'ended' AND cs.youtube_id IS NOT NULL AND cs.youtube_removed_at IS NULL AND cs.ended_at < now() - interval '24 hours'`
  for (const s of rows)
    await notifyStaff('youtube_cleanup', `yt-${s.id}`, { title: `The YouTube copy of “${s.lesson}” has not been deleted yet`, href: `/staff/sessions/${s.id}` })
}

export const attendanceFor = (sessionId: number) => sql<{ student_id: number; full_name: string; minutes: number; present: boolean }[]>`
  SELECT u.id AS student_id, u.full_name, coalesce(a.present_seconds, 0) / 60 AS minutes,
    coalesce(a.present_seconds, 0) >= 0.5 * extract(epoch FROM coalesce(s.ended_at, now()) - s.started_at) AS present
  FROM class_sessions s JOIN enrollments e ON e.cohort_id = s.cohort_id AND e.status = 'active' JOIN users u ON u.id = e.student_id
  LEFT JOIN attendance a ON a.session_id = s.id AND a.student_id = u.id
  WHERE s.id = ${sessionId} AND s.started_at IS NOT NULL ORDER BY present DESC, u.full_name`
