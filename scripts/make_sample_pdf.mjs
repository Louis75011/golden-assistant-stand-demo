// Regenerates public/exemple-documentation.pdf (fictitious data): node scripts/make_sample_pdf.mjs
import { writeFileSync } from 'node:fs'
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib'

const PAGES = [
  ['Aérolys - compresseurs d’air industriels', 'Aérolys est une entreprise fictive. Elle conçoit des compresseurs à vis à vitesse variable pour les ateliers et les usines. La gamme couvre des puissances de 15 à 160 kW.'],
  ['Gamme AL-Vario : performances', 'Le compresseur AL-Vario 55 délivre un débit de 9,8 m3 par minute à 7,5 bar. La pression maximale est de 13 bar. Le niveau sonore est de 66 dB, ce qui permet une installation en atelier.'],
  ['Économies d’énergie', 'La vitesse variable réduit la consommation électrique de 25 à 35 % par rapport à un compresseur à vitesse fixe. La récupération de chaleur permet de produire de l’eau chaude à 70 °C pour le lavage.'],
  ['Maintenance et garantie', 'Un entretien est prévu toutes les 4 000 heures. La garantie est de 5 ans avec le contrat de maintenance. Une télésurveillance signale les fuites et les dérives de pression.'],
]

const doc = await PDFDocument.create()
const regular = await doc.embedFont(StandardFonts.Helvetica)
const bold = await doc.embedFont(StandardFonts.HelveticaBold)
for (const [title, text] of PAGES) {
  const page = doc.addPage([595, 842])
  page.drawRectangle({ x: 0, y: 772, width: 595, height: 70, color: rgb(0.11, 0.114, 0.106) })
  page.drawText(title, { x: 40, y: 800, size: 17, font: bold, color: rgb(1, 1, 1) })
  page.drawText(text, { x: 40, y: 720, size: 12, font: regular, maxWidth: 515, lineHeight: 18 })
}
doc.setTitle('Documentation Aérolys (fictive)')
writeFileSync(new URL('../public/exemple-documentation.pdf', import.meta.url), await doc.save())
