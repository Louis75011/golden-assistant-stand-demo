import { useEffect, useMemo, useRef, useState, type DragEvent, type FormEvent } from 'react'
import { IconDownload, IconInfo, IconReset, IconSend, IconUser } from './components/icons'
import { MailPreviewCard } from './components/mail_preview_card'
import { TemperatureBadge } from './components/temperature_badge'
import { exhibitorDoc, exhibitors, ROLE_LABELS, SECTORS, TIMELINE_LABELS } from './lib/catalog'
import { extractProfile, isQuestion, isSmallTalk } from './lib/extract'
import { deliveryMail, followUpMail, pageList } from './lib/mail'
import { loadPdf } from './lib/pdf_load'
import { qualify } from './lib/qualify'
import { answerFrom, buildIndex, pageRef, searchPassages, type Passage } from './lib/search'
import type { Doc, Profile, Role, Timeline } from './lib/types'

type Field = keyof Profile

interface Message {
  from: 'bot' | 'visitor'
  text: string
  sources?: Passage[]
}

const EMPTY: Profile = { sector: '', project: '', timeline: '', role: '' }

const PROMPTS: Record<Field, string> = {
  sector: 'Au fait, dans quel secteur travaillez-vous ?',
  project: 'En une phrase, quel est votre projet ?',
  timeline: 'À quelle échéance pourrait-il démarrer ?',
  role: 'Et quel est votre rôle dans la décision ?',
}
const ORDER: Field[] = ['sector', 'project', 'timeline', 'role']

const SUGGESTIONS: Record<string, string[]> = {
  aquilon: ['Quelle pression de service pour l’osmose inverse ?', 'Nous sommes une laiterie : avez-vous un exemple ?'],
  voltaia: ['Quelle garantie pour les batteries de chariots ?', 'Nous gérons un entrepôt : avez-vous converti une flotte ?'],
  calceo: ['Quelle résistance pour le mortier de réparation ?', 'Comment caler une machine ?'],
}

function greeting(doc: Doc): Message {
  const what =
    doc.kind === 'pdf'
      ? `J’ai lu « ${doc.name} » (${doc.pages.length} page${doc.pages.length > 1 ? 's' : ''}), sur votre appareil uniquement.`
      : `Bienvenue sur le stand. Je réponds à partir de « ${doc.name} ».`
  return { from: 'bot', text: `Bonjour ! ${what} Posez-moi votre question : je réponds en citant la page.` }
}

const firstDoc = exhibitorDoc(exhibitors[0])

export default function App() {
  const [doc, setDoc] = useState<Doc>(firstDoc)
  const [messages, setMessages] = useState<Message[]>([greeting(firstDoc)])
  const [profile, setProfile] = useState<Profile>(EMPTY)
  const [asked, setAsked] = useState<Field | null>(null)
  const [input, setInput] = useState('')
  const [questions, setQuestions] = useState(0)
  const [pages, setPages] = useState<number[]>([])
  const [handedOff, setHandedOff] = useState(false)
  const [loading, setLoading] = useState('')
  const [error, setError] = useState('')
  const [dragging, setDragging] = useState(false)
  const logRef = useRef<HTMLOListElement>(null)
  const loadId = useRef(0)
  const index = useMemo(() => buildIndex(doc), [doc])

  useEffect(() => {
    const log = logRef.current
    if (log && messages.length > 1) log.scrollTo({ top: log.scrollHeight, behavior: 'smooth' })
  }, [messages])

  // A PDF dropped beside the conversation must not replace the page with the browser's viewer.
  useEffect(() => {
    const block = (e: Event) => e.preventDefault()
    window.addEventListener('dragover', block)
    window.addEventListener('drop', block)
    return () => {
      window.removeEventListener('dragover', block)
      window.removeEventListener('drop', block)
    }
  }, [])

  const open = (next: Doc) => {
    loadId.current += 1
    setDoc(next)
    setMessages([greeting(next)])
    setProfile(EMPTY)
    setAsked(null)
    setInput('')
    setQuestions(0)
    setPages([])
    setHandedOff(false)
    setLoading('')
    setError('')
  }

  const openFile = async (file: File | undefined) => {
    if (!file) return
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      setError('Merci de déposer un fichier PDF.')
      return
    }
    const id = ++loadId.current
    setError('')
    setLoading('Lecture du PDF…')
    try {
      const next = await loadPdf(file, (done, total) => {
        if (id === loadId.current) setLoading(`Lecture du PDF : page ${done} sur ${total}`)
      })
      if (id === loadId.current) open(next)
    } catch (e) {
      if (id !== loadId.current) return
      setLoading('')
      setError(e instanceof Error ? e.message : 'Lecture impossible.')
    }
  }

  const drop = (e: DragEvent) => {
    e.preventDefault()
    setDragging(false)
    void openFile(e.dataTransfer.files[0])
  }

  /** Handles one visitor message: typed text, or a quick reply that sets a field. */
  const send = (raw: string, forced?: Partial<Profile>) => {
    const text = raw.trim()
    if (!text) return
    const question = !forced && isQuestion(text)
    const found: Partial<Profile> = forced ?? extractProfile(text, asked)
    // A plain reply to "what is your project?" is the project itself.
    if (!forced && !question && !isSmallTalk(text) && asked === 'project' && Object.keys(found).length === 0) found.project = text.slice(0, 160)

    const next: Profile = { ...profile }
    for (const key of ORDER) {
      const value = found[key]
      if (value && (forced || !next[key])) Object.assign(next, { [key]: value })
    }
    setProfile(next)

    const replies: Message[] = []
    const understood = Object.keys(found).length > 0
    if (question || !understood) {
      const hits = searchPassages(index, text)
      setQuestions((n) => n + 1)
      setPages((p) => [...new Set([...p, ...hits.map((h) => h.page)])])
      replies.push({ from: 'bot', text: answerFrom(hits), sources: hits })
    }
    const missing = ORDER.find((k) => !next[k]) ?? null
    const lead = understood && !question ? 'C’est noté. ' : ''
    if (missing) replies.push({ from: 'bot', text: lead + PROMPTS[missing] })
    else if (lead) replies.push({ from: 'bot', text: `${lead}Votre fiche est complète, merci !` })
    setAsked(missing)
    setMessages((prev) => [...prev, { from: 'visitor', text }, ...replies])
    setInput('')
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    send(input)
  }

  const quickReplies: { label: string; value: Partial<Profile> }[] =
    asked === 'sector' && !profile.sector
      ? SECTORS.map((s) => ({ label: s, value: { sector: s } }))
      : asked === 'timeline' && !profile.timeline
        ? (Object.keys(TIMELINE_LABELS) as Timeline[]).map((t) => ({ label: TIMELINE_LABELS[t], value: { timeline: t } }))
        : asked === 'role' && !profile.role
          ? (Object.keys(ROLE_LABELS) as Role[]).map((r) => ({ label: ROLE_LABELS[r], value: { role: r } }))
          : []

  const qualification =
    profile.timeline && profile.role
      ? qualify({ timeline: profile.timeline, role: profile.role, project: profile.project, questionsCount: questions, pagesCount: pages.length })
      : null

  const update = (patch: Partial<Profile>) => setProfile((p) => ({ ...p, ...patch }))

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="bg-ink text-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <p className="font-display text-xl font-bold leading-none sm:text-2xl">
            Assistant de stand <span className="text-lime">·</span> <span className="font-semibold text-[#d6d8d0]">démo</span>
          </p>
          <button type="button" onClick={() => open(doc)} className="btn border border-white/40 text-white hover:bg-white/10">
            <IconReset /> Nouveau visiteur
          </button>
        </div>
      </header>
      <p className="border-b border-ink/10 bg-lime-soft px-4 py-1.5 text-center text-sm font-semibold">Démonstrateur - données fictives</p>

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-4 px-4 py-5">
        <h1 className="sr-only">Assistant de stand : poser une question à un document</h1>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
          <section
            className={`card flex h-[75dvh] min-h-[480px] flex-col p-0 sm:p-0 ${dragging ? 'ring-4 ring-lime' : ''}`}
            aria-label="Conversation"
            onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
            onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragging(false) }}
            onDrop={drop}
          >
            <div className="space-y-2 border-b border-line px-4 py-3">
              <div className="flex flex-wrap items-center gap-2">
                <label htmlFor="source" className="sr-only">Document interrogé</label>
                <select
                  id="source"
                  className="field w-auto min-w-0 flex-1 text-sm"
                  value={doc.id}
                  onChange={(e) => open(exhibitorDoc(exhibitors.find((x) => x.id === e.target.value)!))}
                >
                  {doc.kind === 'pdf' && <option value={doc.id}>Votre PDF : {doc.name}</option>}
                  {exhibitors.map((e) => <option key={e.id} value={e.id}>Exposant fictif : {e.name}</option>)}
                </select>
                <label className="btn-accent cursor-pointer focus-within:outline-3">
                  Déposer un PDF
                  <input type="file" accept="application/pdf,.pdf" className="sr-only" onChange={(e) => { void openFile(e.target.files?.[0]); e.target.value = '' }} />
                </label>
              </div>
              <p className="text-xs text-muted">
                Glissez un PDF ici : il est lu dans votre navigateur, rien n’est envoyé.{' '}
                <a className="text-olive underline" href="/exemple-documentation.pdf" download>PDF d’exemple</a>
              </p>
              {loading && <p role="status" className="text-sm font-semibold">{loading}</p>}
              {error && <p role="alert" className="text-sm font-semibold text-hot">⚠ {error}</p>}
            </div>

            <ol ref={logRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-4" aria-live="polite" aria-label="Messages">
              {messages.map((m, i) => (
                <li key={i} className={`flex ${m.from === 'visitor' ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[92%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed sm:max-w-[85%] ${m.from === 'visitor' ? 'rounded-br-sm bg-ink text-white' : 'rounded-bl-sm border border-line bg-paper'}`}>
                    <span className="sr-only">{m.from === 'visitor' ? 'Visiteur : ' : 'Assistant : '}</span>
                    <p className="break-words whitespace-pre-line">{m.text}</p>
                    {m.sources?.map((s) => (
                      <details key={s.id} className="mt-2 rounded-md border border-line bg-white px-2 py-1 text-xs">
                        <summary className="cursor-pointer font-semibold text-olive">Voir la {pageRef(s)}</summary>
                        <p className="mt-1 max-h-48 overflow-y-auto break-words text-ink-2">{doc.pages.find((p) => p.number === s.page)?.text}</p>
                      </details>
                    ))}
                  </div>
                </li>
              ))}
            </ol>

            <div className="space-y-2 border-t border-line px-4 py-3">
              {quickReplies.length > 0 && (
                <div className="flex max-h-24 flex-wrap gap-2 overflow-y-auto" role="group" aria-label="Réponses rapides">
                  {quickReplies.map((r) => <button key={r.label} type="button" className="chip" onClick={() => send(r.label, r.value)}>{r.label}</button>)}
                </div>
              )}
              {questions === 0 && SUGGESTIONS[doc.id] && (
                <div className="flex flex-wrap gap-2" role="group" aria-label="Questions suggérées">
                  {SUGGESTIONS[doc.id].map((s) => <button key={s} type="button" className="chip text-left" onClick={() => send(s)}>{s}</button>)}
                </div>
              )}
              <form className="flex gap-2" onSubmit={submit}>
                <label htmlFor="message" className="sr-only">Votre message</label>
                <input id="message" className="field min-w-0 flex-1" placeholder="Votre question…" value={input} onChange={(e) => setInput(e.target.value)} autoComplete="off" />
                <button type="submit" className="btn-primary" disabled={!input.trim()} aria-label="Envoyer"><IconSend /></button>
              </form>
            </div>
          </section>

          <aside className="card space-y-3" aria-labelledby="sheet-title">
            <h2 id="sheet-title" className="flex items-center gap-2 text-xl font-bold"><IconUser /> Fiche visiteur</h2>
            <p className="flex gap-2 text-xs text-muted"><IconInfo width={16} height={16} className="shrink-0" /> Elle se remplit au fil de la conversation et reste modifiable.</p>
            <div>
              <label htmlFor="f-sector" className="label">Secteur</label>
              <select id="f-sector" className="field" value={profile.sector} onChange={(e) => update({ sector: e.target.value })}>
                <option value="">À préciser</option>
                {SECTORS.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="f-project" className="label">Projet</label>
              <textarea id="f-project" className="field min-h-20" placeholder="À préciser" value={profile.project} onChange={(e) => update({ project: e.target.value })} />
            </div>
            <div>
              <label htmlFor="f-timeline" className="label">Délai</label>
              <select id="f-timeline" className="field" value={profile.timeline} onChange={(e) => update({ timeline: e.target.value as Timeline | '' })}>
                <option value="">À préciser</option>
                {(Object.keys(TIMELINE_LABELS) as Timeline[]).map((t) => <option key={t} value={t}>{TIMELINE_LABELS[t]}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="f-role" className="label">Rôle</label>
              <select id="f-role" className="field" value={profile.role} onChange={(e) => update({ role: e.target.value as Role | '' })}>
                <option value="">À préciser</option>
                {(Object.keys(ROLE_LABELS) as Role[]).map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
              </select>
            </div>
            <div aria-live="polite">
              <p className="label">Température</p>
              {qualification ? (
                <>
                  <TemperatureBadge value={qualification.temperature} score={qualification.score} />
                  {qualification.reasons.length > 0 && <p className="mt-1 text-sm text-muted">Pourquoi : {qualification.reasons.join(', ').toLowerCase()}.</p>}
                </>
              ) : (
                <p className="text-sm text-muted">Calculée dès que le délai et le rôle sont connus.</p>
              )}
            </div>
            {pages.length > 0 && <p className="text-sm"><span className="font-semibold">Consulté :</span> {pageList(pages)}</p>}
            {handedOff ? (
              <p role="status" className="rounded-lg bg-lime-soft p-2 text-sm font-semibold">✓ Fiche transmise à un commercial (simulation).</p>
            ) : (
              <button type="button" className="btn-primary w-full" onClick={() => setHandedOff(true)}>Passer la main à un commercial</button>
            )}
          </aside>
        </div>

        {qualification && (
          <section aria-labelledby="mails-title" className="space-y-3">
            <h2 id="mails-title" className="flex items-center gap-2 text-2xl font-bold"><IconDownload /> Courriels préparés</h2>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <MailPreviewCard title="Courriel d'envoi" mail={deliveryMail(doc, pages)} />
              <MailPreviewCard title="Relance à J+3" mail={followUpMail(doc, profile, qualification.temperature)} />
            </div>
          </section>
        )}
      </main>

      <footer className="border-t border-line bg-white">
        <p className="mx-auto max-w-6xl px-4 py-4 text-center text-sm text-muted">Démonstrateur réalisé par Arx Systema - données fictives</p>
      </footer>
    </div>
  )
}
