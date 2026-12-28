/** أسئلة تجريبية إجاباتها محسوبة، عشان الفلو يتجرب من غير بنك حقيقي */
export type Demo = { stem: string; right: string; wrong: string[]; explanation: string; topic: string }
type Gen = (n: number) => Demo
const num = (right: number, wrong: number[], wrap = (x: string) => x) => {
  const f = (x: number) => wrap(String(Math.round(x * 1000) / 1000))
  const out: string[] = []
  // بدايل احتياطي لو اختيارين طلعوا زي بعض
  for (const w of [...wrong, right + 1, right + 2, right * 2 + 1, right + 5, right + 7]) if (f(w) !== f(right) && !out.includes(f(w))) out.push(f(w))
  return { right: f(right), wrong: out.slice(0, 4) }
}
const pick = <T,>(list: T[], n: number, k = 5) => Array.from({ length: k }, (_, i) => list[(n + i) % list.length])

const bio: Gen[] = [
  (n) => { const a = 11 + n / 2; return { topic: 'Chargaff rule', stem: `A double-stranded DNA molecule contains ${a}% adenine. What percentage of its bases is guanine?`, ...num(50 - a, [a, 100 - 2 * a, 100 - a, (100 - a) / 2], (x) => x + '%'), explanation: `A pairs with T, so A + T = ${2 * a}%. The remaining ${100 - 2 * a}% is shared equally by G and C: ${50 - a}% each.` } },
  (n) => { const c = 2 * (n + 4); return { topic: 'Meiosis', stem: `A diploid cell of an organism has ${c} chromosomes. How many chromosomes does each gamete contain after meiosis?`, ...num(c / 2, [c, c * 2, c / 2 + 2, c / 2 - 1]), explanation: `Meiosis halves the chromosome number, so each gamete has ${c}/2 = ${c / 2} chromosomes.` } },
  (n) => { const a = 40 + 3 * n; return { topic: 'Genetic code', stem: `A coding sequence of ${3 * a} nucleotides ends with a stop codon. How many amino acids does the polypeptide contain?`, ...num(a - 1, [a, a + 1, 3 * a, a - 3]), explanation: `${3 * a} nucleotides form ${a} codons. The stop codon does not code for an amino acid, so the polypeptide has ${a - 1}.` } },
  (n) => { const real = 5 * (n + 1), m = 1000 * ((n % 4) + 1); return { topic: 'Magnification', stem: `A cell is $${real}\\ \\mu m$ long. How long is its image in millimetres at a magnification of $\\times ${m}$?`, ...num(real * m / 1000, [real * m, real * m / 100, real * m / 10000, real + m], (x) => x + ' mm'), explanation: `Image = actual size × magnification = $${real} \\times ${m} = ${real * m}\\ \\mu m$, which is ${real * m / 1000} mm.` } },
  (n) => { const t = 80 * (n + 2); return { topic: 'Mendelian ratios', stem: `Two heterozygous plants (Aa × Aa) produce ${t} offspring. A is completely dominant. How many are expected to show the recessive phenotype?`, ...num(t / 4, [t / 2, 3 * t / 4, t / 8, t]), explanation: `Aa × Aa gives AA : Aa : aa = 1 : 2 : 1, so one quarter are aa: ${t}/4 = ${t / 4}.` } },
]
const chem: Gen[] = [
  (n) => { const m = (n + 2) / 2; return { topic: 'Moles', stem: `What is the mass of $${m}$ mol of water, $\\ce{H2O}$? (molar mass $18\\ g/mol$)`, ...num(m * 18, [18 / m, m * 10, m * 16, m * 36], (x) => x + ' g'), explanation: `$m = n \\times M = ${m} \\times 18 = ${m * 18}\\ g$.` } },
  (n) => { const p = (n % 6) + 1, c = Math.floor(n / 6) + 1; return { topic: 'pH', stem: `A solution is prepared by diluting $${c}$ mL of $1.0\\times10^{-${p}}\\ M$ $\\ce{HCl}$ to $${10 * c}$ mL. What is its pH?`, ...num(p + 1, [p, p - 1, 14 - p, p + 2]), explanation: `Diluting ten times gives $[\\ce{H+}] = 10^{-${p + 1}}\\ M$, so pH = ${p + 1}.` } },
  (n) => { const z = 11 + n, a = 2 * z + 3; return { topic: 'Atomic structure', stem: `An atom has atomic number ${z} and mass number ${a}. How many neutrons does it have?`, ...num(a - z, [z, a, a + z, a - z - 2]), explanation: `Neutrons = mass number − atomic number = ${a} − ${z} = ${a - z}.` } },
  (n) => { const v = 50 * (n + 1); return { topic: 'Dilution', stem: `What volume of water must be added to $${v}$ mL of a $2\\ M$ solution of $\\ce{NaCl}$ to obtain a $0.5\\ M$ solution?`, ...num(3 * v, [4 * v, 2 * v, v, 5 * v], (x) => x + ' mL'), explanation: `$C_1V_1 = C_2V_2$ gives $V_2 = ${4 * v}$ mL, so ${3 * v} mL of water must be added.` } },
  (n) => { const c = n + 3; return { topic: 'Hydrocarbons', stem: `How many hydrogen atoms are in one molecule of an open-chain alkane with ${c} carbon atoms?`, ...num(2 * c + 2, [2 * c, 2 * c - 2, c, 2 * c + 1]), explanation: `Alkanes follow $\\ce{C_nH_{2n+2}}$: $2 \\times ${c} + 2 = ${2 * c + 2}$.` } },
]
const phym: Gen[] = [
  (n) => { const v = 2 * n + 4, t = (n % 5) + 2; return { topic: 'Kinematics', stem: `A body starts from rest and accelerates uniformly at $${v}\\ m/s^2$. How far does it travel in $${t}\\ s$?`, ...num(v * t * t / 2, [v * t, v * t * t, v * t / 2, v + t], (x) => x + ' m'), explanation: `$s = \\frac{1}{2}at^2 = \\frac{1}{2} \\times ${v} \\times ${t}^2 = ${v * t * t / 2}\\ m$.` } },
  (n) => { const i = (n % 6) + 2, r = 3 * n + 5; return { topic: 'Ohm law', stem: `A current of $${i}\\ A$ flows through a $${r}\\ \\Omega$ resistor. What is the potential difference across it?`, ...num(i * r, [r / i, i + r, i * i * r, i / r], (x) => x + ' V'), explanation: `$V = IR = ${i} \\times ${r} = ${i * r}\\ V$.` } },
  (n) => { const a = n + 2, b = 3 * n + 1; return { topic: 'Derivatives', stem: `Let $f(x) = ${a}x^2 + ${b}x$. What is $f'(1)$?`, ...num(2 * a + b, [a + b, 2 * a, b, 2 * a + 2 * b]), explanation: `$f'(x) = ${2 * a}x + ${b}$, so $f'(1) = ${2 * a + b}$.` } },
  (n) => { const a = n + 1, b = n + 4; return { topic: 'Quadratics', stem: `What is the sum of the roots of $x^2 - ${a + b}x + ${a * b} = 0$?`, ...num(a + b, [-(a + b), a * b, b - a, -(a * b)]), explanation: `For $x^2 + px + q = 0$ the roots add up to $-p = ${a + b}$. They are ${a} and ${b}.` } },
  (n) => { const m = n + 2, v = (n % 5) * 2 + 2; return { topic: 'Energy', stem: `What is the kinetic energy of a $${m}\\ kg$ body moving at $${v}\\ m/s$?`, ...num(m * v * v / 2, [m * v, m * v * v, m * v / 2, m * m * v], (x) => x + ' J'), explanation: `$E_k = \\frac{1}{2}mv^2 = \\frac{1}{2} \\times ${m} \\times ${v}^2 = ${m * v * v / 2}\\ J$.` } },
]
const NOUNS = ['doctors', 'painters', 'students', 'sailors', 'poets', 'pilots', 'bakers', 'chemists', 'dancers', 'farmers', 'lawyers']
const logic: Gen[] = [
  (n) => { const a = n + 2, d = (n % 6) + 3; return { topic: 'Sequences', stem: `What is the next number in the sequence ${[0, 1, 2, 3].map((i) => a + i * d).join(', ')}, ...?`, ...num(a + 4 * d, [a + 5 * d, a + 4 * d - 1, a + 3 * d + 1, a + 4 * d + 2]), explanation: `Each term increases by ${d}: ${a + 3 * d} + ${d} = ${a + 4 * d}.` } },
  (n) => { const [a, b, c] = [NOUNS[n % 11], NOUNS[(n + 1 + (n % 5)) % 11], NOUNS[(n + 7) % 11]]; return { topic: 'Syllogisms', stem: `All ${a} are ${b}. No ${b} are ${c}. Which conclusion must be true?`, right: `No ${a} are ${c}`, wrong: [`Some ${a} are ${c}`, `All ${b} are ${a}`, `All ${c} are ${a}`, `Some ${c} are ${b}`], explanation: `Every one of the ${a} belongs to the ${b}, and no ${b} are ${c}, so no ${a} can be ${c}.` } },
  (n) => { const w = n + 3, d = (n % 4) + 2; return { topic: 'Work problems', stem: `${w} identical machines finish a job in ${2 * d} hours. How many hours would ${2 * w} machines need?`, ...num(d, [4 * d, 2 * d, d + 1, d / 2]), explanation: `Doubling the machines halves the time: ${2 * d}/2 = ${d} hours.` } },
]
const WORDS = [['rapid', 'fast'], ['ancient', 'very old'], ['scarce', 'in short supply'], ['reluctant', 'unwilling'], ['concise', 'brief'], ['fragile', 'easily broken'], ['abundant', 'plentiful'], ['hostile', 'unfriendly'], ['obscure', 'not well known'], ['candid', 'frank'], ['futile', 'pointless'], ['novel', 'new'], ['vital', 'essential'], ['meticulous', 'very careful'], ['ambiguous', 'open to more than one meaning'], ['benign', 'harmless'], ['lucid', 'clear'], ['tacit', 'unspoken'], ['arduous', 'very difficult'], ['frugal', 'economical']]
const SENTENCES = [(w: string) => `Which option is closest in meaning to “${w}”?`, (w: string) => `An author describes something as “${w}”. What does the author mean?`, (w: string) => `In a passage, the word “${w}” could best be replaced by:`]
const english: Gen[] = [
  (n) => { const [w, m] = WORDS[n % 20]; return { topic: 'Vocabulary', stem: SENTENCES[Math.floor(n / 20) % 3](w), right: m, wrong: pick(WORDS.map((x) => x[1]), n + 3, 4), explanation: `“${w}” means “${m}”.` } },
]
export const GENERATORS: Record<string, Gen[]> = { BIO: bio, CHEM: chem, PHYM: phym, LOGIC: logic, ENG: english }
/** السؤال رقم i في المادة. مفيش سؤالين بنفس النص */
export const demoQuestion = (subject: string, i: number) => { const g = GENERATORS[subject]; return g[i % g.length](Math.floor(i / g.length)) }
