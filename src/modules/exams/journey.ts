import { sql, type Sql } from '@/lib/db'

/** حالة كل درس للطالب. كله محسوب من البيانات، مفيش خانة «مفتوح» بتتحفظ. */
export type LessonState = {
  id: number; code: string; title: string; chapter_id: number; chapter: string; checkpoint: boolean; subject_id: number; subject: string; subject_code: string
  taught: boolean; live: boolean; has_earlier: boolean; files: number
  file_opened: boolean; studied: boolean
  simple_id: number | null; hard_id: number | null; cumulative_id: number | null
  simple: ExamProgress; hard: ExamProgress; cumulative: ExamProgress
}
export type ExamProgress = { finished: number; open_attempt: number | null; scores: { id: number; number: number; score: number; max: number }[] }

export async function lessonStates(studentId: number, cohortId: number, filter: { lessonId?: number; subjectId?: number; startedOnly?: boolean } = {}, db: Sql = sql) {
  const progress = (kind: string) => db`(SELECT json_build_object(
      'finished', count(a.id) FILTER (WHERE a.finished_at IS NOT NULL),
      'open_attempt', max(a.id) FILTER (WHERE a.finished_at IS NULL),
      'scores', coalesce(json_agg(json_build_object('id', a.id, 'number', a.number, 'score', a.score_tenths, 'max', a.max_tenths) ORDER BY a.number) FILTER (WHERE a.finished_at IS NOT NULL), '[]'))
    FROM exams x LEFT JOIN attempts a ON a.exam_id = x.id AND a.student_id = ${studentId} WHERE x.lesson_id = l.id AND x.cohort_id = ${cohortId} AND x.kind = ${kind})`
  const examId = (kind: string) => db`(SELECT id FROM exams WHERE lesson_id = l.id AND cohort_id = ${cohortId} AND kind = ${kind})`
  return db<LessonState[]>`
    WITH ended AS (SELECT lesson_id, min(ended_at) AS at FROM class_sessions WHERE cohort_id = ${cohortId} AND status = 'ended' GROUP BY 1)
    SELECT l.id, l.code, l.title, c.id AS chapter_id, c.title AS chapter, c.checkpoint, s.id AS subject_id, s.name AS subject, s.code AS subject_code,
      en.at IS NOT NULL AS taught,
      EXISTS (SELECT 1 FROM class_sessions x WHERE x.lesson_id = l.id AND x.cohort_id = ${cohortId} AND x.status = 'live') AS live,
      EXISTS (SELECT 1 FROM ended e2 JOIN lessons l2 ON l2.id = e2.lesson_id JOIN chapters c2 ON c2.id = l2.chapter_id
        WHERE c2.subject_id = s.id AND (c2.sort, c2.id, l2.sort, l2.id) < (c.sort, c.id, l.sort, l.id)) AS has_earlier,
      (SELECT count(*)::int FROM study_files f WHERE f.lesson_id = l.id AND f.cohort_id = ${cohortId} AND f.removed_at IS NULL) AS files,
      p.file_opened_at IS NOT NULL AS file_opened, p.studied_at IS NOT NULL AS studied,
      ${examId('simple')} AS simple_id, ${examId('hard')} AS hard_id, ${examId('cumulative')} AS cumulative_id,
      ${progress('simple')} AS simple, ${progress('hard')} AS hard, ${progress('cumulative')} AS cumulative
    FROM lessons l JOIN chapters c ON c.id = l.chapter_id JOIN subjects s ON s.id = c.subject_id
    LEFT JOIN ended en ON en.lesson_id = l.id
    LEFT JOIN enrollments e ON e.student_id = ${studentId} AND e.cohort_id = ${cohortId}
    LEFT JOIN lesson_progress p ON p.enrollment_id = e.id AND p.lesson_id = l.id
    WHERE true ${filter.lessonId ? db`AND l.id = ${filter.lessonId}` : db``} ${filter.subjectId ? db`AND s.id = ${filter.subjectId}` : db``}
      ${filter.startedOnly ? db`AND en.at IS NOT NULL` : db``}
    ORDER BY s.sort, c.sort, c.id, l.sort, l.id`
}

export type StepKey = 'session' | 'simple' | 'file' | 'hard' | 'cumulative'
export type Step = { key: StepKey; state: 'done' | 'current' | 'locked'; hint: string }

/** محطات الدرس بالترتيب. نفس القواعد دي هي اللي بتفتح وتقفل فعلًا في canStart. */
export function steps(l: LessonState): Step[] {
  const simpleDone = l.simple.finished > 0
  const hardDone = l.hard.finished > 0
  // درس من غير ملف: الفريق لسه مارفعوش. الصعب بيفضل مستنيه
  const out: Step[] = [
    { key: 'session', state: l.taught ? 'done' : 'current', hint: l.live ? 'Live now' : l.taught ? 'Taught' : 'Not taught yet' },
    { key: 'simple', state: simpleDone ? 'done' : l.taught ? 'current' : 'locked', hint: 'Opens when the class ends' },
    { key: 'file', state: l.studied ? 'done' : simpleDone ? 'current' : 'locked', hint: 'Opens after the quick quiz' },
    { key: 'hard', state: hardDone ? 'done' : l.studied ? 'current' : 'locked', hint: 'Opens when you press “I studied the file”' },
  ]
  if (l.has_earlier) out.push({ key: 'cumulative', state: l.cumulative.finished > 0 ? 'done' : hardDone ? 'current' : 'locked', hint: 'Opens after the hard quiz' })
  return out
}
