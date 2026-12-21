import type { Page } from './types'

export interface TextItemLike {
  str?: string
  hasEOL?: boolean
  /** Font height reported by pdf.js, used to spot headings. */
  height?: number
}

/**
 * Rebuild the text of a page from pdf.js text items: joins words hyphenated at
 * line ends and links headings (larger type) to the text below with a colon.
 */
export function itemsToText(items: TextItemLike[]): string {
  let out = ''
  let height = 0
  for (const item of items) {
    const str = item.str ?? ''
    if (str.trim() && item.height) {
      if (height > item.height * 1.15 && /[\p{L}\p{N})]\s*$/u.test(out)) out = `${out.trimEnd()} : `
      height = item.height
    }
    out += str + (item.hasEOL ? '\n' : '')
  }
  return out
    .replace(/(\p{Ll})-\n(\p{Ll})/gu, '$1$2')
    .replace(/\s+/g, ' ')
    .trim()
}

interface PdfLike {
  numPages: number
  getPage(n: number): Promise<{ getTextContent(): Promise<{ items: object[] }> }>
}

export async function readPages(pdf: PdfLike, onProgress?: (done: number, total: number) => void): Promise<Page[]> {
  const pages: Page[] = []
  for (let n = 1; n <= pdf.numPages; n++) {
    const content = await (await pdf.getPage(n)).getTextContent()
    pages.push({ number: n, text: itemsToText(content.items) })
    onProgress?.(n, pdf.numPages)
  }
  return pages
}
