import { describe, expect, it } from 'vitest'
import { detectTimeline, extractProfile, isQuestion, isSmallTalk } from './extract'

describe('extractProfile', () => {
  it('reads sector, role, delay and project from a statement', () => {
    expect(
      extractProfile('Nous sommes une laiterie. Je suis directeur du site. Nous voulons réduire nos prélèvements d’eau dans deux mois.'),
    ).toEqual({
      sector: 'Agroalimentaire',
      role: 'decideur',
      timeline: 'moins-3-mois',
      project: 'Nous voulons réduire nos prélèvements d’eau dans deux mois.',
    })
  })

  it('ignores product questions that are not about the visitor', () => {
    expect(extractProfile('Avez-vous un exemple en laiterie ?')).toEqual({})
  })

  it('does not call someone a decision maker when they say they do not decide', () => {
    expect(extractProfile('Je ne décide pas.').role).toBe('information')
  })

  it('maps delays', () => {
    expect(detectTimeline('dans 5 mois')).toBe('3-6-mois')
    expect(detectTimeline('l’année prochaine')).toBe('6-12-mois')
    expect(detectTimeline('je fais de la veille')).toBe('veille')
    expect(detectTimeline('pas encore de date')).toBe('')
  })

  it('accepts short replies to the question just asked', () => {
    expect(extractProfile('Une brasserie', 'sector').sector).toBe('Agroalimentaire')
    expect(extractProfile('Dans 6 mois', 'timeline').timeline).toBe('3-6-mois')
    expect(extractProfile('Directeur', 'role').role).toBe('decideur')
    expect(extractProfile('Avez-vous un exemple en laiterie ?', 'sector')).toEqual({})
  })

  it('reads longer delays', () => {
    expect(detectTimeline('d’ici 2 ans')).toBe('veille')
    expect(detectTimeline('dans un an')).toBe('6-12-mois')
    expect(detectTimeline('dans les 3 mois')).toBe('3-6-mois')
    expect(detectTimeline('d’ici la fin de l’année')).toBe('6-12-mois')
  })

  it('does not mistake a job title or thanks for a project', () => {
    expect(extractProfile('Je suis chef de projet.').project).toBeUndefined()
    expect(isSmallTalk('Merci beaucoup !')).toBe(true)
    expect(isQuestion('Oui, nous voulons recycler nos eaux')).toBe(false)
    expect(isQuestion('Outillage pour la maintenance')).toBe(false)
    expect(isQuestion('Y a-t-il un SAV')).toBe(true)
  })

  it('recognises questions', () => {
    expect(isQuestion('Combien coûte la maintenance')).toBe(true)
    expect(isQuestion('Nous sommes une mairie.')).toBe(false)
  })
})
