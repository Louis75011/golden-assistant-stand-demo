import { describe, expect, it } from 'vitest'
import { exhibitorDoc, exhibitors } from './catalog'
import { answerFrom, buildIndex, chunk, normalize, searchPassages } from './search'
import type { Doc } from './types'

const [aquilon, voltaia] = exhibitors.map(exhibitorDoc)

describe('normalize', () => {
  it('strips accents, case and stopwords', () => {
    expect(normalize('Réutilisation')).toBe('reutilisation')
    expect(normalize('les')).toBeNull()
    expect(normalize('membranes')).toBe('membrane')
  })
})

describe('chunk', () => {
  it('keeps every word and respects the size, even without punctuation', () => {
    const text = 'mot '.repeat(300).trim()
    const chunks = chunk(text, 100)
    expect(chunks.every((c) => c.length <= 100)).toBe(true)
    expect(chunks.join(' ')).toBe(text)
  })
})

describe('searchPassages', () => {
  it('finds the right page for a question', () => {
    expect(searchPassages(buildIndex(aquilon), 'Quelle pression de service pour l’osmose inverse ?')[0].page).toBe(3)
    expect(searchPassages(buildIndex(voltaia), 'garantie des batteries de chariots')[0].text).toContain('Garantie de 7 ans')
  })

  it('returns at most one passage per page', () => {
    const pages = searchPassages(buildIndex(aquilon), 'eau', 5).map((h) => h.page)
    expect(new Set(pages).size).toBe(pages.length)
  })

  it('returns nothing for an unrelated question or an empty document', () => {
    const empty: Doc = { id: 'x', name: 'x', kind: 'pdf', pages: [{ number: 1, text: '' }] }
    expect(searchPassages(buildIndex(voltaia), 'xylophone')).toHaveLength(0)
    expect(searchPassages(buildIndex(empty), 'garantie')).toHaveLength(0)
  })
})

describe('answerFrom', () => {
  it('cites the page', () => {
    const hits = searchPassages(buildIndex(voltaia), 'capacité du conteneur de stockage')
    expect(answerFrom(hits)).toContain('page 3 (Conteneur de stockage stationnaire VS-500)')
  })
  it('offers a hand-off when nothing is found', () => {
    expect(answerFrom([])).toContain('commercial')
  })
})
