import { FULL_SECTIONS } from '@/modules/exams/catalog'

export type SectionKey = (typeof FULL_SECTIONS)[number]['section']
type Info = { color: string; summary: string; outcomes: string[] }

/** نص افتراضي لكل قسم من أقسام IMAT. الفريق يقدر يكتب بداله من صفحة المنهج */
const INFO: Record<SectionKey | 'other', Info> = {
  biology: {
    color: '#0d6a62', summary: 'The largest part of the IMAT. From cell structure and division to genetics and DNA, focused on what the exam asks.',
    outcomes: ['Understand the structure of the cell and what each part does', 'Solve genetics problems and Mendel’s laws step by step', 'Follow information from DNA to protein', 'Tell apart similar options in biology questions'],
  },
  chemistry: {
    color: '#6d3a86', summary: 'The general and organic chemistry you need for the IMAT, from atomic structure to moles and concentration.',
    outcomes: ['Calculate moles, concentration and dilution quickly', 'Balance equations and understand the reaction', 'Read the periodic table and predict how elements behave', 'Recognise organic compounds and their functional groups'],
  },
  physics_math: {
    color: '#1257b8', summary: 'The laws and problems that repeat on the IMAT, with the maths you need to solve them without a calculator.',
    outcomes: ['Choose the right law on the first read of the question', 'Solve motion, force and energy problems', 'Calculate without a calculator, in little time', 'Check units to catch mistakes'],
  },
  logic: {
    color: '#a34a14', summary: 'A reliable method for logic and problem solving, instead of guessing.',
    outcomes: ['Break down premises and reach the conclusion that must be true', 'Find the rule behind sequences and patterns', 'Turn the facts into a table or diagram that solves the question', 'Know when to skip a question and move on'],
  },
  reading: {
    color: '#40506b', summary: 'Reading and understanding English texts, with the vocabulary and general knowledge that open the exam.',
    outcomes: ['Find the main idea of a short text', 'Work out a word’s meaning from its context', 'Separate what the text says from what it implies', 'Grow your academic vocabulary'],
  },
  other: { color: '#0b2c61', summary: 'A supporting course in the IMAT programme.', outcomes: [] },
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
