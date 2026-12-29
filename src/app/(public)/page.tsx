import { ChevronDown } from 'lucide-react'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { CourseCard } from '@/components/course-parts'
import { Icon, type IconName } from '@/components/icon'
import { TryQuestion } from '@/components/try-question'
import { courseInfo, FULL_TOTAL } from '@/lib/courses'
import { date, egp } from '@/lib/format'
import { getUser, HOME } from '@/lib/session'
import { courses, lessonCount } from '@/modules/courses'
import { currentCohort, splitPrice } from '@/modules/enrollment'
import { FULL_SECTIONS } from '@/modules/exams/catalog'

const STEPS: [IconName, string, string][] = [
  ['video', 'حصة لايف', 'تحضر مع مدرسك، ولو فاتتك التسجيل بينزل بعدها.'],
  ['exam', 'امتحان بسيط', 'أول ما الحصة تخلص، تتأكد إنك فهمت الأساس.'],
  ['file', 'ملف المذاكرة', 'ملخص الدرس، تذاكره بعد ما عرفت نقط ضعفك.'],
  ['target', 'امتحان صعب', 'أسئلة بمستوى IMAT، ومحاولة تانية على اللي غلطت فيه.'],
  ['chart', 'التراكمي', 'الدرس مع اللي قبله، عشان مفيش حاجة تتنسي.'],
]
const FAQ = [
  ['لو فاتتني الحصة اللايف؟', 'التسجيل بينزل على صفحة الحصة، وتقدر ترجعله في أي وقت لحد يوم الامتحان.'],
  ['بختار المدرس إزاي؟', 'وقت التسجيل بتختار مدرسك الأساسي في كل مادة. هو اللي بيرد على أسئلتك ويتابعك، وحصص باقي المدرسين متاحة ليك برضه.'],
  ['بدفع إزاي؟', 'بتحويل بنكي أو إنستاباي على دفعتين. الفريق بيفعّل حسابك أول ما الدفعة الأولى توصل.'],
  ['ينفع أدخل من الموبايل والكمبيوتر؟', 'أيوه. حسابك بيشتغل على جهازين، والمنصة معمولة للموبايل زي الكمبيوتر.'],
  ['ولي الأمر بيتابع إزاي؟', 'بيوصله تقرير أسبوعي على الواتساب فيه الحضور والدرجات.'],
]

export default async function Landing() {
  const user = await getUser()
  if (user) redirect(HOME[user.role])
  const cohort = await currentCohort().catch(() => null)
  const list = cohort ? await courses(cohort.id) : []
  const lessons = list.reduce((n, c) => n + lessonCount(c), 0)
  return <>
    <section className="bg-navy text-white">
      <div className="wrap grid items-center gap-10 py-12 lg:grid-cols-[1.1fr_1fr] lg:gap-16 lg:py-20">
        <div className="grid justify-items-start gap-6">
          <h1 className="!text-[2.1rem] !leading-tight sm:!text-5xl lg:!text-[3.4rem]"><span className="block">ادرس طب في إيطاليا.</span> <span className="block">ابدأ بـIMAT.</span></h1>
          <p className="max-w-xl text-lg text-white/85">كورس كامل بالعربي في كل مواد الامتحان: حصص لايف، وأسئلة بنظام IMAT بعد كل درس، ومدرس بيرد عليك.</p>
          <div className="flex flex-wrap gap-3"><Link className="btn btn-white btn-lg" href="/register">سجل في الكورس</Link><a className="btn btn-lg border-white/50 bg-transparent hover:bg-white/10" href="#courses">شوف الكورسات</a></div>
          {cohort && <p className="text-white/85">الدراسة من {date(cohort.starts_on)} لحد يوم الامتحان، {date(cohort.ends_on)}.</p>}
        </div>
        <TryQuestion />
      </div>
    </section>

    <section id="courses" className="wrap grid gap-8 py-16 lg:py-20">
      <div className="grid gap-2"><h2 className="!text-3xl">الكورسات المتاحة</h2>{list.length > 0 && <p className="text-lg text-soft">{list.length} مواد و{lessons} درس، كلهم في اشتراك واحد.</p>}</div>
      {list.length === 0 ? <p>التسجيل مقفول دلوقتي. الكورسات هتظهر هنا أول ما الدفعة الجديدة تفتح.</p> : <ul className="courses">{list.map((c) => <CourseCard key={c.id} c={c} />)}</ul>}
    </section>

    <section id="how" className="border-y border-line bg-paper py-16 lg:py-20">
      <div className="wrap grid gap-10"><div className="grid gap-2"><h2 className="!text-3xl">كل درس بيمشي في 5 خطوات</h2><p className="text-lg text-soft">كل خطوة بتفتح اللي بعدها، فدايمًا عارف تعمل إيه دلوقتي.</p></div>
        <ol className="grid gap-x-6 lg:grid-cols-5">{STEPS.map(([icon, t, d], i) => <li key={t} className="relative grid grid-cols-[3.5rem_1fr] gap-x-4 pb-8 last:pb-0 lg:grid-cols-1 lg:gap-y-4 lg:pb-0">
          {i < 4 && <span aria-hidden className="absolute start-7 top-14 h-full w-0.5 bg-azure/25 lg:start-14 lg:top-7 lg:h-0.5 lg:w-full" />}
          <span className="relative grid size-14 place-items-center rounded-full bg-azure text-white"><Icon name={icon} className="size-6" /></span><div className="grid content-start gap-1"><h3 className="!text-lg">{t}</h3><p className="text-soft">{d}</p></div></li>)}</ol></div>
    </section>

    <section id="imat" className="wrap grid gap-10 py-16 lg:py-20">
      <div className="grid gap-2"><h2 className="!text-3xl">شكل امتحان IMAT</h2><p className="max-w-prose text-lg text-soft">60 سؤال في 100 دقيقة. الصح بـ1.5، والغلط بيخصم 0.4، والفاضي بصفر. الشامل على المنصة بنفس التوزيع والوقت.</p></div>
      <div className="grid gap-5"><div className="flex h-24 gap-1 overflow-hidden rounded-lg" aria-hidden>{FULL_SECTIONS.map((s) => <span key={s.section} className="num grid min-w-0 place-items-center font-display text-xl font-semibold text-white sm:text-3xl" style={{ flexGrow: s.count, flexBasis: 0, background: courseInfo({ section: s.section }).color }}>{s.count}</span>)}</div>
        <ul className="flex flex-wrap gap-x-8 gap-y-3">{FULL_SECTIONS.map((s) => <li key={s.section} className="flex items-center gap-2"><span aria-hidden className="size-3.5 rounded-sm" style={{ background: courseInfo({ section: s.section }).color }} />{s.name}<b className="num font-semibold">{s.count} من {FULL_TOTAL}</b></li>)}</ul></div>
    </section>

    <section id="join" className="border-t border-line bg-paper py-16 lg:py-20">
      <div className="wrap grid items-start gap-10 lg:grid-cols-[1fr_1.2fr] lg:gap-16">
        <div className="grid gap-6 rounded-lg bg-navy p-6 text-white sm:p-8">
          <h2 className="!text-2xl">اشتراك واحد لكل المواد</h2>
          {cohort?.price_piastres ? <p><span className="num font-display text-4xl font-semibold">{egp(cohort.price_piastres)}</span><br /><span className="text-white/85">على دفعتين، الأولى {egp(splitPrice(cohort.price_piastres)[0])}</span></p> : <p className="text-white/85">كلم الفريق عشان تعرف سعر الدفعة الحالية.</p>}
          <ul className="grid gap-3">{['كل الحصص لايف ومسجلة لحد يوم الامتحان', 'امتحان بعد كل درس وشابتر ومادة', 'امتحانات شاملة بنفس نظام IMAT', 'مدرس أساسي في كل مادة بيرد على أسئلتك', 'تقرير أسبوعي لولي الأمر'].map((x) => <li key={x} className="flex gap-3"><Tick />{x}</li>)}</ul>
          <Link className="btn btn-white btn-lg" href="/register">سجل في الكورس</Link>
        </div>
        <div className="grid gap-4"><h2 className="!text-2xl">أسئلة بتتسأل كتير</h2><div className="divide-y divide-line border-y border-line">{FAQ.map(([q, a]) => <details key={q} className="acc"><summary className="py-4 font-medium">{q}<ChevronDown aria-hidden className="chev size-5 text-soft" /></summary><p className="max-w-prose pb-5 text-soft">{a}</p></details>)}</div></div>
      </div>
    </section>
  </>
}
const Tick = () => <svg viewBox="0 0 20 20" className="mt-1 size-5 shrink-0" aria-hidden><path d="m4 10.500 4 4 8-9" fill="none" stroke="currentColor" strokeWidth="2.500" strokeLinecap="round" strokeLinejoin="round" /></svg>
