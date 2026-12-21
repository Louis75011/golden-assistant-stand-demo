import { readFileSync } from 'node:fs'
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'
import { describe, expect, it } from 'vitest'
import { itemsToText, readPages } from './pdf_text'
import { buildIndex, searchPassages } from './search'

describe('itemsToText', () => {
  it('joins lines and hyphenated words', () => {
    expect(itemsToText([{ str: 'la mainte-', hasEOL: true }, { str: 'nance', hasEOL: true }, { str: 'annuelle' }])).toBe(
      'la maintenance annuelle',
    )
  })
})

describe('headings', () => {
  it('links a heading to its text', () => {
    expect(itemsToText([{ str: 'Garantie', hasEOL: true, height: 17 }, { str: 'Cinq ans.', height: 12 }])).toBe('Garantie : Cinq ans.')
  })
})

describe('sample PDF', () => {
  it('is read page by page and searchable', async () => {
    const data = new Uint8Array(readFileSync(new URL('../../public/exemple-documentation.pdf', import.meta.url)))
    const task = getDocument({ data })
    const pages = await readPages(await task.promise)
    await task.destroy()
    expect(pages).toHaveLength(4)
    const index = buildIndex({ id: 's', name: 's', kind: 'pdf', pages })
    expect(searchPassages(index, 'Quelle est la durée de la garantie ?')[0].page).toBe(4)
    expect(searchPassages(index, 'Quel est le niveau sonore ?')[0].page).toBe(2)
  })
})
