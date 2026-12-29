'use server'
import { redirect } from 'next/navigation'
import { read, run, type ActionState } from '@/lib/action'
import { sql, tx } from '@/lib/db'
import { invalid, notFound } from '@/lib/errors'
import { fromForm, save, sniff } from '@/lib/storage'
import { audit } from '@/modules/audit'
import { createPasswordLink, revokeDevice, type User } from '@/modules/auth'
import * as Bank from '@/modules/bank'
import * as Chat from '@/modules/chat'
import * as C from '@/modules/curriculum'
import * as E from '@/modules/enrollment'
import * as X from '@/modules/exams/attempts'
import * as Cat from '@/modules/exams/catalog'
import * as R from '@/modules/reports'
import * as V from '@/modules/reviews'
import * as S from '@/modules/sessions'
import { saveContact } from '@/modules/support'

type F = ReturnType<typeof read>
/** كل عمليات الفريق بتعدي من هنا، فمفيش action من غير تأكد من الدور */
const staff = (form: FormData, fn: (f: F, u: User) => Promise<string | ActionState | void>) => run(['staff'], (u) => fn(read(form), u))
const owner = (u: User) => { if (!u.is_owner) throw invalid('Only the platform owner can do this.') }
const METHODS = ['instapay', 'bank_transfer', 'other'] as const
type A = Promise<ActionState>

// ===== الطلبة =====
export async function activateAction(_: ActionState, form: FormData): A {
  return staff(form, async (f, u) => {
    await E.activate(f.id('enrollment'), u.id, { total_piastres: f.money('total', 'the price'), paid_piastres: f.money('paid', 'the amount paid'), method: f.one('method', METHODS), reference: f.opt('reference', 100), paid_at: f.time('paid_at'), second_due_on: f.date('second_due_on', 'the second payment date') })
    return 'Account activated'
  })
}
export async function paymentAction(_: ActionState, form: FormData): A {
  return staff(form, async (f, u) => {
    await E.recordPayment(f.id('installment'), u.id, { amount: f.money('amount', 'the amount'), method: f.one('method', METHODS), reference: f.opt('reference', 100), paid_at: f.time('paid_at') })
    return 'Payment recorded'
  })
}
export async function reversePaymentAction(_: ActionState, form: FormData): A { return staff(form, (f, u) => E.reversePayment(f.id('payment'), u.id)) }
export async function dueDateAction(_: ActionState, form: FormData): A { return staff(form, (f, u) => E.setDueDate(f.id('installment'), f.date('due_on', 'the date'), u.id)) }
export async function blockAction(_: ActionState, form: FormData): A { return staff(form, (f, u) => E.setBlocked(f.id('enrollment'), f.on('on'), u.id)) }
export async function cancelEnrollmentAction(_: ActionState, form: FormData): A { return staff(form, (f, u) => E.setCancelled(f.id('enrollment'), u.id)) }
export async function renewAction(_: ActionState, form: FormData): A { return staff(form, async (f, u) => { await E.renew(f.id('student'), u.id); return 'Moved to the current intake. Activate it from their page' }) }
export async function staffTeacherAction(_: ActionState, form: FormData): A { return staff(form, (f, u) => E.changeTeacher(f.id('enrollment'), f.id('subject'), f.id('teacher'), u)) }
export async function revokeDeviceAction(_: ActionState, form: FormData): A { return staff(form, async (f, u) => { await revokeDevice(f.id('device'), u.id); return 'Device removed' }) }
export async function passwordLinkAction(_: ActionState, form: FormData): A {
  return staff(form, async (f, u) => {
    const id = f.id('user')
    const [t] = await sql<{ role: string }[]>`SELECT role FROM users WHERE id = ${id}`
    if (!t) throw notFound()
    if (t.role === 'staff' && id !== u.id) owner(u)
    return { ok: 'Send it only to its owner. Valid for 24 hours, one use', link: await createPasswordLink(id, u.id) }
  })
}

// ===== الأعضاء =====
export async function memberAction(_: ActionState, form: FormData): A {
  return staff(form, async (f, u) => {
    const role = f.one('role', ['teacher', 'staff'] as const)
    if (role === 'staff') owner(u)
    return { ok: 'Account created. Send this link to its owner so they can choose a password', link: await E.createMember({ role, full_name: f.str('full_name', 'the name', 100), phone: f.str('phone', 'the mobile number'), email: f.email('email') }, u.id) }
  })
}
export async function disableAction(_: ActionState, form: FormData): A { return staff(form, async (f, u) => { owner(u); await E.setDisabled(f.id('user'), f.on('on'), u.id) }) }

// ===== المنهج =====
const SECTIONS = ['', 'reading', 'logic', 'biology', 'chemistry', 'physics_math'] as const
export async function subjectAction(_: ActionState, form: FormData): A { return staff(form, (f, u) => C.saveSubject({ id: f.optId('id') ?? undefined, code: f.str('code', 'the code', 20), name: f.str('name', 'the name', 60), section: f.one('section', SECTIONS) || null, summary: f.opt('summary', 400), outcomes: f.opt('outcomes', 1500) }, u.id)) }
export async function subjectTeacherAction(_: ActionState, form: FormData): A { return staff(form, async (f, u) => C.setSubjectTeacher((await E.currentCohort()).id, f.id('subject'), f.id('teacher'), f.on('on'), u.id)) }
export async function chapterAction(_: ActionState, form: FormData): A { return staff(form, (f) => C.saveChapter({ id: f.optId('id') ?? undefined, subject_id: f.id('subject'), code: f.str('code', 'the code', 30), title: f.str('title', 'the name', 150) })) }
export async function checkpointAction(_: ActionState, form: FormData): A { return staff(form, async (f, u) => C.setCheckpoint(f.id('chapter'), f.on('on'), (await E.currentCohort()).id, u.id)) }
export async function lessonAction(_: ActionState, form: FormData): A { return staff(form, (f) => C.saveLesson({ id: f.optId('id') ?? undefined, chapter_id: f.id('chapter'), code: f.str('code', 'the code', 40), title: f.str('title', 'the name', 150) })) }
export async function uploadFileAction(_: ActionState, form: FormData): A {
  return staff(form, async (f, u) => {
    const file = await fromForm(form, 'file', 50)
    if (!file) throw invalid('Choose a file.')
    if (sniff(file.data) !== 'pdf') throw invalid('The file must be a PDF.')
    await C.addFile({ cohort_id: (await E.currentCohort()).id, lesson_id: f.id('lesson'), title: f.str('title', 'the file name', 100), key: await save('study', file.data, 'pdf') }, u.id)
    return 'File uploaded'
  })
}
export async function removeFileAction(_: ActionState, form: FormData): A { return staff(form, async (f) => { await C.removeFile(f.id('file')) }) }

// ===== الحصص =====
export async function sessionAction(_: ActionState, form: FormData): A {
  return staff(form, async (f, u) => {
    const id = f.optId('id') ?? undefined
    const start = f.time('start')
    const saved = await S.saveSession({ id, cohort_id: (await E.currentCohort()).id, lesson_id: f.id('lesson'), teacher_id: f.id('teacher'), start, end: new Date(start.getTime() + f.int('minutes', 'the duration', 15, 480) * 60_000), youtube: f.opt('youtube', 300) }, u.id)
    if (!id) redirect(`/staff/sessions/${saved}`)
  })
}
export async function startSessionAction(_: ActionState, form: FormData): A { return staff(form, async (f, u) => { await S.startSession(f.id('id'), u.id); return 'The class is live and students can see it' }) }
export async function endSessionAction(_: ActionState, form: FormData): A { return staff(form, async (f, u) => { await S.endSession(f.id('id'), u.id); return 'The class has ended and the quick quiz is open' }) }
export async function cancelSessionAction(_: ActionState, form: FormData): A { return staff(form, (f, u) => S.cancelSession(f.id('id'), u.id)) }
export async function recordingAction(_: ActionState, form: FormData): A { return staff(form, (f, u) => S.setRecording(f.id('id'), f.str('video', 'the video ID', 100), u.id)) }
export async function youtubeRemovedAction(_: ActionState, form: FormData): A { return staff(form, (f, u) => S.markYoutubeRemoved(f.id('id'), u.id)) }

// ===== الأسئلة =====
export async function importAction(_: ActionState, form: FormData): A {
  return staff(form, async (_f, u) => {
    const sheet = await fromForm(form, 'sheet', 10)
    if (!sheet) throw invalid('Choose an Excel file.')
    const zip = await fromForm(form, 'images', 50)
    redirect(`/staff/questions/import/${await Bank.previewImport(sheet, zip?.data ?? null, u.id)}`)
  })
}
export async function commitImportAction(_: ActionState, form: FormData): A { return staff(form, async (f, u) => `Saved ${await Bank.commitImport(f.id('id'), u.id)} questions`) }
export async function reviseQuestionAction(_: ActionState, form: FormData): A {
  return staff(form, async (f, u) => {
    const id = await Bank.reviseQuestion(f.id('id'), { stem: f.str('stem', 'the question', 6000), explanation: f.str('explanation', 'Explanation', 6000), topic: f.opt('topic', 150), level: f.one('level', ['easy', 'hard'] as const), options: [1, 2, 3, 4, 5].map((i) => f.str(`option_${i}`, `option ${i}`, 1000)) }, u.id)
    redirect(`/staff/questions/${id}`)
  })
}
export async function answerKeyAction(_: ActionState, form: FormData): A { return staff(form, async (f, u) => `Answer corrected, and ${await X.fixAnswerKey(f.id('id'), f.int('answer', 'the answer', 1, 5), u.id)} attempts were regraded`) }
export async function retireQuestionAction(_: ActionState, form: FormData): A { return staff(form, async (f, u) => { await Bank.retireQuestion(f.id('id'), u.id); redirect('/staff/questions') }) }

// ===== الامتحانات =====
export async function scheduleExamAction(_: ActionState, form: FormData): A {
  return staff(form, async (f, u) => {
    const kind = f.one('kind', ['subject', 'full'] as const)
    const cohort = await E.currentCohort()
    const base = { cohort_id: cohort.id, kind, subject_id: f.optId('subject'), opens_at: f.time('opens_at'), closes_at: f.time('closes_at') }
    const title = f.str('title', 'the name', 100)
    const times = f.int('repeat', 'the number of repeats', 1, 20)
    const every = f.one('every', ['7', '14'] as const)
    let first = 0
    for (let i = 0; i < times; i++) {
      // نفس الساعة في القاهرة حتى لو التوقيت الصيفي بدأ في النص
      const shift = async (d: Date) => (await sql<{ d: Date }[]>`SELECT ((${d}::timestamptz AT TIME ZONE 'Africa/Cairo') + ${i * Number(every)} * interval '1 day') AT TIME ZONE 'Africa/Cairo' AS d`)[0].d
      const id = await Cat.scheduleExam({ ...base, title: times > 1 ? `${title} ${i + 1}` : title, opens_at: await shift(base.opens_at), closes_at: await shift(base.closes_at) }, u.id)
      first ||= id
    }
    if (times === 1) redirect(`/staff/exams/${first}`)
    return `Scheduled ${times} exams`
  })
}
export async function generateFullAction(_: ActionState, form: FormData): A {
  return staff(form, async (f, u) => {
    const s = await Cat.generateFull(f.id('id'), u.id)
    return s.length ? { error: 'Not enough reserved full-mock questions: ' + s.map((x) => `${x.name} (${x.have} of ${x.need})`).join(', ') } : 'Paper generated. Review it, then publish'
  })
}
export async function publishFullAction(_: ActionState, form: FormData): A { return staff(form, async (f, u) => { await Cat.publishFull(f.id('id'), u.id); return 'Exam published' }) }
export async function deleteExamAction(_: ActionState, form: FormData): A { return staff(form, async (f, u) => { await Cat.deleteScheduled(f.id('id'), u.id); redirect('/staff/exams') }) }
export async function extendAllAction(_: ActionState, form: FormData): A { return staff(form, async (f, u) => `Extended for ${await X.extendAll(f.id('id'), f.int('minutes', 'the minutes', 1, 180), f.str('reason', 'the reason', 200), u.id)} running attempts`) }
export async function extendAttemptAction(_: ActionState, form: FormData): A { return staff(form, async (f, u) => { await X.extendAttempt(f.id('attempt'), f.int('minutes', 'the minutes', 1, 180), f.str('reason', 'the reason', 200), u.id); return 'The attempt is open until the new time' }) }

// ===== التقارير =====
export async function prepareReportsAction(_: ActionState, form: FormData): A { return staff(form, async () => { const n = await R.prepareParentReports(await E.currentCohort()); return n ? `Prepared ${n} messages` : 'Today’s messages are already prepared' }) }
export async function parentReportAction(_: ActionState, form: FormData): A { return staff(form, async (f, u) => { await R.setParentReport(f.id('id'), f.str('body', 'the message', 3000), f.on('sent'), u.id) }) }
export async function statementAction(_: ActionState, form: FormData): A { return staff(form, async (f, u) => { await R.issueStatement((await E.currentCohort()).id, f.id('teacher'), f.date('from', 'the start date'), f.date('to', 'the end date'), u.id); return 'Statement issued and saved' }) }

// ===== الإعدادات =====
export async function contactAction(_: ActionState, form: FormData): A { return staff(form, async (f) => { await saveContact({ whatsapp: f.opt('whatsapp', 30), email: f.email('email'), hours: f.opt('hours', 120) }); return 'Contact details saved' }) }
export async function cohortAction(_: ActionState, form: FormData): A {
  return staff(form, async (f, u) => {
    const id = f.optId('id')
    const c = {
      name: f.str('name', 'the name', 60), starts_on: f.date('starts_on', 'the course start'), ends_on: f.date('ends_on', 'the IMAT exam day'), second_due_on: f.date('second_due_on', 'the second payment date'), price_piastres: f.money('price', 'the price'),
      grace_days: f.int('grace_days', 'the grace days', 0, 60), reminder_days: f.int('reminder_days', 'the reminder days', 0, 60), teacher_change_days: f.int('teacher_change_days', 'the teacher switch days', 0, 60), qa_hours: f.int('qa_hours', 'the reply hours', 1, 168), share_starts_at_rank: f.int('share_starts_at_rank', 'the share start', 1, 1000),
    }
    if (c.ends_on <= c.starts_on) throw invalid('Exam day must be after the course starts.')
    await tx(async (t) => {
      if (id) await t`UPDATE cohorts SET ${t(c)} WHERE id = ${id}`
      else {
        await t`UPDATE cohorts SET is_current = false WHERE is_current`
        const [n] = await t<{ id: number }[]>`INSERT INTO cohorts ${t({ ...c, is_current: true })} RETURNING id`
        // الدفعة الجديدة بتبدأ بنفس مدرسين اللي قبلها
        await t`INSERT INTO subject_teachers SELECT ${n.id}, subject_id, teacher_id FROM subject_teachers WHERE cohort_id = (SELECT max(id) FROM cohorts WHERE id < ${n.id})`
      }
      await audit(t, u.id, 'cohort.save', 'cohorts', id, { name: c.name, ends_on: c.ends_on })
    })
  })
}
export async function examRuleAction(_: ActionState, form: FormData): A {
  return staff(form, async (f, u) => {
    const kind = f.one('kind', ['simple', 'hard', 'cumulative', 'daily_review', 'chapter', 'subject'] as const)
    await sql`UPDATE exam_rules SET question_count = ${f.int('questions', 'the question count', 1, 60)}, duration_seconds = ${f.int('minutes', 'the minutes', 1, 300) * 60}, max_attempts = ${f.int('attempts', 'the attempts', 1, 2)} WHERE kind = ${kind}`
    await audit(sql, u.id, 'exam_rule.save', 'exam_rules', null, { kind })
    return 'Saved. It applies to new exams'
  })
}
export async function unmuteAction(_: ActionState, form: FormData): A { return staff(form, (f, u) => Chat.unmute(f.id('cohort'), f.id('user'), u.id)) }
export async function reviewHiddenAction(_: ActionState, form: FormData): A { return staff(form, (f, u) => V.setHidden(f.id('id'), f.on('on'), u.id)) }
