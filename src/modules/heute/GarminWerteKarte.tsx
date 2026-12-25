// Karte "Garmin-Werte" auf Heute: jeder Wert von der Uhr einzeln, ohne Verrechnung (der Gesamtwert steht in "Erholung").
// Zeigt pro Wert den neuesten der letzten drei Tage. Ist er nicht von heute, steht der Tag dabei.
// Zum Vergleich dein Schnitt der 28 Tage davor (ab 7 Tagen), bei der HRV der Normalbereich von Garmin.
// Nur Werte direkt von Garmin, ohne sie erscheint die Karte nicht. Antippen öffnet den passenden Bereich.
// Ausblenden: Einstellungen → Heute anpassen.
import { useLiveQuery } from 'dexie-react-hooks'
import { Link } from 'react-router-dom'
import { db, type Schlaf } from '../../core/db'
import { heute, tagPlus } from '../../core/datum'
import { minutenText, mittel, relativ, zahl } from '../../core/format'
import { ART_EINHEIT, type HealthArt } from '../../core/health'
import { ladeHealth } from '../../core/healthDaten'
import Karte from '../../core/ui/Karte'
import { SPANNE } from './karten'

const WERTE: { art: HealthArt; titel: string; zu: string; stellen?: number; ohneSchnitt?: boolean }[] = [
  { art: 'hrv', titel: 'HRV nachts', zu: '/koerper' },
  { art: 'ruhepuls', titel: 'Ruhepuls', zu: '/koerper' },
  { art: 'bodyBatteryJetzt', titel: 'Body Battery zuletzt', zu: '/koerper', ohneSchnitt: true },
  { art: 'bodyBattery', titel: 'Body Battery max.', zu: '/koerper' },
  { art: 'bodyBatteryMin', titel: 'Body Battery min.', zu: '/koerper' },
  { art: 'stress', titel: 'Ø Stress', zu: '/koerper' },
  { art: 'sauerstoff', titel: 'Blutsauerstoff', zu: '/koerper' },
  { art: 'atemfrequenz', titel: 'Atemfrequenz', zu: '/koerper' },
  { art: 'schritte', titel: 'Schritte', zu: '/fitness' },
  { art: 'distanz', titel: 'Distanz', zu: '/fitness', stellen: 1 },
  { art: 'aktivEnergie', titel: 'Aktive Energie', zu: '/fitness' },
  { art: 'stockwerke', titel: 'Stockwerke', zu: '/fitness' },
]

interface Kachel {
  titel: string
  text: string
  einheit?: string
  tag: string
  zu: string
  vergleich?: string
}

/** Schnitt der 28 Tage vor `tag`, erst ab 7 Werten (vorher sagt er wenig aus). */
function schnittText(werte: { tag: string; wert?: number }[], tag: string, format: (n: number) => string): string | undefined {
  const davor = werte.filter((w) => w.tag < tag && w.tag >= tagPlus(tag, -28)).flatMap((w) => (w.wert === undefined ? [] : [w.wert]))
  return davor.length >= 7 ? `Schnitt ${format(mittel(davor)!)}` : undefined
}

async function ladeKacheln(h: string): Promise<Kachel[]> {
  const ab = tagPlus(h, -2) // ältere Werte sind nicht mehr aktuell
  const von = tagPlus(h, -30)
  const kacheln: Kachel[] = []

  const naechte = (await db.schlaf.where('datum').between(von, h, true, true).toArray()).filter((s) => s.quelle === 'garmin')
  const nacht = naechte.at(-1)
  if (nacht && nacht.datum >= ab) {
    const schlaf = (titel: string, wert: (s: Schlaf) => number | undefined, format: (n: number) => string) => {
      const w = wert(nacht)
      if (w === undefined) return
      const alle = naechte.map((s) => ({ tag: s.datum, wert: wert(s) }))
      kacheln.push({ titel, text: format(w), tag: nacht.datum, zu: '/schlaf', vergleich: schnittText(alle, nacht.datum, format) })
    }
    const minuten = (n: number) => minutenText(Math.round(n))
    schlaf('Schlaf', (s) => s.stunden * 60, minuten)
    schlaf('Schlafwert', (s) => s.garminScore, (n) => zahl(n, 0))
    schlaf('Tiefschlaf', (s) => s.tiefMin, minuten)
    schlaf('REM-Schlaf', (s) => s.remMin, minuten)
  }

  const lade = async (art: HealthArt) =>
    (await ladeHealth(art, von, h)).filter((w) => w.quelle === 'garmin' && w.wert !== undefined).sort((a, b) => a.tag.localeCompare(b.tag))
  const [normUnten, normOben] = await Promise.all([lade('hrvNormUnten'), lade('hrvNormOben')])

  for (const { art, titel, zu, stellen = 0, ohneSchnitt } of WERTE) {
    const alle = await lade(art)
    const neuester = alle.at(-1)
    if (!neuester || neuester.tag < ab) continue
    const format = (n: number) => zahl(n, stellen)
    const { tag } = neuester
    const unten = normUnten.find((w) => w.tag === tag)?.wert
    const oben = normOben.find((w) => w.tag === tag)?.wert
    const vergleich =
      art === 'hrv' && unten && oben ? `normal ${format(unten)} bis ${format(oben)}` : ohneSchnitt ? undefined : schnittText(alle, tag, format)
    kacheln.push({ titel, text: format(neuester.wert!), einheit: ART_EINHEIT[art], tag, zu, vergleich })
  }
  return kacheln
}

export default function GarminWerteKarte() {
  const h = heute()
  const kacheln = useLiveQuery(() => ladeKacheln(h), [h])
  if (!kacheln?.length) return null

  return (
    <Karte titel="Garmin-Werte" akzent="#66d4cf" className={SPANNE.halb}>
      <div className="grid grid-cols-2 gap-x-4 gap-y-3">
        {kacheln.map((k) => (
          <Link key={k.titel} to={k.zu} className="tippbar min-w-0">
            <p className="text-[13px] text-grau">{k.titel}</p>
            <p className="text-[20px] font-bold leading-tight">
              {k.text}
              {k.einheit && <span className="ml-1 text-[13px] font-medium text-grau">{k.einheit}</span>}
            </p>
            <p className="text-[12px] text-grau">{[k.tag !== h && relativ(k.tag), k.vergleich].filter(Boolean).join(' · ')}</p>
          </Link>
        ))}
      </div>
    </Karte>
  )
}
