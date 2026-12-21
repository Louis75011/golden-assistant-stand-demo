import raw from '../data/exhibitors.json'
import type { Doc, Exhibitor, Role, Timeline } from './types'

export const exhibitors = raw as Exhibitor[]

/** A fictitious exhibitor read as one file: each brochure is one page. */
export function exhibitorDoc(e: Exhibitor): Doc {
  return {
    id: e.id,
    name: `Documentation ${e.name}`,
    kind: 'exposant',
    pages: e.brochures.map((b, i) => ({
      number: i + 1,
      label: b.title,
      text: b.sections.map((s) => `${s.heading} : ${s.text}`).join(' '),
    })),
  }
}

export const SECTORS = [
  'Agroalimentaire',
  'Chimie et pharmacie',
  'Logistique',
  'BTP et génie civil',
  'Énergie',
  'Collectivité',
  'Autre industrie',
]

export const TIMELINE_LABELS: Record<Timeline, string> = {
  'moins-3-mois': 'Moins de 3 mois',
  '3-6-mois': '3 à 6 mois',
  '6-12-mois': '6 à 12 mois',
  veille: 'Simple veille',
}

export const ROLE_LABELS: Record<Role, string> = {
  decideur: 'Je décide',
  prescripteur: 'Je prescris ou recommande',
  utilisateur: "J'utilise au quotidien",
  information: "Je m'informe",
}
