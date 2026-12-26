// Das Suchfenster (Lupe auf Heute, am PC Strg/⌘ + K). Durchsucht Seiten, Fächer, Projekte, Klausuren, Erinnerungen,
// Termine, Notizen, Freunde und Hobbys. Pfeiltasten wählen, Enter öffnet, Esc schließt.
// Der Offen-Zustand liegt auf Modulebene, damit jeder Knopf mit oeffneSuche() das Fenster öffnen kann.
// Das Fenster selbst wird erst beim Öffnen gemountet: leeres Feld, und die Daten werden nur dann geladen.
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { useNavigate } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { Search } from 'lucide-react'
import { db } from '../db'
import { heute, tagVon } from '../datum'
import { kurzDatum } from '../format'
import { lesbar } from '../darstellung'
import { SHEET_GLAS } from './Sheet'
import { useAbgang } from './bewegung'
import { ALLE_SEITEN, seiteZu } from './Dock'

// ---------- Offen-Zustand ----------

let offen = false
const hoerer = new Set<() => void>()
const setzeOffen = (wert: boolean) => {
  if (offen === wert) return
  offen = wert
  hoerer.forEach((h) => h())
}
const abonniere = (h: () => void) => {
  hoerer.add(h)
  return () => void hoerer.delete(h)
}

/** Öffnet das Suchfenster (für jeden Knopf). */
export const oeffneSuche = () => setzeOffen(true)

/** Das Tastenkürzel, so wie es angezeigt wird. */
export const SUCH_TASTE =
  typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent) ? '⌘ K' : 'Strg K'

// ---------- Treffer ----------

interface Treffer {
  id: string
  titel: string
  art: string // z. B. "Klausur"
  datum?: string // "JJJJ-MM-TT", wird neben der Art grau angezeigt
  pfad: string // Ziel, evtl. mit "?…"
  inTitel: boolean // mindestens ein Suchwort steht im Titel
}

const HOECHSTENS = 30
const klein = (t: string) => t.toLocaleLowerCase('de')

/** Erste nichtleere Zeile einer Notiz, ohne Überschrift- und Checklisten-Zeichen. */
function notizTitel(text: string) {
  const zeile = text.split('\n').find((z) => z.trim()) ?? ''
  return zeile.replace(/^\s*(#+\s*|- \[[ xX]\]\s*|[-*]\s+)/, '').trim() || 'Leere Notiz'
}

/** Sammelt alle durchsuchbaren Einträge. Die Reihenfolge innerhalb einer Art gilt bei gleichem Rang. */
async function ladeAlles() {
  const [faecher, projekte, klausuren, aufgaben, termine, notizen, freunde, hobbys, mahlzeiten, hausaufgaben, ziele, studium, studiumAufgaben] = await Promise.all([
    db.faecher.toArray(),
    db.projekte.toArray(),
    db.klausuren.toArray(),
    db.aufgaben.toArray(),
    db.termine.toArray(),
    db.notizen.toArray(),
    db.freunde.toArray(),
    db.hobbys.toArray(),
    db.mahlzeiten.toArray(),
    db.hausaufgaben.toArray(),
    db.ziele.toArray(),
    db.studiumOptionen.toArray(),
    db.studiumAufgaben.toArray(),
  ])
  return { faecher, projekte, klausuren, aufgaben, termine, notizen, freunde, hobbys, mahlzeiten, hausaufgaben, ziele, studium, studiumAufgaben }
}
type Daten = Awaited<ReturnType<typeof ladeAlles>>

/** Alle Einträge als (Titel, Volltext, Ziel). Der Volltext enthält zusätzlich Notizen, Orte usw. */
function eintraege(d: Daten) {
  const tag = heute()
  const fachName = new Map(d.faecher.map((f) => [f.id, f.name]))
  const liste: { t: Treffer; text: string }[] = []
  const neu = (id: string, titel: string, art: string, pfad: string, datum?: string, extra = '') =>
    liste.push({ t: { id, titel, art, datum, pfad, inTitel: false }, text: `${titel} ${extra}` })

  for (const s of ALLE_SEITEN) neu(`seite-${s.id}`, s.name, 'Seite', s.pfad)
  for (const f of [...d.faecher].sort((a, b) => (a.sortierung ?? 0) - (b.sortierung ?? 0))) neu(`fach-${f.id}`, f.name, 'Fach', `/schule/fach/${f.id}`)
  for (const p of d.projekte) neu(`projekt-${p.id}`, p.titel, 'Projekt', `/ziele/projekt/${p.id}`, p.deadline)
  for (const k of [...d.klausuren].sort((a, b) => b.datum.localeCompare(a.datum)))
    neu(`klausur-${k.id}`, k.titel, 'Klausur', k.fachId ? `/schule/fach/${k.fachId}` : '/schule', k.datum, `${k.stoff ?? ''} ${k.fachId ? (fachName.get(k.fachId) ?? '') : ''}`)
  // Erinnerungen: offene zuerst (nach Fälligkeit), dann erledigte
  const offene = d.aufgaben.filter((a) => !a.erledigt).sort((a, b) => (a.faellig ?? '9').localeCompare(b.faellig ?? '9'))
  const erledigte = d.aufgaben.filter((a) => a.erledigt).sort((a, b) => (b.faellig ?? '').localeCompare(a.faellig ?? ''))
  for (const a of [...offene, ...erledigte]) neu(`aufgabe-${a.id}`, a.titel, a.erledigt ? 'Erinnerung (erledigt)' : 'Erinnerung', '/erinnerungen', a.faellig, `${a.liste ?? ''} ${a.notiz ?? ''}`)
  // Termine: kommende zuerst (nächster oben), dann vergangene (jüngster oben)
  const kommend = d.termine.filter((x) => tagVon(x.start) >= tag).sort((a, b) => a.start.localeCompare(b.start))
  const vergangen = d.termine.filter((x) => tagVon(x.start) < tag).sort((a, b) => b.start.localeCompare(a.start))
  for (const x of [...kommend, ...vergangen]) neu(`termin-${x.id}`, x.titel, 'Termin', `/kalender?tag=${tagVon(x.start)}`, tagVon(x.start), `${x.ort ?? ''} ${x.notiz ?? ''}`)
  for (const n of [...d.notizen].sort((a, b) => (b.geaendert ?? b.erstellt).localeCompare(a.geaendert ?? a.erstellt)))
    neu(`notiz-${n.id}`, notizTitel(n.text), 'Notiz', `/notizen?notiz=${n.id}`, undefined, n.text)
  for (const f of d.freunde) neu(`freund-${f.id}`, f.name, 'Freund', '/freunde')
  for (const h of d.hobbys) neu(`hobby-${h.id}`, h.name, 'Hobby', '/hobbys')
  for (const z of d.ziele) neu(`ziel-${z.id}`, z.titel, 'Ziel', '/ziele')
  for (const h of [...d.hausaufgaben].sort((a, b) => Number(a.erledigt) - Number(b.erledigt) || b.faellig.localeCompare(a.faellig)))
    neu(`hausaufgabe-${h.id}`, h.titel, h.erledigt ? 'Hausaufgabe (erledigt)' : 'Hausaufgabe', h.fachId ? `/schule/fach/${h.fachId}` : '/schule', h.faellig, h.fachId ? (fachName.get(h.fachId) ?? '') : '')
  for (const o of d.studium) neu(`studium-${o.id}`, o.name, o.art === 'firma' ? 'Firma' : 'Hochschule', '/studium', undefined, `${o.ort ?? ''} ${o.notiz ?? ''}`)
  for (const a of d.studiumAufgaben) neu(`studiumaufgabe-${a.id}`, a.titel, a.erledigt ? 'Studium (erledigt)' : 'Studium', '/studium', a.datum)
  // Mahlzeiten zuletzt (es gibt viele): antippen öffnet den Tag in Ernährung
  for (const m of [...d.mahlzeiten].sort((a, b) => b.datum.localeCompare(a.datum))) neu(`mahlzeit-${m.id}`, m.name, 'Mahlzeit', `/ernaehrung?tag=${m.datum}`, m.datum)
  return liste
}

/** Jedes Wort muss vorkommen; Treffer im Titel zuerst; höchstens 30. Ohne Eingabe nur die Seiten. */
function suche(d: Daten, eingabe: string): Treffer[] {
  const alle = eintraege(d)
  const woerter = klein(eingabe).split(/\s+/).filter(Boolean)
  if (!woerter.length) return alle.filter((e) => e.t.art === 'Seite').map((e) => e.t).slice(0, HOECHSTENS)
  const treffer: Treffer[] = []
  for (const { t, text } of alle) {
    const voll = klein(text)
    if (!woerter.every((w) => voll.includes(w))) continue
    const titel = klein(t.titel)
    treffer.push({ ...t, inTitel: woerter.some((w) => titel.includes(w)) })
  }
  // Array.sort ist stabil: innerhalb von Titel-Treffern bleibt die Reihenfolge von oben
  return treffer.sort((a, b) => Number(b.inTitel) - Number(a.inTitel)).slice(0, HOECHSTENS)
}

// ---------- Fenster ----------

function Fenster() {
  const navigate = useNavigate()
  const [eingabe, setEingabe] = useState('')
  const [gewaehlt, setGewaehlt] = useState(0)
  const liste = useRef<HTMLDivElement>(null)
  const huelle = useRef<HTMLDivElement>(null)
  const fenster = useRef<HTMLDivElement>(null)
  useAbgang(huelle, fenster, 'fenster')
  const daten = useLiveQuery(ladeAlles, [])
  const treffer = useMemo(() => (daten ? suche(daten, eingabe) : []), [daten, eingabe])

  // Auswahl in Sicht scrollen
  useEffect(() => {
    liste.current?.querySelector(`[data-i="${gewaehlt}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [gewaehlt])

  function oeffne(t: Treffer | undefined) {
    if (!t) return
    setzeOffen(false)
    navigate(t.pfad)
  }

  function taste(e: React.KeyboardEvent) {
    if (e.nativeEvent.isComposing) return
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      if (!treffer.length) return
      setGewaehlt((g) => (e.key === 'ArrowDown' ? (g + 1) % treffer.length : (g - 1 + treffer.length) % treffer.length))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      oeffne(treffer[gewaehlt])
    }
  }

  return (
    // Der dunkle Schleier: Antippen schließt das Fenster
    <div
      ref={huelle}
      className="schleier fixed inset-0 z-[60] flex items-start justify-center bg-black/60 px-3 md:px-6 md:pt-[12vh]"
      style={{ paddingTop: 'calc(env(safe-area-inset-top) + 12px)' }}
      onClick={() => setzeOffen(false)}
    >
      <div
        ref={fenster}
        role="dialog"
        aria-modal="true"
        aria-label="Suche"
        onClick={(e) => e.stopPropagation()}
        className="fenster flex max-h-[min(640px,calc(100%-12px))] w-full max-w-xl flex-col overflow-hidden rounded-3xl"
        style={SHEET_GLAS}
      >
        <div className="flex shrink-0 items-center gap-2.5 border-b border-linie px-4">
          <Search size={18} className="shrink-0 text-grau" />
          <input
            autoFocus
            value={eingabe}
            onChange={(e) => {
              setEingabe(e.target.value)
              setGewaehlt(0)
            }}
            onKeyDown={taste}
            placeholder="Suchen"
            aria-label="Suchen"
            enterKeyHint="go"
            autoComplete="off"
            autoCorrect="off"
            className="h-14 min-w-0 flex-1 bg-transparent text-[17px] outline-none placeholder:text-grau"
          />
          <button type="button" onClick={() => setzeOffen(false)} className="tippbar min-h-9 shrink-0 px-1 text-[15px] text-grau">
            Abbrechen
          </button>
        </div>

        <div ref={liste} className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2" role="listbox" aria-label="Treffer">
          {daten && !treffer.length && <p className="px-3 py-6 text-center text-[15px] text-grau">Nichts gefunden.</p>}
          {treffer.map((t, i) => {
            const seite = seiteZu(t.pfad.split('?')[0])
            return (
              <button
                key={t.id}
                type="button"
                role="option"
                aria-selected={i === gewaehlt}
                data-i={i}
                onClick={() => oeffne(t)}
                onMouseMove={() => i !== gewaehlt && setGewaehlt(i)}
                className={`tippbar flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-left ${i === gewaehlt ? 'bg-karte2' : ''}`}
              >
                <seite.icon size={18} className="shrink-0" style={{ color: lesbar(seite.farbe) }} />
                <span className="min-w-0 flex-1 truncate text-[16px]">{t.titel}</span>
                <span className="shrink-0 text-[13px] text-grau">{t.datum ? `${t.art} · ${kurzDatum(t.datum)}` : t.art}</span>
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}

export default function Suche() {
  const istOffen = useSyncExternalStore(abonniere, () => offen)

  // Strg/⌘ + K schaltet um, Esc schließt
  useEffect(() => {
    const taste = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setzeOffen(!offen)
      } else if (e.key === 'Escape' && offen) setzeOffen(false)
    }
    window.addEventListener('keydown', taste)
    return () => window.removeEventListener('keydown', taste)
  }, [])

  return istOffen ? <Fenster /> : null
}
