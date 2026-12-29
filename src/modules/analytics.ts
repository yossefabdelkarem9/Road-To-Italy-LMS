import { sql } from '@/lib/db'
import { activity } from './activity'

/** الطلبة اللي المدرس أساسي ليهم في المادة، أو كل الدفعة لو مفيش مدرس */
const subjectOf = () => sql`LEFT JOIN lessons l ON l.id = e.lesson_id LEFT JOIN chapters c ON c.id = coalesce(e.chapter_id, l.chapter_id) JOIN subjects s ON s.id = coalesce(e.subject_id, c.subject_id)`
const mine = (teacherId?: number) => teacherId ? sql`AND EXISTS (SELECT 1 FROM primary_teachers p JOIN enrollments en ON en.id = p.enrollment_id
  WHERE en.student_id = a.student_id AND en.cohort_id = e.cohort_id AND p.subject_id = s.id AND p.teacher_id = ${teacherId} AND p.ends_at IS NULL)` : sql``
const pct = () => sql`greatest(0, round(100.0 * sum(a.score_tenths) / nullif(sum(a.max_tenths), 0)))::int`

export type Point = { label: string; value: number; note?: string }

export const courseAverages = (cohortId: number, teacherId?: number) => sql<Point[]>`
  SELECT s.name AS label, ${pct()} AS value, count(*) || CASE WHEN count(*) = 1 THEN ' exam' ELSE ' exams' END AS note FROM attempts a JOIN exams e ON e.id = a.exam_id ${subjectOf()}
  WHERE e.cohort_id = ${cohortId} AND a.number = 1 AND a.finished_at IS NOT NULL ${mine(teacherId)} GROUP BY s.id ORDER BY s.sort`

/** متوسط امتحانات كل درس عند طلبة المدرس */
export const lessonAverages = (cohortId: number, teacherId: number) => sql<Point[]>`
  SELECT l.title AS label, ${pct()} AS value, count(DISTINCT a.student_id) || CASE WHEN count(DISTINCT a.student_id) = 1 THEN ' student' ELSE ' students' END AS note FROM attempts a JOIN exams e ON e.id = a.exam_id ${subjectOf()}
  WHERE e.cohort_id = ${cohortId} AND e.lesson_id IS NOT NULL AND a.number = 1 AND a.finished_at IS NOT NULL ${mine(teacherId)} GROUP BY l.id, c.id, s.id ORDER BY s.sort, c.sort, l.sort`

/** نسبة حضور آخر الحصص. الحضور = نص الحصة أو أكتر، من طلبة المدرس الأساسيين */
export const classAttendance = (cohortId: number, teacherId?: number) => sql<{ id: number; lesson: string; teacher: string; at: Date; attended: number; total: number }[]>`
  SELECT * FROM (SELECT cs.id, l.title AS lesson, t.full_name AS teacher, cs.started_at AS at, count(e.id)::int AS total,
      count(*) FILTER (WHERE at.present_seconds >= 0.5 * extract(epoch FROM cs.ended_at - cs.started_at))::int AS attended
    FROM class_sessions cs JOIN lessons l ON l.id = cs.lesson_id JOIN users t ON t.id = cs.teacher_id
    JOIN primary_teachers p ON p.subject_id = cs.subject_id AND p.teacher_id = cs.teacher_id AND p.ends_at IS NULL
    JOIN enrollments e ON e.id = p.enrollment_id AND e.cohort_id = cs.cohort_id AND e.status = 'active' AND e.activated_at < cs.ended_at
    LEFT JOIN attendance at ON at.session_id = cs.id AND at.student_id = e.student_id
    WHERE cs.cohort_id = ${cohortId} AND cs.status = 'ended' ${teacherId ? sql`AND cs.teacher_id = ${teacherId}` : sql``}
    GROUP BY cs.id, l.id, t.id ORDER BY cs.started_at DESC LIMIT 12) x ORDER BY at`

export const dailyActive = (cohortId: number) => sql<{ d: string; n: number }[]>`
  WITH t AS (SELECT (now() AT TIME ZONE 'Africa/Cairo')::date AS d)
  SELECT g::date AS d, count(DISTINCT e.student_id)::int AS n FROM t, generate_series(t.d - 29, t.d, interval '1 day') g
  LEFT JOIN ${activity()} x ON (x.at AT TIME ZONE 'Africa/Cairo')::date = g::date
  LEFT JOIN enrollments e ON e.student_id = x.user_id AND e.cohort_id = ${cohortId} GROUP BY 1 ORDER BY 1`

export const weeklyRevenue = (cohortId: number) => sql<{ d: string; amount: number }[]>`
  WITH t AS (SELECT (now() AT TIME ZONE 'Africa/Cairo')::date AS d)
  SELECT g::date AS d, coalesce(sum(p.amount), 0)::bigint AS amount FROM t, generate_series(t.d - 55, t.d, interval '7 days') g
  LEFT JOIN (SELECT p.amount_piastres AS amount, (p.paid_at AT TIME ZONE 'Africa/Cairo')::date AS d FROM payments p JOIN enrollments e ON e.id = p.enrollment_id WHERE e.cohort_id = ${cohortId}) p ON p.d >= g::date AND p.d < g::date + 7
  GROUP BY 1 ORDER BY 1`

export type Totals = { active: number; pending: number; collected: number; due: number; average: number | null; week_active: number }
export const totals = async (cohortId: number) => (await sql<Totals[]>`
  SELECT (SELECT count(*)::int FROM enrollments WHERE cohort_id = ${cohortId} AND status = 'active') AS active,
    (SELECT count(*)::int FROM enrollments WHERE cohort_id = ${cohortId} AND status = 'pending') AS pending,
    (SELECT coalesce(sum(p.amount_piastres), 0)::bigint FROM payments p JOIN enrollments e ON e.id = p.enrollment_id WHERE e.cohort_id = ${cohortId}) AS collected,
    (SELECT coalesce(sum(i.amount_piastres), 0)::bigint FROM installments i JOIN enrollments e ON e.id = i.enrollment_id WHERE e.cohort_id = ${cohortId} AND e.status = 'active') AS due,
    (SELECT ${pct()} FROM attempts a JOIN exams e ON e.id = a.exam_id WHERE e.cohort_id = ${cohortId} AND a.number = 1 AND a.finished_at IS NOT NULL) AS average,
    (SELECT count(DISTINCT e.student_id)::int FROM ${activity()} x JOIN enrollments e ON e.student_id = x.user_id WHERE e.cohort_id = ${cohortId} AND x.at > now() - interval '7 days') AS week_active`)[0]

/** كل درس في مواد المدرس: اتشرح ولا لأ، وأسئلته وملفه */
export type CoverRow = { id: number; subject_id: number; subject: string; code: string; chapter_id: number; chapter: string; checkpoint: boolean; title: string; questions: number; files: number; session: { id: number; status: string; start: string; recording: boolean } | null }
export const courseCoverage = (cohortId: number, teacherId: number) => sql<CoverRow[]>`
  SELECT l.id, s.id AS subject_id, s.name AS subject, s.code, c.id AS chapter_id, c.title AS chapter, c.checkpoint, l.title,
    (SELECT count(*)::int FROM questions q WHERE q.lesson_id = l.id AND q.pool = 'practice' AND q.retired_at IS NULL) AS questions,
    (SELECT count(*)::int FROM study_files f WHERE f.lesson_id = l.id AND f.cohort_id = ${cohortId} AND f.removed_at IS NULL) AS files,
    (SELECT json_build_object('id', cs.id, 'status', cs.status, 'start', coalesce(cs.started_at, cs.scheduled_start), 'recording', cs.recording_status = 'ready') FROM class_sessions cs
      WHERE cs.lesson_id = l.id AND cs.cohort_id = ${cohortId} AND cs.teacher_id = ${teacherId} AND cs.status <> 'cancelled' ORDER BY cs.id DESC LIMIT 1) AS session
  FROM subject_teachers st JOIN subjects s ON s.id = st.subject_id JOIN chapters c ON c.subject_id = s.id JOIN lessons l ON l.chapter_id = c.id
  WHERE st.cohort_id = ${cohortId} AND st.teacher_id = ${teacherId} ORDER BY s.sort, c.sort, c.id, l.sort, l.id`

export type Log = { id: number; at: Date; actor: string | null; action: string; entity: string; entity_id: number | null; data: Record<string, unknown>; subject: string | null }
export const LOG_PAGE = 50
export const auditLog = (f: { actor?: number; group?: string; before?: number }) => sql<Log[]>`
  SELECT a.id, a.at, u.full_name AS actor, a.action, a.entity, a.entity_id, a.data,
    CASE a.entity WHEN 'users' THEN (SELECT full_name FROM users WHERE id = a.entity_id) WHEN 'enrollments' THEN (SELECT x.full_name FROM users x JOIN enrollments e ON e.student_id = x.id WHERE e.id = a.entity_id)
      WHEN 'class_sessions' THEN (SELECT l.title FROM lessons l JOIN class_sessions cs ON cs.lesson_id = l.id WHERE cs.id = a.entity_id) WHEN 'exams' THEN (SELECT title FROM exams WHERE id = a.entity_id)
      WHEN 'subjects' THEN (SELECT name FROM subjects WHERE id = a.entity_id) WHEN 'questions' THEN (SELECT code FROM questions WHERE id = a.entity_id) WHEN 'announcements' THEN (SELECT title FROM announcements WHERE id = a.entity_id) END AS subject
  FROM audit_log a LEFT JOIN users u ON u.id = a.actor_id
  WHERE true ${f.actor ? sql`AND a.actor_id = ${f.actor}` : sql``} ${f.group ? sql`AND split_part(a.action, '.', 1) = ${f.group}` : sql``} ${f.before ? sql`AND a.id < ${f.before}` : sql``}
  ORDER BY a.id DESC LIMIT ${LOG_PAGE}`
export const auditGroups = () => sql<{ g: string }[]>`SELECT DISTINCT split_part(action, '.', 1) AS g FROM audit_log ORDER BY 1`
