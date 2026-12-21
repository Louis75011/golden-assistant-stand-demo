export interface BrochureSection {
  heading: string
  text: string
}

export interface Exhibitor {
  id: string
  name: string
  short: string
  stand: string
  activity: string
  brochures: { id: string; type: string; title: string; sections: BrochureSection[] }[]
}

export interface Page {
  number: number
  /** Short label shown next to the page number (brochure title for the fictitious exhibitors). */
  label?: string
  text: string
}

export interface Doc {
  id: string
  name: string
  kind: 'exposant' | 'pdf'
  pages: Page[]
}

export type Timeline = 'moins-3-mois' | '3-6-mois' | '6-12-mois' | 'veille'
export type Role = 'decideur' | 'prescripteur' | 'utilisateur' | 'information'
export type Temperature = 'chaud' | 'tiede' | 'froid'

export interface Profile {
  sector: string
  project: string
  timeline: Timeline | ''
  role: Role | ''
}
