// Garmin direkt verbinden (Einstellungen) und der Knopf "Mit Garmin abgleichen".
// Es ist derselbe Cloudflare Worker wie bei Athlete Reboot: dieselbe Adresse, derselbe Zugangscode.
// Adresse und Code bleiben nur auf diesem Gerät (localStorage), nicht im Backup.
import { useEffect, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { GarminFehler, ergebnisText, garminAbgleich, garminLaeuft, garminVerbindung, pruefeWorkerUrl, setzeGarminVerbindung, type GarminVerbindung } from '../../core/garmin'
import Karte from '../../core/ui/Karte'

const BLAU = '#0a84ff'

/** Aktuelle Verbindung; aktualisiert sich, wenn ein Abgleich fertig ist. */
export function useGarminVerbindung(): GarminVerbindung | null {
  const [v, setV] = useState(garminVerbindung)
  useEffect(() => {
    const neu = () => setV(garminVerbindung())
    window.addEventListener('garmin-geaendert', neu)
    return () => window.removeEventListener('garmin-geaendert', neu)
  }, [])
  return v
}

/** "vor 5 Min", "vor 2 Std", "am 24.12." */
function wannText(ms: number) {
  const min = Math.round((Date.now() - ms) / 60_000)
  if (min < 1) return 'gerade eben'
  if (min < 60) return `vor ${min} Min`
  if (min < 24 * 60) return `vor ${Math.round(min / 60)} Std`
  return `am ${new Date(ms).toLocaleDateString('de-DE', { day: 'numeric', month: 'numeric' })}`
}

/** Kleine Statuszeile: "Garmin wird aktualisiert …" bzw. "Garmin aktualisiert vor 3 Min". Unsichtbar ohne Verbindung. */
export function GarminStatus({ klasse = '' }: { klasse?: string }) {
  const v = useGarminVerbindung()
  const [, setTakt] = useState(0)
  // Jede halbe Minute neu zeichnen, damit "vor X Min" stimmt
  useEffect(() => {
    const t = window.setInterval(() => setTakt((n) => n + 1), 30_000)
    return () => window.clearInterval(t)
  }, [])
  if (!v) return null
  const laeuft = garminLaeuft()
  const fehler = !laeuft && v.letzterFehler
  return (
    <p className={`flex items-center gap-1.5 text-[12px] leading-snug ${fehler ? 'text-[#ff9f0a]' : 'text-grau'} ${klasse}`}>
      {laeuft && <RefreshCw size={12} className="shrink-0 animate-spin" />}
      {laeuft ? 'Garmin wird aktualisiert …' : fehler ? `⚠️ ${v.letzterFehler}` : v.letzterAbgleich ? `Garmin aktualisiert ${wannText(v.letzterAbgleich)}` : 'Garmin noch nicht abgeglichen'}
    </p>
  )
}

/** Kleiner Knopf zum sofortigen Abgleich, mit Stand. Unsichtbar, solange Garmin nicht verbunden ist. */
export function GarminKnopf() {
  const v = useGarminVerbindung()
  const [laeuft, setLaeuft] = useState(false)
  const [meldung, setMeldung] = useState('')
  if (!v) return null

  async function los() {
    setLaeuft(true)
    setMeldung('')
    try {
      setMeldung('✅ ' + ergebnisText(await garminAbgleich()))
    } catch (e) {
      setMeldung('⚠️ ' + (e as Error).message)
    }
    setLaeuft(false)
  }

  return (
    <div>
      <button onClick={los} disabled={laeuft} className="tippbar flex min-h-12 w-full items-center gap-3 rounded-2xl bg-karte px-4 text-left">
        <RefreshCw size={18} color={BLAU} className={laeuft ? 'animate-spin' : ''} />
        <span className="flex-1 text-[15px] font-semibold" style={{ color: BLAU }}>
          {laeuft ? 'Garmin wird abgefragt …' : 'Mit Garmin abgleichen'}
        </span>
        <span className="text-[12px] text-grau">{v.letzterAbgleich ? wannText(v.letzterAbgleich) : 'noch nie'}</span>
      </button>
      {(meldung || v.letzterFehler) && <p className="mt-1.5 px-1 text-[13px] leading-snug">{meldung || '⚠️ ' + v.letzterFehler}</p>}
    </div>
  )
}

/** Karte in den Einstellungen: Worker-Adresse und Zugangscode eintragen, verbinden, trennen. */
export function GarminEinstellung() {
  const v = useGarminVerbindung()
  const [url, setUrl] = useState(v?.url ?? '')
  const [code, setCode] = useState(v?.code ?? '')
  const [laeuft, setLaeuft] = useState(false)
  const [meldung, setMeldung] = useState('')

  async function verbinden() {
    setMeldung('')
    let sauber: string
    try {
      sauber = pruefeWorkerUrl(url)
    } catch (e) {
      setMeldung('⚠️ ' + (e as GarminFehler).message)
      return
    }
    if (code.trim().length < 20) {
      setMeldung('⚠️ Der Zugangscode ist zu kurz (mindestens 20 Zeichen). Nimm denselben wie in Athlete Reboot.')
      return
    }
    const gleich = v?.url === sauber && v.code === code.trim()
    // Neue Adresse oder neuer Code: wie beim ersten Mal 4 Wochen abholen
    setzeGarminVerbindung({ url: sauber, code: code.trim(), ...(gleich ? { letzterAbgleich: v?.letzterAbgleich } : {}) })
    setUrl(sauber)
    setLaeuft(true)
    try {
      setMeldung('✅ Verbunden: ' + ergebnisText(await garminAbgleich()))
    } catch (e) {
      setMeldung('⚠️ ' + (e as Error).message)
    }
    setLaeuft(false)
  }

  const feld = 'mb-3 h-12 w-full rounded-2xl bg-karte2 px-3 text-[15px] outline-none placeholder:text-grau'
  return (
    <Karte titel="Verbindung" akzent={BLAU}>
      <p className="mb-3 text-[13px] leading-snug text-grau">
        Holt Schlaf, Schlafwert, HRV, Ruhepuls, Body Battery, Stress, Schritte und deine Aktivitäten direkt von Garmin, über deinen Cloudflare Worker. Trag <b className="text-text">dieselbe Adresse und denselben Code wie in Athlete Reboot</b> ein. Abgeglichen wird automatisch beim Öffnen der App (höchstens alle 5 Minuten) oder per Knopf.
      </p>
      <label className="mb-1.5 block text-[13px] text-grau">Adresse des Workers</label>
      <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://garmin.name.workers.dev" inputMode="url" autoCapitalize="off" autoCorrect="off" spellCheck={false} className={feld} />
      <label className="mb-1.5 block text-[13px] text-grau">Zugangscode</label>
      <input value={code} onChange={(e) => setCode(e.target.value)} type="password" placeholder="Code aus Athlete Reboot" autoComplete="off" autoCapitalize="off" spellCheck={false} className={feld} />
      <div className="grid grid-cols-2 gap-2">
        <button onClick={verbinden} disabled={laeuft || !url.trim() || !code.trim()} className="tippbar min-h-12 rounded-2xl text-[15px] font-semibold text-white disabled:opacity-40" style={{ background: BLAU }}>
          {laeuft ? 'Frage ab …' : v ? 'Speichern' : 'Verbinden'}
        </button>
        <button
          onClick={() => {
            setzeGarminVerbindung(null)
            setUrl('')
            setCode('')
            setMeldung('Garmin getrennt. Die schon geholten Werte bleiben in der App.')
          }}
          disabled={!v}
          className="tippbar min-h-12 rounded-2xl bg-karte2 text-[15px] font-semibold disabled:opacity-40"
        >
          Trennen
        </button>
      </div>
      {meldung && <p className="mt-3 text-[14px] leading-snug">{meldung}</p>}
      {v && !meldung && (
        <p className="mt-3 text-[13px] text-grau">
          {v.letzterAbgleich ? `Letzter Abgleich ${wannText(v.letzterAbgleich)}.` : 'Noch nicht abgeglichen.'}
          {v.letzterFehler && <span className="block text-[#ff453a]">⚠️ {v.letzterFehler}</span>}
        </p>
      )}
      <p className="mt-3 text-[12px] leading-snug text-grau">Fehlt etwas: zuerst Garmin Connect öffnen und die Uhr synchronisieren lassen, dann „Mit Garmin abgleichen“ (unten bei Körper).</p>
    </Karte>
  )
}
