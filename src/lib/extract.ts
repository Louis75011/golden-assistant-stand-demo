import type { Profile, Role, Timeline } from './types'

const plain = (s: string) =>
  s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/’/g, "'")

export function isQuestion(text: string): boolean {
  const raw = text.trim().toLowerCase()
  const t = plain(raw)
  return (
    t.includes('?') ||
    raw.startsWith('où ') ||
    /^(quel|quelle|quels|quelles|comment|combien|pourquoi|quand|est-ce|avez|pouvez|proposez|faites|que|qu')(?![a-z])/.test(t) ||
    /(a-t-il|a-t-elle|peut-on|avez-vous|pouvez-vous)(?![a-z])/.test(t)
  )
}

/** Small talk that must never be recorded as a project. */
export function isSmallTalk(text: string): boolean {
  return /^(merci|oui|non|ok|d'accord|bonjour|bonsoir|super|parfait|tres bien)( beaucoup| bien| merci)?[\s.!]*$/.test(plain(text.trim()))
}

/** True when the visitor talks about themselves, not about the product. */
const SELF = /\b(je|nous|on|notre|nos|mon|ma|chez nous)\b|\bj'/

const SECTOR_RULES: [string, RegExp][] = [
  ['Agroalimentaire', /agro-?alimentaire|laiterie|brasserie|abattoir|conserverie|boissons?\b/],
  ['Chimie et pharmacie', /chimie|chimique|pharma|cosmetique/],
  ['Logistique', /logistique|entrepots?\b|transporteur/],
  ['BTP et génie civil', /\bbtp\b|genie civil|travaux publics|\bchantiers?\b/],
  ['Énergie', /secteur de l'energie|producteur d'energie|reseau de chaleur|centrale electrique/],
  ['Collectivité', /collectivite|mairie|\bcommune\b|metropole|intercommunal/],
]

const ROLE_RULES: [Role, RegExp][] = [
  ['information', /je (ne )?(decide|choisis|signe) pas|je m'informe|etudiant|simple curieux|par curiosite/],
  ['decideur', /je decide|c'est moi qui (decide|signe|choisis)|je suis (le |la |l')?(directeur|directrice|gerant|gerante|dirigeant|dirigeante|pdg)|responsable des achats/],
  ['prescripteur', /je prescris|je recommande|bureau d'etudes|consultant|ingenieur conseil|maitre d'oeuvre/],
  ['utilisateur', /j'utilise|operateur|operatrice|technicien|chef d'atelier|responsable (de la )?maintenance/],
]

const NUMBERS: Record<string, number> = { un: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, neuf: 9, dix: 10, douze: 12, quinze: 15, 'dix-huit': 18 }

export function detectTimeline(text: string): Timeline | '' {
  const t = plain(text)
  if (/\bveille\b(?! (au|de la|du))|pas de projet|je me renseigne|simple information/.test(t)) return 'veille'
  const m = t.match(/(?:dans|sous|d'ici)(?: les)? (\d+|dix-huit|un|deux|trois|quatre|cinq|six|neuf|dix|douze|quinze) (semaines?|mois|ans?)(?![a-z])/)
  if (m) {
    const n = Number(m[1]) || NUMBERS[m[1]]
    const months = m[2].startsWith('semaine') ? n / 4 : m[2].startsWith('an') ? n * 12 : n
    if (months < 3) return 'moins-3-mois'
    if (months <= 6) return '3-6-mois'
    return months <= 12 ? '6-12-mois' : 'veille'
  }
  if (/urgent|des que possible|tout de suite|ce mois|ce trimestre/.test(t)) return 'moins-3-mois'
  if (/ce semestre|avant l'ete/.test(t)) return '3-6-mois'
  if (/l'an prochain|l'annee prochaine|cette annee|fin de l'annee/.test(t)) return '6-12-mois'
  return ''
}

/** Short replies accepted only right after the matching question was asked. */
const BARE_ROLES: [Role, RegExp][] = [
  ['decideur', /directeur|directrice|gerant|dirigeant|\bpdg\b|decideur|decideuse/],
  ['prescripteur', /prescripteur|prescriptrice|consultant|ingenieur/],
  ['utilisateur', /utilisateur|utilisatrice|technicien|maintenance|operateur/],
  ['information', /curieux|curieuse|visiteur|etudiant/],
]

/**
 * Rule-based reading of a visitor message: returns only the fields that were found.
 * `asked` is the field the assistant has just asked for: a short reply then counts.
 */
export function extractProfile(text: string, asked?: keyof Profile | null): Partial<Profile> {
  const found: Partial<Profile> = {}
  const sentences = text.split(/(?<=[.!?])\s+/)
  for (const sentence of sentences) {
    const t = plain(sentence)
    const replying = Boolean(asked) && !isQuestion(sentence)
    if (!SELF.test(t) && !replying) continue
    const sector = SECTOR_RULES.find(([, re]) => re.test(t))
    if (sector) found.sector = sector[0]
    const role = ROLE_RULES.find(([, re]) => re.test(t)) ?? (replying && asked === 'role' ? BARE_ROLES.find(([, re]) => re.test(t)) : undefined)
    if (role) found.role = role[0]
    const timeline = detectTimeline(sentence)
    if (timeline) found.timeline = timeline
    if (!sentence.includes('?') && /(?<!chef de )(?<!cheffe de )projet|nous (voulons|souhaitons|cherchons|envisageons|devons)|on (veut|cherche|voudrait|doit)|j'ai besoin|nous avons besoin/.test(t) && !/pas de projet/.test(t)) {
      found.project = sentence.trim().slice(0, 160)
    }
  }
  return found
}
