'use server'
import { redirect } from 'next/navigation'
import { read, run, type ActionState } from '@/lib/action'
import { sql, tx } from '@/lib/db'
import { invalid, notFound } from '@/lib/errors'
import { fromForm, save, sniff } from '@/lib/storage'
import { audit } from '@/modules/audit'
import { createPasswordLink, revokeDevice, type User } from '@/modules/auth'
import * as Bank from '@/modules/bank'
import * as C from '@/modules/curriculum'
import * as E from '@/modules/enrollment'
import * as X from '@/modules/exams/attempts'
import * as Cat from '@/modules/exams/catalog'
import * as R from '@/modules/reports'
import * as S from '@/modules/sessions'

type F = ReturnType<typeof read>
/** كل عمليات الفريق بتعدي من هنا، فمفيش action من غير تأكد من الدور */
const staff = (form: FormData, fn: (f: F, u: User) => Promise<string | ActionState | void>) => run(['staff'], (u) => fn(read(form), u))
const owner = (u: User) => { if (!u.is_owner) throw invalid('العملية دي لصاحب المنصة بس.') }
const METHODS = ['instapay', 'bank_transfer', 'other'] as const
type A = Promise<ActionState>

// ===== الطلبة =====
export async function activateAction(_: ActionState, form: FormData): A {
  return staff(form, async (f, u) => {
    await E.activate(f.id('enrollment'), u.id, { total_piastres: f.money('total', 'السعر'), paid_piastres: f.money('paid', 'المبلغ المدفوع'), method: f.one('method', METHODS), reference: f.opt('reference', 100), paid_at: f.time('paid_at'), second_due_on: f.date('second_due_on', 'ميعاد الدفعة التانية') })
    return 'الحساب اتفعل'
  })
}
export async function paymentAction(_: ActionState, form: FormData): A {
  return staff(form, async (f, u) => {
    await E.recordPayment(f.id('installment'), u.id, { amount: f.money('amount', 'المبلغ'), method: f.one('method', METHODS), reference: f.opt('reference', 100), paid_at: f.time('paid_at') })
    return 'الدفعة اتسجلت'
  })
}
export async function reversePaymentAction(_: ActionState, form: FormData): A { return staff(form, (f, u) => E.reversePayment(f.id('payment'), u.id)) }
export async function dueDateAction(_: ActionState, form: FormData): A { return staff(form, (f, u) => E.setDueDate(f.id('installment'), f.date('due_on', 'الميعاد'), u.id)) }
export async function blockAction(_: ActionState, form: FormData): A { return staff(form, (f, u) => E.setBlocked(f.id('enrollment'), f.on('on'), u.id)) }
export async function cancelEnrollmentAction(_: ActionState, form: FormData): A { return staff(form, (f, u) => E.setCancelled(f.id('enrollment'), u.id)) }
export async function renewAction(_: ActionState, form: FormData): A { return staff(form, async (f, u) => { await E.renew(f.id('student'), u.id); return 'اتنقل للدفعة الحالية. فعّله من صفحته' }) }
export async function staffTeacherAction(_: ActionState, form: FormData): A { return staff(form, (f, u) => E.changeTeacher(f.id('enrollment'), f.id('subject'), f.id('teacher'), u)) }
export async function revokeDeviceAction(_: ActionState, form: FormData): A { return staff(form, async (f, u) => { await revokeDevice(f.id('device'), u.id); return 'الجهاز اتمسح' }) }
export async function passwordLinkAction(_: ActionState, form: FormData): A {
  return staff(form, async (f, u) => {
    const id = f.id('user')
    const [t] = await sql<{ role: string }[]>`SELECT role FROM users WHERE id = ${id}`
    if (!t) throw notFound()
    if (t.role === 'staff' && id !== u.id) owner(u)
    return { ok: 'ابعته لصاحبه بس. صالح 24 ساعة ومرة واحدة', link: await createPasswordLink(id, u.id) }
  })
}

// ===== الأعضاء =====
export async function memberAction(_: ActionState, form: FormData): A {
  return staff(form, async (f, u) => {
    const role = f.one('role', ['teacher', 'staff'] as const)
    if (role === 'staff') owner(u)
    return { ok: 'الحساب اتعمل. ابعت اللينك ده لصاحبه يختار كلمة السر', link: await E.createMember({ role, full_name: f.str('full_name', 'الاسم', 100), phone: f.str('phone', 'الموبايل'), email: f.email('email') }, u.id) }
  })
}
export async function disableAction(_: ActionState, form: FormData): A { return staff(form, async (f, u) => { owner(u); await E.setDisabled(f.id('user'), f.on('on'), u.id) }) }

// ===== المنهج =====
const SECTIONS = ['', 'reading', 'logic', 'biology', 'chemistry', 'physics_math'] as const
export async function subjectAction(_: ActionState, form: FormData): A { return staff(form, (f, u) => C.saveSubject({ id: f.optId('id') ?? undefined, code: f.str('code', 'الكود', 20), name: f.str('name', 'الاسم', 60), section: f.one('section', SECTIONS) || null, summary: f.opt('summary', 400), outcomes: f.opt('outcomes', 1500) }, u.id)) }
export async function subjectTeacherAction(_: ActionState, form: FormData): A { return staff(form, async (f, u) => C.setSubjectTeacher((await E.currentCohort()).id, f.id('subject'), f.id('teacher'), f.on('on'), u.id)) }
export async function chapterAction(_: ActionState, form: FormData): A { return staff(form, (f) => C.saveChapter({ id: f.optId('id') ?? undefined, subject_id: f.id('subject'), code: f.str('code', 'الكود', 30), title: f.str('title', 'الاسم', 150) })) }
export async function lessonAction(_: ActionState, form: FormData): A { return staff(form, (f) => C.saveLesson({ id: f.optId('id') ?? undefined, chapter_id: f.id('chapter'), code: f.str('code', 'الكود', 40), title: f.str('title', 'الاسم', 150) })) }
export async function uploadFileAction(_: ActionState, form: FormData): A {
  return staff(form, async (f, u) => {
    const file = await fromForm(form, 'file', 50)
    if (!file) throw invalid('اختار الملف.')
    if (sniff(file.data) !== 'pdf') throw invalid('الملف لازم يكون PDF.')
    await C.addFile({ cohort_id: (await E.currentCohort()).id, lesson_id: f.id('lesson'), title: f.str('title', 'اسم الملف', 100), key: await save('study', file.data, 'pdf') }, u.id)
    return 'الملف اترفع'
  })
}
export async function removeFileAction(_: ActionState, form: FormData): A { return staff(form, async (f) => { await C.removeFile(f.id('file')) }) }

// ===== الحصص =====
export async function sessionAction(_: ActionState, form: FormData): A {
  return staff(form, async (f, u) => {
    const id = f.optId('id') ?? undefined
    const start = f.time('start')
    const saved = await S.saveSession({ id, cohort_id: (await E.currentCohort()).id, lesson_id: f.id('lesson'), teacher_id: f.id('teacher'), start, end: new Date(start.getTime() + f.int('minutes', 'المدة', 15, 480) * 60_000), youtube: f.opt('youtube', 300) }, u.id)
    if (!id) redirect(`/staff/sessions/${saved}`)
  })
}
export async function startSessionAction(_: ActionState, form: FormData): A { return staff(form, async (f, u) => { await S.startSession(f.id('id'), u.id); return 'الحصة بدأت، والطلبة شايفينها' }) }
export async function endSessionAction(_: ActionState, form: FormData): A { return staff(form, async (f, u) => { await S.endSession(f.id('id'), u.id); return 'الحصة خلصت، والامتحان البسيط فتح' }) }
export async function cancelSessionAction(_: ActionState, form: FormData): A { return staff(form, (f, u) => S.cancelSession(f.id('id'), u.id)) }
export async function recordingAction(_: ActionState, form: FormData): A { return staff(form, (f, u) => S.setRecording(f.id('id'), f.str('video', 'رقم الفيديو', 100), u.id)) }
export async function youtubeRemovedAction(_: ActionState, form: FormData): A { return staff(form, (f, u) => S.markYoutubeRemoved(f.id('id'), u.id)) }

// ===== الأسئلة =====
export async function importAction(_: ActionState, form: FormData): A {
  return staff(form, async (_f, u) => {
    const sheet = await fromForm(form, 'sheet', 10)
    if (!sheet) throw invalid('اختار ملف الإكسل.')
    const zip = await fromForm(form, 'images', 50)
    redirect(`/staff/questions/import/${await Bank.previewImport(sheet, zip?.data ?? null, u.id)}`)
  })
}
export async function commitImportAction(_: ActionState, form: FormData): A { return staff(form, async (f, u) => `اتحفظ ${await Bank.commitImport(f.id('id'), u.id)} سؤال`) }
export async function reviseQuestionAction(_: ActionState, form: FormData): A {
  return staff(form, async (f, u) => {
    const id = await Bank.reviseQuestion(f.id('id'), { stem: f.str('stem', 'السؤال', 6000), explanation: f.str('explanation', 'الشرح', 6000), topic: f.opt('topic', 150), level: f.one('level', ['easy', 'hard'] as const), options: [1, 2, 3, 4, 5].map((i) => f.str(`option_${i}`, `الاختيار ${i}`, 1000)) }, u.id)
    redirect(`/staff/questions/${id}`)
  })
}
export async function answerKeyAction(_: ActionState, form: FormData): A { return staff(form, async (f, u) => `الإجابة اتصلحت، واتعاد تصحيح ${await X.fixAnswerKey(f.id('id'), f.int('answer', 'الإجابة', 1, 5), u.id)} محاولة`) }
export async function retireQuestionAction(_: ActionState, form: FormData): A { return staff(form, async (f, u) => { await Bank.retireQuestion(f.id('id'), u.id); redirect('/staff/questions') }) }

// ===== الامتحانات =====
export async function scheduleExamAction(_: ActionState, form: FormData): A {
  return staff(form, async (f, u) => {
    const kind = f.one('kind', ['subject', 'full'] as const)
    const cohort = await E.currentCohort()
    const base = { cohort_id: cohort.id, kind, subject_id: f.optId('subject'), opens_at: f.time('opens_at'), closes_at: f.time('closes_at') }
    const title = f.str('title', 'الاسم', 100)
    const times = f.int('repeat', 'عدد المرات', 1, 20)
    const every = f.one('every', ['7', '14'] as const)
    let first = 0
    for (let i = 0; i < times; i++) {
      // نفس الساعة في القاهرة حتى لو التوقيت الصيفي بدأ في النص
      const shift = async (d: Date) => (await sql<{ d: Date }[]>`SELECT ((${d}::timestamptz AT TIME ZONE 'Africa/Cairo') + ${i * Number(every)} * interval '1 day') AT TIME ZONE 'Africa/Cairo' AS d`)[0].d
      const id = await Cat.scheduleExam({ ...base, title: times > 1 ? `${title} ${i + 1}` : title, opens_at: await shift(base.opens_at), closes_at: await shift(base.closes_at) }, u.id)
      first ||= id
    }
    if (times === 1) redirect(`/staff/exams/${first}`)
    return `اتعمل ${times} امتحانات`
  })
}
export async function generateFullAction(_: ActionState, form: FormData): A {
  return staff(form, async (f, u) => {
    const s = await Cat.generateFull(f.id('id'), u.id)
    return s.length ? { error: 'أسئلة الشامل المحجوزة ناقصة: ' + s.map((x) => `${x.name} (${x.have} من ${x.need})`).join('، ') } : 'النموذج اتولد. راجعه وانشره'
  })
}
export async function publishFullAction(_: ActionState, form: FormData): A { return staff(form, async (f, u) => { await Cat.publishFull(f.id('id'), u.id); return 'الامتحان اتنشر' }) }
export async function deleteExamAction(_: ActionState, form: FormData): A { return staff(form, async (f, u) => { await Cat.deleteScheduled(f.id('id'), u.id); redirect('/staff/exams') }) }
export async function extendAllAction(_: ActionState, form: FormData): A { return staff(form, async (f, u) => `اتمدد لـ${await X.extendAll(f.id('id'), f.int('minutes', 'الدقايق', 1, 180), f.str('reason', 'السبب', 200), u.id)} محاولة شغالة`) }
export async function extendAttemptAction(_: ActionState, form: FormData): A { return staff(form, async (f, u) => { await X.extendAttempt(f.id('attempt'), f.int('minutes', 'الدقايق', 1, 180), f.str('reason', 'السبب', 200), u.id); return 'المحاولة مفتوحة للوقت الجديد' }) }

// ===== التقارير =====
export async function prepareReportsAction(_: ActionState, form: FormData): A { return staff(form, async () => { const n = await R.prepareParentReports(await E.currentCohort()); return n ? `اتجهز ${n} رسالة` : 'رسايل النهارده جاهزة بالفعل' }) }
export async function parentReportAction(_: ActionState, form: FormData): A { return staff(form, async (f, u) => { await R.setParentReport(f.id('id'), f.str('body', 'الرسالة', 3000), f.on('sent'), u.id) }) }
export async function statementAction(_: ActionState, form: FormData): A { return staff(form, async (f, u) => { await R.issueStatement((await E.currentCohort()).id, f.id('teacher'), f.date('from', 'من'), f.date('to', 'إلى'), u.id); return 'الكشف صدر واتحفظ' }) }

// ===== الإعدادات =====
export async function cohortAction(_: ActionState, form: FormData): A {
  return staff(form, async (f, u) => {
    const id = f.optId('id')
    const c = {
      name: f.str('name', 'الاسم', 60), starts_on: f.date('starts_on', 'بداية الكورس'), ends_on: f.date('ends_on', 'يوم امتحان IMAT'), second_due_on: f.date('second_due_on', 'ميعاد الدفعة التانية'), price_piastres: f.money('price', 'السعر'),
      grace_days: f.int('grace_days', 'أيام السماح', 0, 60), reminder_days: f.int('reminder_days', 'التنبيه قبلها', 0, 60), teacher_change_days: f.int('teacher_change_days', 'أيام تغيير المدرس', 0, 60), qa_hours: f.int('qa_hours', 'ساعات الرد', 1, 168), share_starts_at_rank: f.int('share_starts_at_rank', 'بداية النسبة', 1, 1000),
    }
    if (c.ends_on <= c.starts_on) throw invalid('يوم الامتحان لازم يكون بعد بداية الكورس.')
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
    await sql`UPDATE exam_rules SET question_count = ${f.int('questions', 'الأسئلة', 1, 60)}, duration_seconds = ${f.int('minutes', 'الدقايق', 1, 300) * 60}, max_attempts = ${f.int('attempts', 'المحاولات', 1, 2)} WHERE kind = ${kind}`
    await audit(sql, u.id, 'exam_rule.save', 'exam_rules', null, { kind })
    return 'اتحفظ. بيتطبق على الامتحانات الجديدة'
  })
}
