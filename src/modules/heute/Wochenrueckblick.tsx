// Wochenrückblick: Zahlen der letzten 7 Tage, Vergleich mit den 7 Tagen davor (Schlaf, Training, Ruhepuls, HRV)
// und Zusammenhänge (z. B. Schlaf vs. Stimmung).
import { useLiveQuery } from 'dexie-react-hooks'
import { db, holeEinstellung } from '../../core/db'
import { belastung } from '../../core/belastung'
import { letzteTage, tagVon } from '../../core/datum'
import { kurzDatum, mittel, zahl } from '../../core/format'
import { useHealthNaechte, useHealthTage } from '../../core/healthDaten'
import Karte from '../../core/ui/Karte'
import { ohneDoppelte } from '../fitness/workouts'
import { SPANNE } from './karten'

const fmt = (n: number | null, stellen = 1) => (n === null ? '–' : zahl(n, stellen))

/**
 * Vergleicht die Stimmung an zwei Gruppen von Tagen (z. B. "viel Schlaf" vs. "wenig Schlaf").
 * Gibt nur dann etwas zurück, wenn beide Gruppen mindestens 3 Tage haben und der Unterschied
 * spürbar ist (≥ 0,3 Punkte). Sonst wäre es eher Zufall als ein Zusammenhang.
 */
function vergleich(stimmungVon: Map<string, number>, tage: string[], gehoertZuA: (tag: string) => boolean | null) {
  const a: number[] = []
  const b: number[] = []
  for (const t of tage) {
    const s = stimmungVon.get(t)
    const gruppe = gehoertZuA(t)
    if (s === undefined || gruppe === null) continue
    ;(gruppe ? a : b).push(s)
  }
  const mA = mittel(a)
  const mB = mittel(b)
  if (a.length < 3 || b.length < 3 || mA === null || mB === null || Math.abs(mA - mB) < 0.3) return null
  return { mA, mB }
}

const GRUEN = '#30d158'
const ORANGE = '#ff9f0a'

interface Zeile {
  label: string
  jetzt: number
  davor: number | null
  stellen: number
  einheit?: string
  besser?: 'hoch' | 'tief' // ohne Angabe: neutral (grauer Pfeil)
}

/** Eine Zeile "diese Woche / Pfeil mit Unterschied zur Woche davor". */
function VergleichZeile({ z }: { z: Zeile }) {
  const faktor = 10 ** z.stellen
  const diff = z.davor === null ? null : (Math.round(z.jetzt * faktor) - Math.round(z.davor * faktor)) / faktor
  const farbe = !diff || !z.besser ? undefined : (diff > 0) === (z.besser === 'hoch') ? GRUEN : ORANGE
  return (
    <div className="flex min-h-10 items-center gap-2 border-t border-linie py-1.5 first:border-t-0">
      <span className="min-w-0 flex-1 truncate text-[14px]">{z.label}</span>
      <span className="text-[15px] font-semibold">
        {zahl(z.jetzt, z.stellen)}
        {z.einheit && <span className="text-[12px] font-normal text-grau"> {z.einheit}</span>}
      </span>
      <span className={`w-16 shrink-0 text-right text-[13px] ${farbe ? '' : 'text-grau'}`} style={{ color: farbe }}>
        {diff === null ? '' : diff === 0 ? 'gleich' : `${diff > 0 ? '▲' : '▼'} ${zahl(Math.abs(diff), z.stellen)}`}
      </span>
    </div>
  )
}

export default function Wochenrueckblick() {
  const naechte = useHealthNaechte(14)
  const health = useHealthTage(['ruhepuls', 'hrv'], 14)
  const daten = useLiveQuery(async () => {
    const [stimmung, wasser, schritte, workouts, schlaf, schlafZiel] = await Promise.all([
      db.stimmung.toArray(),
      db.wasser.toArray(),
      db.schritte.toArray(),
      db.workouts.toArray().then(ohneDoppelte),
      db.schlaf.toArray(),
      holeEinstellung<number>('schlafZiel', 8),
    ])
    return { stimmung, wasser, schritte, workouts, schlaf, schlafZiel }
  }, [])
  if (!daten) return null

  // ---- Kennzahlen der letzten 7 Tage ----
  const woche = new Set(letzteTage(7))
  const imZeitraum = <T extends { datum: string }>(liste: T[]) => liste.filter((x) => woche.has(x.datum))
  const stimmungW = imZeitraum(daten.stimmung)

  // Schlafstunden pro Tag: Schlaf-Eintrag (von Hand oder Garmin), sonst die Nacht aus Apple Health
  const stundenVon = new Map(naechte.map((n) => [n.datum, n.schlafMin / 60]))
  for (const s of daten.schlaf) stundenVon.set(s.datum, s.stunden)
  const scoreVon = new Map(daten.schlaf.flatMap((s) => (s.garminScore ? [[s.datum, s.garminScore] as const] : [])))

  // ---- Diese 7 Tage gegen die 7 Tage davor ----
  const tage14 = letzteTage(14) // älteste zuerst
  const davorTage = tage14.slice(0, 7)
  const jetztTage = tage14.slice(7)
  const werteAn = (map: Map<string, number> | undefined, tage: string[]) => tage.flatMap((t) => (map?.has(t) ? [map.get(t)!] : []))
  const training = (tage: string[]) => {
    const set = new Set(tage)
    const w = daten.workouts.filter((x) => set.has(tagVon(x.start)))
    return { min: w.reduce((s, x) => s + x.dauerMin, 0), last: w.reduce((s, x) => s + belastung(x), 0) }
  }
  const tJetzt = training(jetztTage)
  const tDavor = training(davorTage)
  const hatTraining = tJetzt.min > 0 || tDavor.min > 0

  const zeilen: Zeile[] = []
  const schnittZeile = (label: string, map: Map<string, number> | undefined, stellen: number, besser: 'hoch' | 'tief', einheit?: string) => {
    const jetzt = mittel(werteAn(map, jetztTage))
    if (jetzt !== null) zeilen.push({ label, jetzt, davor: mittel(werteAn(map, davorTage)), stellen, besser, einheit })
  }
  schnittZeile('Ø Schlaf', stundenVon, 1, 'hoch', 'h')
  schnittZeile('Ø Schlafwert', scoreVon, 0, 'hoch')
  if (hatTraining) {
    zeilen.push({ label: 'Training', jetzt: tJetzt.min, davor: tDavor.min, stellen: 0, besser: 'hoch', einheit: 'min' })
    zeilen.push({ label: 'Belastung', jetzt: tJetzt.last, davor: tDavor.last, stellen: 0 }) // mehr ist nicht automatisch besser
  }
  schnittZeile('Ø Ruhepuls', health.ruhepuls, 0, 'tief', 'bpm')
  schnittZeile('Ø HRV', health.hrv, 0, 'hoch', 'ms')

  // Beste Nacht der Woche: nach Garmin-Schlafwert, ohne Werte nach Dauer
  const nachWert = jetztTage.some((t) => scoreVon.has(t))
  const rang = nachWert ? scoreVon : stundenVon
  const beste = jetztTage.filter((t) => rang.has(t)).sort((a, b) => rang.get(b)! - rang.get(a)!)[0]

  const kennzahlen = [
    { label: 'Ø Stimmung', wert: fmt(mittel(stimmungW.map((s) => s.wert))), einheit: '/ 5', farbe: '#ac8e68' },
    { label: 'Ø Schlaf', wert: fmt(mittel(werteAn(stundenVon, letzteTage(7)))), einheit: 'h', farbe: '#5e5ce6' },
    { label: 'Workouts', wert: String(daten.workouts.filter((w) => woche.has(tagVon(w.start))).length), einheit: '', farbe: '#ff375f' },
    { label: 'Ø Schritte', wert: fmt(mittel(imZeitraum(daten.schritte).map((s) => s.anzahl)), 0), einheit: '', farbe: '#30d158' },
  ]

  // ---- Zusammenhänge: über 30 Tage, damit genug Daten da sind ----
  const tage30 = letzteTage(30)
  const stimmungVon = new Map(daten.stimmung.map((s) => [s.datum, s.wert]))
  const schlafVon = new Map(daten.schlaf.map((s) => [s.datum, s.stunden]))
  const wasserVon = new Map(daten.wasser.map((w) => [w.datum, w.glaeser]))
  const workoutTage = new Set(daten.workouts.map((w) => tagVon(w.start)))
  const ziel = daten.schlafZiel

  const erkenntnisse: string[] = []
  const schlafV = vergleich(stimmungVon, tage30, (t) => (schlafVon.has(t) ? schlafVon.get(t)! >= ziel - 0.5 : null))
  if (schlafV)
    erkenntnisse.push(`😴 Nach Nächten mit mindestens ${zahl(ziel - 0.5)} h Schlaf war deine Stimmung im Schnitt ${fmt(schlafV.mA)}, sonst ${fmt(schlafV.mB)}.`)
  const sportV = vergleich(stimmungVon, tage30, (t) => workoutTage.has(t))
  if (sportV) erkenntnisse.push(`🏃 An Tagen mit Workout lag deine Stimmung bei ${fmt(sportV.mA)}, ohne Workout bei ${fmt(sportV.mB)}.`)
  const wasserV = vergleich(stimmungVon, tage30, (t) => (wasserVon.has(t) ? wasserVon.get(t)! >= 6 : null))
  if (wasserV) erkenntnisse.push(`💧 Mit 6+ Gläsern Wasser: Stimmung ${fmt(wasserV.mA)}, mit weniger: ${fmt(wasserV.mB)}.`)

  return (
    <Karte className={SPANNE.halb} titel="Wochenrückblick" akzent="#bf5af2">
      <div className="grid grid-cols-2 gap-2">
        {kennzahlen.map((k) => (
          <div key={k.label} className="rounded-2xl bg-karte2 p-3">
            <p className="text-[12px] text-grau">{k.label}</p>
            <p className="text-[22px] font-bold" style={{ color: k.farbe }}>
              {k.wert} <span className="text-[12px] font-normal text-grau">{k.einheit}</span>
            </p>
          </div>
        ))}
      </div>
      {zeilen.length > 0 && (
        <div className="mt-3 rounded-2xl bg-karte2 px-3 py-2">
          <p className="pb-1 text-[11px] text-grau">Letzte 7 Tage, Pfeil: Vergleich mit den 7 Tagen davor</p>
          {zeilen.map((z) => (
            <VergleichZeile key={z.label} z={z} />
          ))}
          {beste && (
            <div className="flex min-h-10 items-center justify-between gap-2 border-t border-linie py-1.5">
              <span className="text-[14px]">Beste Nacht</span>
              <span className="min-w-0 truncate text-[14px] font-semibold">
                {kurzDatum(beste)} · {nachWert ? `Schlafwert ${scoreVon.get(beste)}` : `${zahl(stundenVon.get(beste)!)} h`}
              </span>
            </div>
          )}
        </div>
      )}
      <div className="mt-3 space-y-2">
        {erkenntnisse.length === 0 ? (
          <p className="text-[13px] text-grau">Zusammenhänge (z. B. Schlaf und Stimmung) erscheinen, sobald genug Einträge da sind.</p>
        ) : (
          erkenntnisse.map((e) => (
            <p key={e} className="rounded-2xl bg-karte2 p-3 text-[14px] leading-snug text-text/85">
              {e}
            </p>
          ))
        )}
        {erkenntnisse.length > 0 && <p className="px-1 text-[11px] text-grau">Basis: letzte 30 Tage. Ein Zusammenhang ist ein Hinweis, kein Beweis.</p>}
      </div>
    </Karte>
  )
}
