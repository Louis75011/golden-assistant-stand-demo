import MiniSearch from 'minisearch'
import type { Doc } from './types'

export interface Passage {
  id: string
  page: number
  label: string
  text: string
}

const STOPWORDS = new Set(
  'le la les un une des du de au aux et ou en pour par sur avec sans dans est sont etes vous votre vos nous notre nos je me mon ma mes que qui quoi quel quelle quels quelles ce cet cette ces il elle on as avez avons ai pas ne plus moins se sa son ses leur leurs comme combien comment pourquoi quand estce peut pouvez peux puis faire fait avoir etre bonjour merci document'.split(
    ' ',
  ),
)

/** Lowercase, strip accents and punctuation, drop stopwords. */
export function normalize(term: string): string | null {
  const t = term
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '')
  if (t.length < 2 || STOPWORDS.has(t)) return null
  // Light French stemming: plural "s" / "x".
  return t.length > 4 ? t.replace(/(s|x)$/, '') : t
}

/** Cut a page into short passages made of whole sentences. */
export function chunk(text: string, max = 600): string[] {
  const sentences = text.replace(/\s+/g, ' ').trim().split(/(?<=[.!?])\s+/)
  const chunks: string[] = []
  let current = ''
  for (let s of sentences) {
    // Tables and lists may have no punctuation: hard cut on spaces.
    while (s.length > max) {
      const at = s.lastIndexOf(' ', max)
      const cut = at > 0 ? at : max
      if (current) chunks.push(current)
      current = ''
      chunks.push(s.slice(0, cut))
      s = s.slice(cut).trim()
    }
    if (current && current.length + s.length + 1 > max) {
      chunks.push(current)
      current = s
    } else {
      current = current ? `${current} ${s}` : s
    }
  }
  if (current) chunks.push(current)
  return chunks
}

export function passagesOf(doc: Doc): Passage[] {
  return doc.pages.flatMap((p) =>
    chunk(p.text).map((text, i) => ({ id: `${p.number}#${i}`, page: p.number, label: p.label ?? '', text })),
  )
}

export function buildIndex(doc: Doc): MiniSearch<Passage> {
  const index = new MiniSearch<Passage>({
    fields: ['label', 'text'],
    storeFields: ['page', 'label', 'text'],
    tokenize: (text) => text.split(/[\s'’\-,.;:()/?!«»"]+/),
    processTerm: (term) => normalize(term),
    searchOptions: {
      boost: { label: 1.5 },
      prefix: (term) => term.length > 3,
      fuzzy: (term) => (term.length > 4 ? 0.2 : false),
      combineWith: 'OR',
    },
  })
  index.addAll(passagesOf(doc))
  return index
}

/** Best passages for a question, at most one per page. */
export function searchPassages(index: MiniSearch<Passage>, query: string, limit = 2): Passage[] {
  const hits: Passage[] = []
  for (const r of index.search(query)) {
    if (hits.some((h) => h.page === r.page)) continue
    hits.push({ id: String(r.id), page: r.page, label: r.label, text: r.text })
    if (hits.length >= limit) break
  }
  return hits
}

export function pageRef(p: Pick<Passage, 'page' | 'label'>): string {
  return p.label ? `page ${p.page} (${p.label})` : `page ${p.page}`
}

/** Template answer that always cites the page. */
export function answerFrom(hits: Passage[]): string {
  if (hits.length === 0) {
    return 'Je ne trouve pas cette information dans le document. Je peux la transmettre à un commercial du stand, qui vous répondra précisément.'
  }
  const [first, second] = hits
  let answer = `D'après la ${pageRef(first)} : « ${first.text} »`
  if (second) answer += `\n\nÀ lire aussi : ${pageRef(second)}.`
  return answer
}
