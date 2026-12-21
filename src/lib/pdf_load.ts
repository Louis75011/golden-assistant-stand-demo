// The legacy build also runs on older mobile browsers. Worker is served by the app itself.
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'
import { readPages } from './pdf_text'
import type { Doc } from './types'

export const MAX_BYTES = 25 * 1024 * 1024
export const MAX_PAGES = 300

/** Reads a PDF entirely in the browser: the file never leaves the device. */
export async function loadPdf(file: File, onProgress?: (done: number, total: number) => void): Promise<Doc> {
  if (file.size > MAX_BYTES) throw new Error('Ce fichier dépasse 25 Mo.')
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs')
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) })
  try {
    const pdf = await task.promise.catch(() => {
      throw new Error('Impossible de lire ce PDF (fichier abîmé ou protégé par mot de passe).')
    })
    if (pdf.numPages > MAX_PAGES) throw new Error(`Ce PDF dépasse ${MAX_PAGES} pages.`)
    const pages = await readPages(pdf, onProgress)
    if (!pages.some((p) => p.text.length > 0)) {
      throw new Error('Aucun texte dans ce PDF : il s’agit sans doute d’images numérisées.')
    }
    return { id: `pdf-${file.name}-${file.size}`, name: file.name, kind: 'pdf', pages }
  } finally {
    await task.destroy()
  }
}
