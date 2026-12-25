// "Mit Apple abgleichen": startet den Kurzbefehl "Life Sync" und erinnert beim Zurückkommen ans Importieren.
//   • SyncKnopf (Standard): großer Knopf, steht in den Einstellungen
//   • SyncSymbol: rundes ↻ aus Glas oben auf "Heute" (mit Zahl der offenen Änderungen)
//   • SyncRueckkehr: Hinweis "Zurück aus Kurzbefehle? Jetzt importieren" (auf Heute und in den Einstellungen)
import { useEffect, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { useEinstellung } from '../../core/einstellungen'
import { SYNC_GESTARTET, starteAbgleich, type AppleAktion } from '../../core/apple'
import { lesbar } from '../../core/darstellung'
import { useDienst } from '../../core/dienst'
import { ICLOUD_KALENDER, icloudAbgleich, icloudLaeuft, type ICloudKalender } from '../../core/icloud'
import { garminAbgleich, garminVerbindung } from '../../core/garmin'
import ImportKnopf from '../mehr/ImportKnopf'

const BLAU = '#0a84ff'

/** Wurde der Abgleich in den letzten 15 Minuten gestartet? */
function gestartetKuerzlich() {
  try {
    const t = Number(sessionStorage.getItem(SYNC_GESTARTET))
    return t > 0 && Date.now() - t < 15 * 60 * 1000
  } catch {
    return false
  }
}

const useWarteschlange = () => useEinstellung<AppleAktion[]>('appleWarteschlange', [])[0]

/** Hinweis nach der Rückkehr aus der Kurzbefehle-App: Apple-Daten importieren. Sonst unsichtbar. */
export function SyncRueckkehr({ className = '' }: { className?: string }) {
  const [zurueck, setZurueck] = useState(gestartetKuerzlich)

  // Kommt man aus der Kurzbefehle-App zurück, wird die Seite wieder sichtbar -> Import anbieten
  useEffect(() => {
    const pruefen = () => document.visibilityState === 'visible' && setZurueck(gestartetKuerzlich())
    document.addEventListener('visibilitychange', pruefen)
    return () => document.removeEventListener('visibilitychange', pruefen)
  }, [])

  function fertig() {
    try {
      sessionStorage.removeItem(SYNC_GESTARTET)
    } catch {
      // egal
    }
    setTimeout(() => setZurueck(false), 4000)
  }

  if (!zurueck) return null
  return (
    <div className={`rounded-2xl bg-[#0a84ff]/15 p-3 ${className}`}>
      <p className="mb-2 text-[14px]">Zurück aus Kurzbefehle? Jetzt die aktuellen Apple-Daten übernehmen:</p>
      <ImportKnopf onFertig={fertig} />
    </div>
  )
}

/** Rundes ↻ aus Glas (für die Kopfzeile von Heute). */
export function SyncSymbol() {
  const v = useDienst()
  const [kalender] = useEinstellung<ICloudKalender[]>(ICLOUD_KALENDER, [])
  const [wartet] = useEinstellung<unknown[]>('icloudWarteschlange', [])
  const kurzbefehl = useWarteschlange().length
  // Direkt verbunden: ↻ holt iCloud (und Garmin) ohne Kurzbefehl
  const direkt = !!v && kalender.length > 0
  const offen = direkt ? wartet.length : kurzbefehl
  const dreht = direkt && icloudLaeuft()
  function los() {
    if (!direkt) return starteAbgleich()
    icloudAbgleich().catch((e: Error) => alert(e.message))
    if (garminVerbindung()) garminAbgleich().catch(() => {}) // Fehler zeigt die Garmin-Zeile
  }
  return (
    <button onClick={los} className="tippbar relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-karte" aria-label="Mit Apple abgleichen">
      <RefreshCw size={18} className={dreht ? 'animate-spin' : ''} />
      {offen > 0 && <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#ff453a] px-1 text-[11px] font-bold text-white">{offen}</span>}
    </button>
  )
}

/** Großer Knopf (Einstellungen) samt Rückkehr-Hinweis. */
export default function SyncKnopf() {
  const offen = useWarteschlange().length
  return (
    <div className="flex flex-col gap-3">
      <SyncRueckkehr />
      <button onClick={starteAbgleich} className="tippbar flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-karte2 text-[15px] font-semibold" style={{ color: lesbar(BLAU) }}>
        <RefreshCw size={18} /> Mit Apple abgleichen
        {offen > 0 && (
          <span className="rounded-full bg-[#ff453a] px-2 py-0.5 text-[12px] font-bold text-white">
            {offen} {offen === 1 ? 'Änderung' : 'Änderungen'}
          </span>
        )}
      </button>
    </div>
  )
}
