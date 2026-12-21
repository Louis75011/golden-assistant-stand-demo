# golden-assistant-stand-demo

**Démo en ligne : https://golden-assistant-stand-demo.vercel.app**

> **Démonstrateur - données fictives.** Exposants et documents d'exemple sont inventés. Aucune clé d'API, aucun appel réseau sortant, aucun envoi réel.

Une seule vue conversationnelle : le visiteur d'un stand pose ses questions à un document, la réponse cite la page, et la fiche visiteur se remplit à côté.

## Déroulé de démonstration (3 minutes)

1. Déposer un PDF dans la conversation (ou cliquer sur « PDF d'exemple », puis le déposer). Sans PDF, trois exposants fictifs servent de repli.
2. Poser une question, puis ouvrir « Voir la page ».
3. Écrire une phrase sur soi : « Nous sommes une brasserie et je suis directeur. » La fiche se remplit.
4. Donner un projet et un délai : la température apparaît (▲ Chaud, ■ Tiède, ▼ Froid).
5. Lire l'aperçu du courriel d'envoi et de la relance J+3, puis « Passer la main à un commercial ».

## Ce qu'il faut savoir

- Le PDF est lu **dans le navigateur** (pdf.js). Il n'est ni envoyé ni conservé : recharger la page l'efface. La politique de sécurité (`vercel.json`) interdit toute connexion vers un autre domaine.
- Les réponses sont des extraits du document (recherche locale MiniSearch), pas du texte rédigé par un modèle d'IA.
- La fiche est remplie par des règles simples : elle reste modifiable à la main.
- Un PDF numérisé (images sans texte) n'est pas lisible. Limites : 25 Mo, 300 pages.

## Développement

```bash
pnpm install
pnpm dev
pnpm test
pnpm lint
pnpm build
node scripts/make_sample_pdf.mjs   # régénère le PDF d'exemple
```

Vite, React, TypeScript, Tailwind CSS, MiniSearch, pdf.js, Vitest, oxlint. Polices Barlow auto-hébergées. `noindex`, `robots.txt` et en-tête `X-Robots-Tag: noindex, nofollow`.

---

Démonstrateur réalisé par [Arx Systema](https://www.arx-systema.fr).
