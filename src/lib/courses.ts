import { FULL_SECTIONS } from '@/modules/exams/catalog'

export type SectionKey = (typeof FULL_SECTIONS)[number]['section']
type Info = { color: string; summary: string; outcomes: string[] }

/** نص افتراضي لكل قسم من أقسام IMAT. الفريق يقدر يكتب بداله من صفحة المنهج */
const INFO: Record<SectionKey | 'other', Info> = {
  biology: {
    color: '#0d6a62', summary: 'أكبر جزء في IMAT. من تركيب الخلية والانقسام للوراثة والحمض النووي، بتركيز على اللي بييجي في الامتحان.',
    outcomes: ['تفهم تركيب الخلية ووظيفة كل جزء فيها', 'تحل مسائل الوراثة وقوانين مندل خطوة بخطوة', 'تتبع المعلومة من الـDNA للبروتين', 'تفرق بين الاختيارات المتشابهة في أسئلة الأحياء'],
  },
  chemistry: {
    color: '#6d3a86', summary: 'الكيميا العامة والعضوية اللي محتاجها في IMAT، من تركيب الذرة لحسابات المول والتركيز.',
    outcomes: ['تحسب المول والتركيز والتخفيف بسرعة', 'توزن المعادلات وتفهم التفاعل', 'تقرا الجدول الدوري وتتوقع سلوك العنصر', 'تتعرف على المركبات العضوية ومجموعاتها'],
  },
  physics_math: {
    color: '#1257b8', summary: 'القوانين والمسائل اللي بتتكرر في IMAT، والرياضة اللي محتاجها عشان تحلها من غير آلة حاسبة.',
    outcomes: ['تختار القانون الصح من أول قراية للسؤال', 'تحل مسائل الحركة والقوى والطاقة', 'تحسب من غير آلة حاسبة وفي وقت قليل', 'تراجع الوحدات عشان تكتشف الغلط'],
  },
  logic: {
    color: '#a34a14', summary: 'طريقة ثابتة لحل أسئلة المنطق وحل المشكلات، بدل التخمين.',
    outcomes: ['تفك المقدمات وتوصل للنتيجة اللي لازم تبقى صح', 'تلاقي قاعدة المتتاليات والأنماط', 'ترسم المعطيات في جدول أو شكل يحل السؤال', 'تعرف إمتى تسيب السؤال وتكمل'],
  },
  reading: {
    color: '#40506b', summary: 'قراية النصوص الإنجليزي وفهمها، والكلمات والمعلومات العامة اللي بتيجي في أول الامتحان.',
    outcomes: ['تطلع الفكرة الرئيسية من نص قصير', 'تفهم معنى الكلمة من سياقها', 'تفرق بين اللي النص قاله واللي بيلمح ليه', 'توسع مفرداتك الأكاديمية'],
  },
  other: { color: '#0b2c61', summary: 'مادة مكملة في كورس IMAT.', outcomes: [] },
}

export function courseInfo(s: { section: string | null; summary?: string | null; outcomes?: string | null }) {
  const key = (s.section && s.section in INFO ? s.section : 'other') as SectionKey | 'other'
  const base = INFO[key]
  return {
    key, color: base.color, summary: s.summary || base.summary,
    outcomes: s.outcomes ? s.outcomes.split('\n').map((x) => x.trim()).filter(Boolean) : base.outcomes,
    /** عدد أسئلة المادة في IMAT نفسه */
    imat: FULL_SECTIONS.find((x) => x.section === key)?.count ?? 0,
  }
}
export const FULL_TOTAL = FULL_SECTIONS.reduce((n, s) => n + s.count, 0)
