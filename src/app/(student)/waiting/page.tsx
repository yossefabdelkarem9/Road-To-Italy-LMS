import Link from 'next/link'
import { redirect } from 'next/navigation'
import { Page } from '@/components/ui'
import { studentContext } from '@/lib/student'

const TEXT = {
  pending: ['حسابك مستني التفعيل', 'بياناتك وصلت. حوّل الدفعة الأولى وابعت الإيصال للفريق، وهيفعلوا حسابك. الصفحة دي هتفتح لوحدها بعدها.'],
  overdue: ['حسابك واقف لحد ما الدفعة تتسجل', 'ميعاد الدفعة عدى بأكتر من 3 أيام. حوّل المبلغ وابعت الإيصال للفريق، وحسابك هيفتح في نفس اللحظة. درجاتك وشغلك محفوظين.'],
  blocked: ['حسابك موقوف', 'كلم الفريق عشان تعرف السبب.'],
  ended: ['اشتراكك خلص', 'درجاتك لسه موجودة. لو هتعيد السنة الجاية، كلم الفريق للتجديد بنص التمن.'],
  cancelled: ['اشتراكك ملغي', 'لو ده حصل بالغلط، كلم الفريق.'],
}
export default async function Waiting() {
  const { enrollment } = await studentContext()
  if (enrollment.access === 'open') redirect('/learn')
  const [title, body] = TEXT[enrollment.access]
  return <Page title={title}><p className="max-w-prose">{body}</p><p className="flex gap-4"><Link className="link" href="/account">حسابي والدفعات</Link>{enrollment.access === 'ended' && <Link className="link" href="/progress">درجاتي</Link>}</p></Page>
}
