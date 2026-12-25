// Karte "Garmin-Werte" auf Heute: jeder Wert von der Uhr einzeln, ohne Verrechnung (der Gesamtwert steht in "Erholung").
// Zeigt pro Wert den neuesten der letzten drei Tage. Ist er nicht von heute, steht der Tag dabei.
// Nur Werte direkt von Garmin, ohne sie erscheint die Karte nicht. Antippen öffnet den passenden Bereich.
// Ausblenden: Einstellungen → Heute anpassen.
import { useLiveQuery } from 'dexie-react-hooks'
import { Link } from 'react-router-dom'
import { db } from '../../core/db'
import { heute, tagPlus } from '../../core/datum'
import { minutenText, relativ, zahl } from '../../core/format'
import { ART_EINHEIT, type HealthArt } from '../../core/health'
import { ladeHealth } from '../../core/healthDaten'
import Karte from '../../core/ui/Karte'
import { SPANNE } from './karten'

const WERTE: { art: HealthArt; titel: string; zu: string; stellen?: number }[] = [
  { art: 'hrv', titel: 'HRV nachts', zu: '/koerper' },
  { art: 'ruhepuls', titel: 'Ruhepuls', zu: '/koerper' },
  { art: 'bodyBatteryJetzt', titel: 'Body Battery zuletzt', zu: '/koerper' },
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
}

async function ladeKacheln(h: string): Promise<Kachel[]> {
  const von = tagPlus(h, -2)
  const kacheln: Kachel[] = []

  const naechte = await db.schlaf.where('datum').between(von, h, true, true).toArray()
  const nacht = naechte.filter((s) => s.quelle === 'garmin').at(-1)
  if (nacht) {
    const schlaf = (titel: string, text: string) => kacheln.push({ titel, text, tag: nacht.datum, zu: '/schlaf' })
    schlaf('Schlaf', minutenText(Math.round(nacht.stunden * 60)))
    if (nacht.garminScore !== undefined) schlaf('Schlafwert', zahl(nacht.garminScore, 0))
    if (nacht.tiefMin !== undefined) schlaf('Tiefschlaf', minutenText(nacht.tiefMin))
    if (nacht.remMin !== undefined) schlaf('REM-Schlaf', minutenText(nacht.remMin))
  }

  for (const { art, titel, zu, stellen = 0 } of WERTE) {
    const neuester = (await ladeHealth(art, von, h))
      .filter((w) => w.quelle === 'garmin' && w.wert !== undefined)
      .sort((a, b) => a.tag.localeCompare(b.tag))
      .at(-1)
    if (neuester) kacheln.push({ titel, text: zahl(neuester.wert!, stellen), einheit: ART_EINHEIT[art], tag: neuester.tag, zu })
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
            {k.tag !== h && <p className="text-[12px] text-grau">{relativ(k.tag)}</p>}
          </Link>
        ))}
      </div>
    </Karte>
  )
}
