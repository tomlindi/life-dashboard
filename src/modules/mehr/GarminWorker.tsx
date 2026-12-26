// Einstellungen → Garmin: den Worker aktualisieren (nötig für die Pulskurve). Kopiert den Code aus worker-garmin/.
import { useState } from 'react'
import workerCode from '../../../worker-garmin/garmin-worker.js?raw'
import Karte from '../../core/ui/Karte'
import { useGarminVerbindung } from './Garmin'

const ZEILEN = workerCode.trimEnd().split('\n').length

export default function GarminWorker() {
  const v = useGarminVerbindung()
  const [meldung, setMeldung] = useState('')
  if (!v) return null
  const name = new URL(v.url).hostname.split('.')[0]
  return (
    <Karte titel="Worker aktualisieren">
      <p className="text-[14px] text-grau">Nur nötig, wenn bei Körper die Pulskurve fehlt. Athlete Reboot läuft damit normal weiter, Garmin-Key und Code bleiben.</p>
      <ol className="my-3 list-decimal space-y-1.5 pl-5 text-[14px] leading-snug">
        <li>Unten den Code kopieren.</li>
        <li>
          Auf <b>dash.cloudflare.com</b> anmelden und den Worker <b>{name}</b> öffnen. Am PC geht das deutlich leichter.
        </li>
        <li>„Code bearbeiten“, alles löschen, den neuen Code einfügen. Er muss mit Zeile {ZEILEN} enden (am Handy wird er beim Einfügen gern abgeschnitten). Dann veröffentlichen.</li>
        <li>Zurück in Life: Körper öffnen, die Kurve ist da.</li>
      </ol>
      <button
        onClick={() =>
          navigator.clipboard.writeText(workerCode).then(
            () => setMeldung('✅ Kopiert'),
            () => setMeldung('⚠️ Kopieren hat nicht geklappt. Den Code findest du auch auf GitHub unter worker-garmin.'),
          )
        }
        className="tippbar min-h-12 w-full rounded-2xl bg-karte2 text-[15px] font-semibold"
      >
        Worker-Code kopieren
      </button>
      {meldung && <p role="status" className="mt-2 text-[14px]">{meldung}</p>}
    </Karte>
  )
}
