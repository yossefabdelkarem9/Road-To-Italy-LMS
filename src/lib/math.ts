import katex from 'katex'
import 'katex/contrib/mhchem'

const escape = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const TOKEN = /\\\$|\$((?:\\.|[^$\\])+)\$/g

/** نص السؤال ← HTML آمن: كل حاجة بتتعمل لها escape، والمعادلات بس بتعدي على KaTeX. */
export function renderText(text: string, opts: { strict?: boolean } = {}): string {
  let out = ''
  let last = 0
  for (const m of text.matchAll(TOKEN)) {
    out += escape(text.slice(last, m.index))
    out += m[1] === undefined ? '$' : katex.renderToString(m[1], { throwOnError: !!opts.strict, trust: false, maxExpand: 200 })
    last = m.index + m[0].length
  }
  const rest = text.slice(last)
  if (opts.strict && rest.replaceAll('\\$', '').includes('$')) throw new Error('A $ sign without a closing one')
  return (out + escape(rest)).replace(/\n/g, '<br>')
}
