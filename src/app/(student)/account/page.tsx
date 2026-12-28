import { changeTeacherAction } from '@/app/actions/student'
import { ActionForm } from '@/components/action-form'
import { Empty, Fold, Page, Section, Select, Tag } from '@/components/ui'
import { date, dateTime, egp } from '@/lib/format'
import { studentContext } from '@/lib/student'
import { listDevices } from '@/modules/auth'
import { canChangeTeacher, primaryTeachers, subjectOptions } from '@/modules/enrollment'
import { installmentsOf } from '@/modules/students'

export const metadata = { title: 'حسابي' }
export default async function Account() {
  const { user, enrollment: e, cohort } = await studentContext()
  const [inst, teachers, options, devices, window] = await Promise.all([installmentsOf(e.id), primaryTeachers(e.id), subjectOptions(cohort.id), listDevices(user.id), canChangeTeacher(e.id)])
  return (
    <Page title="حسابي" sub={<>{user.full_name} · <bdi dir="ltr" className="num">{user.phone}</bdi></>}>
      <Section title="الدفعات" note={`اشتراكك شغال لحد يوم امتحان IMAT، ${date(cohort.ends_on)}`}>
        {inst.length === 0 ? <Empty>هتظهر بعد تفعيل حسابك.</Empty> : <ul className="divide-y divide-line">{inst.map((i) => <li key={i.id} className="flex flex-wrap items-center justify-between gap-2 py-3"><span><b className="font-medium">الدفعة {i.number === 1 ? 'الأولى' : 'التانية'}</b> <span className="num">{egp(i.amount_piastres)}</span><br /><span className="text-sm text-soft">ميعادها {date(i.due_on)}</span></span>{i.paid >= i.amount_piastres ? <Tag tone="green">اتدفعت</Tag> : <Tag tone={i.late ? 'red' : 'amber'}>باقي {egp(i.amount_piastres - i.paid)}</Tag>}</li>)}</ul>}
        <p className="text-sm text-soft">الدفع بتحويل بنكي أو إنستاباي، وابعت الإيصال للفريق.</p>
      </Section>
      <Section title="مدرسينك" note={window.ok && e.access === 'open' ? `تقدر تغيّر مدرس كل مادة مرة واحدة لحد ${date(window.until)}` : 'لو محتاج تغيّر مدرس، كلم الفريق.'}>
        <ul className="divide-y divide-line">{teachers.map((t) => { const others = options.find((o) => o.id === t.subject_id)?.teachers.filter((x) => x.id !== t.teacher_id) ?? []
          return <li key={t.subject_id} className="grid gap-2 py-3"><span><b className="font-medium">{t.name_ar}</b> <span className="text-soft">{t.teacher}</span></span>
            {window.ok && e.access === 'open' && others.length > 0 && t.self_changes === 0 && <Fold title="غيّر المدرس"><ActionForm action={changeTeacherAction} submit="غيّر" button="btn btn-line" hidden={{ subject: t.subject_id }} confirm="التغيير مرة واحدة بس. متأكد؟"><Select label="المدرس الجديد" name="teacher">{others.map((o) => <option key={o.id} value={o.id}>{o.full_name}</option>)}</Select></ActionForm></Fold>}</li> })}</ul>
      </Section>
      <Section title="الأجهزة" note="حسابك بيشتغل على جهازين بس، وكل متصفح بيتحسب جهاز. لو غيرت موبايلك، كلم الفريق يمسح القديم.">
        <ul className="grid gap-2">{devices.map((d) => <li key={d.id} className="flex flex-wrap justify-between gap-2"><span>{d.label} {d.id === user.device_id && <Tag tone="green">الجهاز ده</Tag>}</span><span className="text-sm text-soft">آخر دخول {dateTime(d.last_seen_at)}</span></li>)}</ul>
      </Section>
    </Page>
  )
}
