import { describe, expect, it } from 'vitest'
import { deliveryMail, followUpMail, pageList } from './mail'
import type { Doc } from './types'

const doc: Doc = { id: 'd', name: 'notice.pdf', kind: 'pdf', pages: [] }

describe('mails', () => {
  it('lists the cited pages once, in order', () => {
    expect(pageList([3, 1, 3])).toBe('pages 1, 3')
    expect(deliveryMail(doc, [2]).body).toContain('notice.pdf, page 2')
  })
  it('quotes the project without doubling the full stop', () => {
    const body = followUpMail(doc, { sector: '', project: 'Changer de compresseur.', timeline: 'veille', role: 'decideur' }, 'froid').body
    expect(body).toContain('« Changer de compresseur ».')
  })
})
