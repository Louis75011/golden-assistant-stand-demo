import type { Doc, Profile, Temperature } from './types'

export interface MailPreview {
  from: string
  to: string
  subject: string
  body: string
  when: string
}

const FROM = 'salon@exemple.invalid'
const TO = 'visiteur@exemple.invalid'

/** "page 2" or "pages 1, 3". */
export function pageList(pages: number[]): string {
  const sorted = [...new Set(pages)].sort((a, b) => a - b)
  return `${sorted.length > 1 ? 'pages' : 'page'} ${sorted.join(', ')}`
}

export function deliveryMail(doc: Doc, pages: number[]): MailPreview {
  const what = pages.length ? `${doc.name}, ${pageList(pages)}` : doc.name
  return {
    from: FROM,
    to: TO,
    subject: `Votre visite - ${doc.name}`,
    when: 'Immédiatement, après consentement',
    body: `Bonjour,

Merci pour votre visite sur notre stand.
Comme convenu, voici le document consulté :

- ${what}

Un membre de notre équipe reste à votre disposition pour étudier votre projet.

Bien cordialement,
L'équipe du stand

Désinscription en un clic : lien en bas de message.`,
  }
}

export function followUpMail(doc: Doc, profile: Profile, temperature: Temperature): MailPreview {
  const offer =
    temperature === 'chaud'
      ? 'Je vous propose un échange de 20 minutes avec un ingénieur d’application pour cadrer votre projet. Quel créneau vous conviendrait ?'
      : temperature === 'tiede'
        ? 'Si cela peut vous aider, nous pouvons vous transmettre un retour d’expérience proche de votre situation.'
        : 'Nous restons à votre disposition le jour où le sujet redeviendra d’actualité.'
  return {
    from: FROM,
    to: TO,
    subject: `Suite à votre visite - ${doc.name}`,
    when: 'J+3, après validation par un commercial',
    body: `Bonjour,

Avez-vous pu parcourir le document reçu après le salon ?
${profile.project ? `Vous nous aviez parlé de votre projet : « ${profile.project.replace(/[.\s]+$/, '')} ».\n` : ''}
${offer}

Bien cordialement,
L'équipe du stand`,
  }
}
