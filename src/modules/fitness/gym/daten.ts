// Gym-Logik ohne Anzeige: Übungsliste, Statistiken, Training starten/beenden, Export, Plan-Import.
import { db, type GymBewertung, type EinheitUebung, type GymEinheit, type GymPlan, type Messung, type ProgrammBezug, type Satz, type Uebung } from '../../../core/db'
import { heute, neueId } from '../../../core/datum'
import { ALIAS, KATALOG } from './katalog'

// ---------- Übungsliste ----------

export const GRUPPEN = ['Brust', 'Rücken', 'Schultern', 'Beine', 'Po', 'Bizeps', 'Trizeps', 'Bauch', 'Ganzkörper', 'Waden', 'Rumpf', 'Plyometrie', 'Explosiv & Hybrid', 'Isometrie', 'Reha · Knie', 'Reha · Sprunggelenk & Achilles', 'Reha · Schulter', 'Reha · Hüfte & Rumpf', 'Reha · Ellbogen & Handgelenk', 'Sonstiges']

export const MESSUNG_KURZ = { wdh: 'Wdh', zeit: 'Sek', strecke: 'm' } as const
export const messungKurz = (m?: Messung) => MESSUNG_KURZ[m ?? 'wdh']

/** Häufige Übungen, damit du nicht alles selbst anlegen musst. */
const STANDARD_UEBUNGEN: [string, string][] = [
  ['Bankdrücken', 'Brust'], ['Schrägbankdrücken (KH)', 'Brust'], ['Butterfly', 'Brust'], ['Dips', 'Brust'],
  ['Klimmzüge', 'Rücken'], ['Latzug', 'Rücken'], ['Rudern (LH)', 'Rücken'], ['Kabelrudern', 'Rücken'], ['Kreuzheben', 'Rücken'],
  ['Schulterdrücken', 'Schultern'], ['Seitheben', 'Schultern'], ['Face Pulls', 'Schultern'],
  ['Kniebeugen', 'Beine'], ['Beinpresse', 'Beine'], ['Beinstrecker', 'Beine'], ['Beinbeuger', 'Beine'], ['Ausfallschritte', 'Beine'], ['Wadenheben', 'Beine'],
  ['Rumänisches Kreuzheben', 'Po'], ['Hip Thrust', 'Po'],
  ['Bizepscurls', 'Bizeps'], ['Hammer Curls', 'Bizeps'],
  ['Trizepsdrücken (Kabel)', 'Trizeps'], ['French Press', 'Trizeps'],
  ['Plank', 'Bauch'], ['Beinheben hängend', 'Bauch'],
]

const KATALOG_STAND = 1

/**
 * Ergänzt fehlende Standard-Übungen (einmal pro Katalog-Stand, gelöschte kommen nicht wieder).
 * Zeit-Übungen wie Plank bekommen dabei ihre Messung, auch in schon gespeicherten Trainings.
 */
export async function standardUebungenAnlegen() {
  await db.transaction('rw', db.uebungen, db.gymEinheiten, db.einstellungen, async () => {
    const stand = (await db.einstellungen.get('uebungskatalog'))?.value as number | undefined
    if (stand === KATALOG_STAND) return
    const vorhanden = new Map((await db.uebungen.toArray()).map((u) => [u.name.toLowerCase(), u]))
    const unterAlias = new Set(Object.entries(ALIAS).flatMap(([anders, hier]) => (vorhanden.has(anders) ? [hier] : [])))
    const standard = STANDARD_UEBUNGEN.filter(([name]) => !unterAlias.has(name)) // "Kniebeuge" selbst angelegt? Dann kein zweites Mal
    const einheiten = await db.gymEinheiten.toArray()
    const zeitIds = new Set<string>()
    for (const [name, gruppe, messung] of [...KATALOG, ...standard] as [string, string, Messung?][]) {
      const alt = vorhanden.get(name.toLowerCase())
      if (!alt) {
        const neu = { id: neueId(), name, gruppe, messung }
        await db.uebungen.add(neu)
        vorhanden.set(name.toLowerCase(), neu)
      } else if (messung && !alt.messung) {
        const benutzt = einheiten.some((e) => e.uebungen.some((u) => u.uebungId === alt.id))
        if (messung === 'strecke' && benutzt) continue // alte Sätze könnten Wiederholungen sein
        await db.uebungen.update(alt.id, { messung })
        zeitIds.add(alt.id)
      }
    }
    for (const e of einheiten) {
      if (!e.uebungen.some((u) => zeitIds.has(u.uebungId))) continue
      await db.gymEinheiten.update(e.id, { uebungen: e.uebungen.map((u) => (zeitIds.has(u.uebungId) ? { ...u, messung: 'zeit' as const } : u)) })
    }
    await db.einstellungen.put({ key: 'uebungskatalog', value: KATALOG_STAND })
  })
}

/** Findet eine Übung nach Namen (Groß-/Kleinschreibung egal) oder legt sie an. */
export async function uebungNachName(name: string, gruppe = 'Sonstiges', messung?: Messung): Promise<string> {
  const gesucht = name.trim().toLowerCase()
  const alle = await db.uebungen.toArray()
  const finde = (n: string) => alle.find((u) => u.name.toLowerCase() === n)
  const vorhanden = finde(gesucht) ?? (ALIAS[gesucht] ? finde(ALIAS[gesucht].toLowerCase()) : undefined)
  if (vorhanden) return vorhanden.id
  const id = neueId()
  await db.uebungen.add({ id, name: name.trim(), gruppe, messung })
  return id
}

// ---------- Statistik ----------

/** Geschätztes Maximalgewicht für 1 Wiederholung (Epley-Formel): kg × (1 + Wdh / 30) */
export const e1rm = (kg: number, wdh: number) => (wdh <= 1 ? kg : kg * (1 + wdh / 30))

/**
 * Zählt der Satz für Bestleistungen? (abgehakt, kein Aufwärmsatz, kg und Wdh eingetragen)
 * 0 kg ist erlaubt: Das sind Übungen mit Körpergewicht (Klimmzüge, Dips).
 */
export const zaehlt = (s: Satz) => s.erledigt && s.typ !== 'aufwaermen' && s.kg !== undefined && s.kg >= 0 && (s.wdh ?? 0) > 0

export interface SatzMitDatum extends Satz {
  datum: string
  einheitId: string
}

/** Alle gezählten Sätze einer Übung, ältester zuerst. Optional nur aus Trainings vor einem Zeitpunkt. */
export function saetzeVon(einheiten: GymEinheit[], uebungId: string, vor?: string): SatzMitDatum[] {
  return einheiten
    .filter((e) => (!vor || e.start < vor) && e.ende)
    .sort((a, b) => a.start.localeCompare(b.start))
    .flatMap((e) =>
      e.uebungen
        .filter((u) => u.uebungId === uebungId)
        .flatMap((u) => u.saetze.filter(zaehlt).map((s) => ({ ...s, datum: e.start, einheitId: e.id }))),
    )
}

/** Schwerster Satz: höchstes Gewicht, bei Gleichstand mehr Wiederholungen. */
export function schwersterSatz(saetze: SatzMitDatum[]): SatzMitDatum | null {
  return saetze.reduce<SatzMitDatum | null>(
    (best, s) => (!best || s.kg! > best.kg! || (s.kg === best.kg && s.wdh! > best.wdh!) ? s : best),
    null,
  )
}

/** Letztes abgeschlossenes Training (vor einem Zeitpunkt), in dem die Übung vorkam. */
export function letzteEinheitMit(einheiten: GymEinheit[], uebungId: string, vor?: string): { einheit: GymEinheit; uebung: EinheitUebung } | null {
  const passend = einheiten
    .filter((e) => e.ende && (!vor || e.start < vor))
    .sort((a, b) => b.start.localeCompare(a.start))
    .find((e) => e.uebungen.some((u) => u.uebungId === uebungId && u.saetze.some(zaehlt)))
  if (!passend) return null
  return { einheit: passend, uebung: passend.uebungen.find((u) => u.uebungId === uebungId && u.saetze.some(zaehlt))! }
}

/** Letzter Arbeitssatz einer Übung (aus dem letzten Training). */
export function letzterSatz(einheiten: GymEinheit[], uebungId: string, vor?: string): Satz | null {
  const l = letzteEinheitMit(einheiten, uebungId, vor)
  if (!l) return null
  const gezaehlt = l.uebung.saetze.filter(zaehlt)
  return gezaehlt[gezaehlt.length - 1] ?? null
}

/** Volumen (kg × Wdh, ohne Aufwärmsätze) eines Trainings. */
export const volumen = (e: GymEinheit) =>
  e.uebungen.filter((u) => !u.messung).reduce((s, u) => s + u.saetze.filter(zaehlt).reduce((t, x) => t + x.kg! * x.wdh!, 0), 0)

/** Zahl für Eingabefelder und Sätze: 62.5 -> "62,5" */
export const zahlText = (n?: number) => (n === undefined ? '' : String(n).replace('.', ','))

/** "60 kg × 8", Körpergewicht "KG × 8", Zeit "45 s", Strecke mit Gewicht "24 kg × 40 m" */
export function satzText(s: Pick<Satz, 'kg' | 'wdh'> | null | undefined, messung?: Messung): string {
  if (!s || s.wdh === undefined) return '–'
  if (messung) return `${s.kg ? `${zahlText(s.kg)} kg × ` : ''}${s.wdh} ${messung === 'zeit' ? 's' : 'm'}`
  return s.kg === undefined ? '–' : `${s.kg === 0 ? 'KG' : `${zahlText(s.kg)} kg`} × ${s.wdh}`
}

/** Liest "6-8", "6–8" oder "10+" als Bereich. */
export function leseBereich(text?: string): { von: number; bis: number } | null {
  const n = text?.match(/\d+/g)?.map(Number) ?? []
  if (!n.length) return null
  const bis = n[1] ?? n[0]
  return { von: Math.min(n[0], bis), bis: Math.max(n[0], bis) }
}

/** Stand des Plan-Ziels: "geschafft" = alle Arbeitssätze oben im Bereich (Zeit fürs nächste Gewicht), "erreicht" = im Bereich. */
export function zielStand(u: EinheitUebung): 'geschafft' | 'erreicht' | 'offen' | null {
  const bereich = leseBereich(u.ziel)
  if (!bereich) return null
  const saetze = u.saetze.filter((s) => s.typ !== 'aufwaermen')
  if (!saetze.length || !saetze.every((s) => s.erledigt && (s.wdh ?? 0) >= bereich.von)) return 'offen'
  return saetze.every((s) => s.wdh! >= bereich.bis) ? 'geschafft' : 'erreicht'
}

/** Vorschlag für die Bewertung: gut, wenn mindestens die Hälfte der Planziele erreicht ist. Ohne Ziele kein Vorschlag. */
export function schlageBewertungVor(e: GymEinheit): GymBewertung | undefined {
  const stand = e.uebungen.map(zielStand).filter((x) => x !== null)
  if (!stand.length) return undefined
  return stand.filter((x) => x !== 'offen').length * 2 >= stand.length ? 'gut' : 'mittel'
}

// ---------- Training starten / beenden ----------

const neuerSatz = (vorher?: Pick<Satz, 'kg' | 'wdh'>, typ: Satz['typ'] = 'normal'): Satz => ({ id: neueId(), kg: vorher?.kg, wdh: vorher?.wdh, typ, erledigt: false })

/** Erledigte Aufwärmsätze vom letzten Mal, zum Vorbefüllen. */
const aufwaermVon = (u?: EinheitUebung) => u?.saetze.filter((s) => s.typ === 'aufwaermen' && s.erledigt) ?? []

/** Baut eine Übung fürs Training, vorbefüllt mit den Sätzen vom letzten Mal. */
export function baueUebung(
  einheiten: GymEinheit[],
  uebung: Pick<Uebung, 'id' | 'messung'>,
  v: { saetze?: number; aufwaermSaetze?: number; pauseSek?: number; ziel?: string; notiz?: string; kg?: number; vor?: string } = {},
): EinheitUebung {
  const letzte = letzteEinheitMit(einheiten, uebung.id, v.vor)?.uebung
  const vorher = letzte?.saetze.filter(zaehlt) ?? []
  const warm = aufwaermVon(letzte)
  return {
    id: neueId(),
    uebungId: uebung.id,
    messung: uebung.messung,
    pauseSek: v.pauseSek ?? 120,
    ziel: v.ziel,
    notiz: v.notiz,
    saetze: [
      ...Array.from({ length: v.aufwaermSaetze ?? 0 }, (_, i) => neuerSatz(warm[i], 'aufwaermen')),
      // letztes Mal (gleicher Satz) > Plan-Gewicht > leer
      ...Array.from({ length: v.saetze ?? 3 }, (_, i) => neuerSatz(vorher[i] ?? vorher[vorher.length - 1] ?? { kg: v.kg })),
    ],
  }
}

/** Startet ein Training: leer oder aus einem Plan. */
export async function starteTraining(plan?: GymPlan, programm?: ProgrammBezug): Promise<string> {
  const [einheiten, uebungen] = await Promise.all([db.gymEinheiten.toArray(), db.uebungen.toArray()])
  const id = neueId()
  await db.gymEinheiten.add({
    id,
    name: plan?.name ?? 'Freies Training',
    planId: plan?.id,
    programm,
    start: new Date().toISOString(),
    uebungen: (plan?.uebungen ?? []).map((p) =>
      baueUebung(einheiten, uebungen.find((u) => u.id === p.uebungId) ?? { id: p.uebungId }, { ...p, ziel: p.wdh }),
    ),
  })
  return id
}

/** Übung zu einem laufenden Training hinzufügen (3 Sätze, Werte vom letzten Mal). */
export async function uebungHinzufuegen(einheitId: string, uebungId: string) {
  const [einheit, alle, uebung] = await Promise.all([db.gymEinheiten.get(einheitId), db.gymEinheiten.toArray(), db.uebungen.get(uebungId)])
  if (!einheit || !uebung) return
  await db.gymEinheiten.update(einheitId, { uebungen: [...einheit.uebungen, baueUebung(alle, uebung, { vor: einheit.start })] })
}

/** Übung tauschen: gleiche Satzzahl, Werte vom letzten Mal der neuen Übung. Der Plan selbst bleibt, wie er ist. */
export async function uebungTauschen(einheitId: string, altId: string, uebungId: string) {
  const [einheit, alle, uebung] = await Promise.all([db.gymEinheiten.get(einheitId), db.gymEinheiten.toArray(), db.uebungen.get(uebungId)])
  if (!einheit || !uebung) return
  const uebungen = einheit.uebungen.map((u) => {
    if (u.id !== altId) return u
    const warm = u.saetze.filter((s) => s.typ === 'aufwaermen').length
    return baueUebung(alle, uebung, {
      saetze: Math.max(1, u.saetze.length - warm),
      aufwaermSaetze: warm,
      pauseSek: u.pauseSek,
      ziel: u.messung === uebung.messung ? u.ziel : undefined, // "8-12" passt nicht zu Sekunden
      vor: einheit.start,
    })
  })
  await db.gymEinheiten.update(einheitId, { uebungen, halten: undefined })
}

/**
 * Training beenden: Nicht abgehakte Sätze werden entfernt, und ein Eintrag in der
 * Workout-Liste angelegt (damit es im Fitness-Ring und in der Übersicht zählt).
 */
export async function beendeTraining(id: string, bewertung?: GymBewertung) {
  const e = await db.gymEinheiten.get(id)
  if (!e || e.ende) return
  const ende = new Date().toISOString()
  const uebungen = e.uebungen.map((u) => ({ ...u, saetze: u.saetze.filter((s) => s.erledigt) })).filter((u) => u.saetze.length > 0)
  await db.gymEinheiten.update(id, { ende, uebungen, bewertung, pauseEnde: undefined, pauseGesamt: undefined, halten: undefined })
  await db.workouts.put({
    id: `gym:${id}`,
    quelle: 'manuell',
    art: 'Gym',
    start: e.start,
    dauerMin: Math.max(1, Math.round((Date.parse(ende) - Date.parse(e.start)) / 60000)),
  })
}

/** Training löschen (inkl. Eintrag in der Workout-Liste). */
export async function loescheTraining(id: string) {
  await db.gymEinheiten.delete(id)
  await db.workouts.delete(`gym:${id}`)
}

// ---------- Export (zum Analysieren) ----------

/**
 * CSV mit einer Zeile pro Satz. Ideal zum Analysieren (z. B. von Claude oder in Excel/Numbers).
 * Spalten: Datum;Training;Übung;Muskelgruppe;Satz;Typ;kg;Wdh;Volumen;e1RM;Pause_s;Notiz;Messung (bei Sek und m steht der Wert unter Wdh)
 */
export async function gymCsv(): Promise<string> {
  const [einheiten, uebungen] = await Promise.all([db.gymEinheiten.orderBy('start').toArray(), db.uebungen.toArray()])
  const name = new Map(uebungen.map((u) => [u.id, u]))
  const zahl = (n?: number) => (n === undefined ? '' : String(Math.round(n * 10) / 10).replace('.', ','))
  const zeilen = ['Datum;Uhrzeit;Training;Übung;Muskelgruppe;Satz;Typ;kg;Wdh;Volumen;e1RM;Pause_s;Notiz;Messung']
  for (const e of einheiten.filter((x) => x.ende)) {
    const d = new Date(e.start)
    for (const u of e.uebungen) {
      u.saetze.forEach((s, i) => {
        const vol = !u.messung && s.kg && s.wdh ? s.kg * s.wdh : undefined
        zeilen.push(
          [
            d.toLocaleDateString('sv-SE'), // JJJJ-MM-TT
            d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }),
            e.name,
            name.get(u.uebungId)?.name ?? '?',
            name.get(u.uebungId)?.gruppe ?? '',
            i + 1,
            s.typ,
            zahl(s.kg),
            s.wdh ?? '',
            zahl(vol),
            !u.messung && s.kg && s.wdh ? zahl(e1rm(s.kg, s.wdh)) : '',
            u.pauseSek,
            (u.notiz ?? '').replace(/[;\n]/g, ' '),
            messungKurz(u.messung),
          ].join(';'),
        )
      })
    }
  }
  return zeilen.join('\n')
}

/** Kompletter Export als JSON (Übungen, Pläne, Trainings mit Übungsnamen). */
export async function gymJson(): Promise<string> {
  const [einheiten, uebungen, plaene] = await Promise.all([db.gymEinheiten.orderBy('start').toArray(), db.uebungen.toArray(), db.gymPlaene.toArray()])
  const name = (id: string) => uebungen.find((u) => u.id === id)?.name ?? '?'
  return JSON.stringify(
    {
      app: 'life-dashboard',
      typ: 'gym-export',
      exportiert: new Date().toISOString(),
      plaene: plaene.map((p) => ({ name: p.name, notiz: p.notiz, uebungen: p.uebungen.map((u) => ({ ...u, uebung: name(u.uebungId) })) })),
      trainings: einheiten
        .filter((e) => e.ende)
        .map((e) => ({ name: e.name, start: e.start, ende: e.ende, notiz: e.notiz, uebungen: e.uebungen.map((u) => ({ uebung: name(u.uebungId), messung: u.messung, pauseSek: u.pauseSek, notiz: u.notiz, saetze: u.saetze.map(({ kg, wdh, typ }) => ({ kg, wdh, typ })) })) })),
    },
    null,
    1,
  )
}

export const exportDateiname = (endung: string) => `gym-export-${heute()}.${endung}`

// ---------- Plan-Import (z. B. Pläne, die Claude für dich schreibt) ----------
//
// Format:
// {
//   "typ": "life-dashboard-gymplan",
//   "plaene": [
//     { "name": "Push A", "notiz": "…",
//       "uebungen": [ { "uebung": "Bankdrücken", "gruppe": "Brust", "saetze": 4, "wdh": "6-8", "kg": 60, "pauseSek": 150, "notiz": "…" } ] }
//   ]
// }
// Pläne mit gleichem Namen werden ersetzt (also aktualisiert), neue Übungen automatisch angelegt.

//
// Zusätzlich wird das "Übersicht"-Format verstanden (z. B. aus Notion oder einem anderen Chat):
// { "trainingstage": [ { "tag": "Montag", "training": "Push", "start": "14:30", "ende": "16:00", "hinweis": "…",
//     "pausiert": false, "uebungen": [ { "uebung": "…", "saetze": 3, "wiederholungen": "4–6", "hinweis": "…",
//     "zuletzt": { "datum": "2026-10-02", "gewicht_kg": 35, "wdh_pro_satz": [10, 10, 10] }, "naechstes_mal": "…" } ] } ] }
// Die "zuletzt"-Werte werden als vergangene Trainings angelegt, damit "Letztes Mal" sofort funktioniert.

type Roh = Record<string, unknown>
const text = (x: unknown) => (x === undefined || x === null || x === '' ? undefined : String(x))

/** Rät die Muskelgruppe aus dem Übungsnamen (für neu angelegte Übungen). */
export function rateGruppe(name: string): string {
  const n = name.toLowerCase()
  if (/bank|brust|butterfly|dips|fliegende|chest/.test(n)) return 'Brust'
  if (/klimm|rudern|row|latzug|lat|rücken|rueck|pull ?up|kreuzheben(?!.*rumän)/.test(n)) return 'Rücken'
  if (/schulter|seitheben|face pull|military|overhead|frontheben/.test(n)) return 'Schultern'
  if (/rumän|hip thrust|glute|po\b/.test(n)) return 'Po'
  if (/knie|squat|bein|waden|ausfall|box jump|sprung|lunge|trap-bar/.test(n)) return 'Beine'
  if (/bizeps|curl/.test(n)) return 'Bizeps'
  if (/trizeps|french|skull|pushdown/.test(n)) return 'Trizeps'
  if (/bauch|plank|crunch|core|sit-?up/.test(n)) return 'Bauch'
  return 'Sonstiges'
}

/** Pause aus einem Hinweis lesen ("2–3 min Pause" -> 180 s) oder aus den Wiederholungen schätzen. */
function ratePause(wdh: string, hinweis?: string): number {
  const min = hinweis?.match(/(\d+)\s*(?:[–-]\s*(\d+))?\s*min/)
  if (min) return Number(min[2] ?? min[1]) * 60
  const untere = parseInt(wdh, 10)
  return untere <= 6 ? 180 : untere <= 10 ? 120 : 90
}

interface PlanEingabe {
  name: string
  notiz?: string
  uebungen: { uebung: string; gruppe?: string; saetze: number; wdh: string; kg?: number; pauseSek?: number; notiz?: string }[]
  /** Vergangene Trainings: pro Datum die Sätze je Übung */
  historie: { datum: string; start?: string; ende?: string; saetze: { uebung: string; kg?: number; wdh: number[] }[] }[]
}

/** Wandelt das "trainingstage"-Format in unsere Plan-Struktur um. */
function ausTrainingstagen(tage: Roh[]): PlanEingabe[] {
  return tage.map((t, i) => {
    const uebungen = ((t.uebungen as Roh[]) ?? []).map((u) => {
      const wdh = String(u.wiederholungen ?? u.wdh ?? '8-12').replace('–', '-')
      const zuletzt = u.zuletzt as Roh | null | undefined
      const kgZuletzt = zuletzt ? Number(zuletzt.gewicht_kg) : NaN
      return {
        uebung: String(u.uebung ?? u.name ?? 'Übung'),
        saetze: Number(u.saetze) || 3,
        wdh,
        kg: Number.isFinite(kgZuletzt) && kgZuletzt > 0 ? kgZuletzt : undefined,
        pauseSek: ratePause(wdh, text(u.hinweis)),
        notiz: [text(u.hinweis), text(u.naechstes_mal) && `Nächstes Mal: ${u.naechstes_mal}`].filter(Boolean).join(' · ') || undefined,
      }
    })

    // "zuletzt" je Übung -> nach Datum gruppiert zu vergangenen Trainings
    const proDatum = new Map<string, PlanEingabe['historie'][number]>()
    for (const u of (t.uebungen as Roh[]) ?? []) {
      const z = u.zuletzt as Roh | null | undefined
      if (!z?.datum) continue
      const datum = String(z.datum)
      const kg = Number.isFinite(Number(z.gewicht_kg)) ? Number(z.gewicht_kg) : /körper|koerper|bw/i.test(String(z.gewicht ?? '')) ? 0 : undefined
      const wdh = Array.isArray(z.wdh_pro_satz) ? (z.wdh_pro_satz as unknown[]).map(Number) : z.wdh !== undefined ? [Number(z.wdh)] : []
      if (!wdh.length) continue
      if (!proDatum.has(datum)) proDatum.set(datum, { datum, start: text(t.start), ende: text(t.ende), saetze: [] })
      proDatum.get(datum)!.saetze.push({ uebung: String(u.uebung ?? u.name), kg, wdh })
    }

    const zeit = t.start && t.ende ? ` ${t.start}–${t.ende}` : ''
    const notiz = [
      t.pausiert ? '⏸ Pausiert' : '',
      text(t.tag) ? `${t.tag}${zeit}` : '',
      text(t.schwerpunkt),
      text(t.hinweis),
    ]
      .filter(Boolean)
      .join(' · ')
    return { name: String(t.training ?? t.name ?? `Plan ${i + 1}`), notiz: notiz || undefined, uebungen, historie: [...proDatum.values()] }
  })
}

export async function importierePlaene(eingabe: string): Promise<{ plaene: string[]; trainings: number }> {
  let daten: Roh
  try {
    daten = JSON.parse(eingabe.trim())
  } catch {
    throw new Error('Das ist kein gültiges JSON.')
  }

  // Welches Format?
  let plaene: PlanEingabe[]
  if (Array.isArray(daten.trainingstage)) {
    plaene = ausTrainingstagen(daten.trainingstage as Roh[])
  } else if (Array.isArray(daten.plaene)) {
    plaene = (daten.plaene as Roh[]).map((p, i) => ({
      name: String(p.name ?? `Plan ${i + 1}`),
      notiz: text(p.notiz),
      historie: [],
      uebungen: ((p.uebungen as Roh[]) ?? []).map((u) => ({
        uebung: String(u.uebung ?? u.name ?? 'Übung'),
        gruppe: text(u.gruppe),
        saetze: Number(u.saetze) || 3,
        wdh: String(u.wdh ?? u.wiederholungen ?? '8-12'),
        kg: Number(u.kg) > 0 ? Number(u.kg) : undefined,
        pauseSek: Number(u.pauseSek) > 0 ? Number(u.pauseSek) : undefined,
        notiz: text(u.notiz),
      })),
    }))
  } else {
    throw new Error('Kein Trainingsplan erkannt (erwartet "plaene" oder "trainingstage").')
  }

  const vorhandene = await db.gymPlaene.toArray()
  let trainings = 0
  for (const [i, p] of plaene.entries()) {
    // Plan anlegen bzw. gleichnamigen Plan ersetzen
    const uebungen = []
    for (const u of p.uebungen) {
      uebungen.push({
        id: neueId(),
        uebungId: await uebungNachName(u.uebung, u.gruppe ?? rateGruppe(u.uebung)),
        saetze: Math.max(1, Math.round(u.saetze)),
        wdh: u.wdh,
        kg: u.kg,
        pauseSek: u.pauseSek ?? ratePause(u.wdh),
        notiz: u.notiz,
      })
    }
    const alt = vorhandene.find((x) => x.name.toLowerCase() === p.name.toLowerCase())
    const planId = alt?.id ?? neueId()
    await db.gymPlaene.put({ id: planId, name: p.name, notiz: p.notiz, uebungen, sortierung: alt?.sortierung ?? vorhandene.length + i + 1, ausgeblendet: alt?.ausgeblendet })

    // Vergangene Trainings anlegen (feste ID -> erneuter Import erzeugt keine Duplikate)
    for (const h of p.historie) {
      const id = `import:${p.name.toLowerCase()}:${h.datum}`
      const start = new Date(`${h.datum}T${h.start ?? '12:00'}:00`).toISOString()
      const ende = new Date(`${h.datum}T${h.ende ?? '13:00'}:00`).toISOString()
      const einheitUebungen: EinheitUebung[] = []
      for (const s of h.saetze) {
        const uebungId = await uebungNachName(s.uebung, rateGruppe(s.uebung))
        const plan = uebungen.find((u) => u.uebungId === uebungId)
        einheitUebungen.push({
          id: neueId(),
          uebungId,
          pauseSek: plan?.pauseSek ?? 120,
          ziel: plan?.wdh,
          saetze: s.wdh.map((w) => ({ id: neueId(), kg: s.kg, wdh: w, typ: 'normal' as const, erledigt: true })),
        })
      }
      await db.gymEinheiten.put({ id, name: p.name, planId, start, ende, uebungen: einheitUebungen })
      await db.workouts.put({ id: `gym:${id}`, quelle: 'manuell', art: 'Gym', start, dauerMin: Math.round((Date.parse(ende) - Date.parse(start)) / 60000) })
      trainings++
    }
  }
  return { plaene: plaene.map((p) => p.name), trainings }
}

export type { Uebung }
