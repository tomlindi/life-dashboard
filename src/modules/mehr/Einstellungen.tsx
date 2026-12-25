// Seite "Einstellungen": Dock-Seiten, Kalenderfarben, Life-Sync-Zeitraum und Schlüssel für die Foto-Analyse in "Ernährung".
// Standard ist Google Gemini (kostenlos). Claude (Anthropic) wird nur benutzt, wenn KEIN Gemini-Schlüssel da ist.
// Alle Schlüssel liegen nur im localStorage dieses Geräts: nicht in der Datenbank, nicht im Backup, nicht im Code.
import { useEffect, useState } from 'react'
import { Eye, EyeOff, KeyRound, Minus, Plus } from 'lucide-react'
import { STANDARD_MODELL, zuletztGenutztesModell, geminiModell, geminiSchluessel, setzeGeminiModell, setzeGeminiSchluessel, testeGemini, verfuegbareModelle } from '../../core/gemini'
import { kiAnbieter, kiSchluessel, setzeKiSchluessel } from '../../core/ki'
import { GarminEinstellung } from './Garmin'
import OhneKurzbefehle from './OhneKurzbefehle'
import Seite from '../../core/ui/Seite'
import Karte from '../../core/ui/Karte'
import KalenderFarbenEinstellung from '../kalender/KalenderFarbenEinstellung'
import DockSeiten from './DockSeiten'
import { useEinstellung, useWasserziel } from '../../core/einstellungen'
import { WasserzielStepper } from '../ernaehrung/health'
import Darstellung from './Darstellung'
import HeuteAnpassen from './HeuteAnpassen'
import SyncKnopf from '../kalender/SyncKnopf'
import { autoBackupAn } from '../../core/apple'
import { useDienst } from '../../core/dienst'
import { STANDARD_TERMINE_TAGE } from '../../core/import'

const GRUEN = '#a3e635'

/** Life Sync: für wie viele Tage der Kurzbefehl Termine holt (muss zum Kurzbefehl passen). */
function TermineZeitraum() {
  const [tage, setTage] = useEinstellung<number>('termineTage', STANDARD_TERMINE_TAGE)
  return (
    <Karte titel="Life Sync: Termine">
      <div className="flex items-center justify-between">
        <span className="text-[15px]">Zeitraum</span>
        <div className="flex items-center gap-3">
          <button onClick={() => setTage(Math.max(1, tage - 1))} className="tippbar flex h-10 w-10 items-center justify-center rounded-full bg-karte2" aria-label="Einen Tag weniger">
            <Minus size={18} />
          </button>
          <span className="w-20 text-center text-[17px] font-semibold">{tage} Tage</span>
          <button onClick={() => setTage(Math.min(366, tage + 1))} className="tippbar flex h-10 w-10 items-center justify-center rounded-full bg-karte2" aria-label="Einen Tag mehr">
            <Plus size={18} />
          </button>
        </div>
      </div>
      <p className="mt-3 text-[13px] leading-snug text-grau">
        Stell hier dieselbe Anzahl Tage ein, die dein Kurzbefehl abfragt (ab heute 00:00). Importierte Termine in diesem Zeitraum, die im Import fehlen, werden gelöscht. Selbst angelegte und vergangene Termine bleiben.
      </p>
    </Karte>
  )
}

/** Abgleich mit Apple Kalender & Erinnerungen (Kurzbefehl "Life Sync"). Auf Heute gibt es zusätzlich das kleine ↻. */
function AppleAbgleich() {
  const [letzter] = useEinstellung<string | null>('letzterAbgleich', null)
  const direkt = useDienst() !== null
  return (
    <Karte titel="Apple-Abgleich">
      <SyncKnopf />
      <p className="mt-2 text-[13px] leading-snug text-grau">
        Letzter Abgleich: {letzter ? new Date(letzter).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' }) : 'noch nie'}. {!direkt && 'Schneller geht es mit dem kleinen ↻ oben auf Heute.'}
        {autoBackupAn() ? ' Dabei wird automatisch ein Backup gesichert.' : ''}
        {direkt && ' Termine laufen direkt über iCloud. Den Kurzbefehl brauchst du nur noch für Erinnerungen, Apple Health und das automatische Backup.'}
      </p>
    </Karte>
  )
}

/** Tagesziel Wasser (auch direkt in Ernährung → Wasser änderbar). */
function Wasserziel() {
  const [ziel, setZiel] = useWasserziel()
  return (
    <Karte titel="Wasserziel">
      <div className="flex items-center justify-between">
        <span className="text-[15px]">Pro Tag</span>
        <WasserzielStepper ziel={ziel} setZiel={setZiel} />
      </div>
    </Karte>
  )
}

/** Passwortfeld mit Auge zum Anzeigen. */
function SchluesselFeld({ wert, onAendern, platzhalter }: { wert: string; onAendern: (s: string) => void; platzhalter: string }) {
  const [zeigen, setZeigen] = useState(false)
  return (
    <div className="mb-3 flex items-center rounded-2xl bg-karte2 px-3">
      <KeyRound size={18} className="shrink-0 text-grau" />
      <input
        type={zeigen ? 'text' : 'password'}
        value={wert}
        onChange={(e) => onAendern(e.target.value)}
        placeholder={platzhalter}
        autoComplete="off"
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
        className="h-12 min-w-0 flex-1 bg-transparent px-2 outline-none placeholder:text-grau"
      />
      <button onClick={() => setZeigen(!zeigen)} className="tippbar p-1 text-grau" aria-label={zeigen ? 'Schlüssel verbergen' : 'Schlüssel anzeigen'}>
        {zeigen ? <EyeOff size={18} /> : <Eye size={18} />}
      </button>
    </div>
  )
}

export default function EinstellungenSeite() {
  const [gemini, setGemini] = useState(geminiSchluessel())
  const [modell, setModell] = useState(geminiModell())
  const [claude, setClaude] = useState(kiSchluessel())
  const [anbieter, setAnbieter] = useState(kiAnbieter())
  const [meldung, setMeldung] = useState('')
  const [testet, setTestet] = useState(false)
  const [modelle, setModelle] = useState<string[]>([])

  // Vorschläge fürs Modell-Feld: was Google für diesen Schlüssel gerade anbietet
  useEffect(() => {
    if (geminiSchluessel()) verfuegbareModelle().then(setModelle)
  }, [])

  function speichereGemini() {
    setzeGeminiSchluessel(gemini)
    setzeGeminiModell(modell || STANDARD_MODELL)
    setAnbieter(kiAnbieter())
    setMeldung(gemini.trim() ? '✅ Gemini-Schlüssel gespeichert (nur auf diesem Gerät).' : 'Gemini-Schlüssel entfernt.')
  }

  async function testen() {
    speichereGemini()
    setTestet(true)
    setMeldung('')
    try {
      await testeGemini()
      setMeldung(`✅ Verbindung klappt (Modell: ${zuletztGenutztesModell()}).`)
    } catch (e) {
      setMeldung('⚠️ ' + (e as Error).message)
    }
    setModell(geminiModell()) // auch nach einem Fehler: ein abgeschaltetes Modell wurde evtl. automatisch zurückgesetzt
    verfuegbareModelle().then(setModelle)
    setTestet(false)
  }

  return (
    <Seite titel="Einstellungen">
      <Darstellung />
      <OhneKurzbefehle />
      <AppleAbgleich />
      <GarminEinstellung />
      <HeuteAnpassen />
      <DockSeiten />
      <KalenderFarbenEinstellung />
      <TermineZeitraum />
      <Wasserziel />

      <Karte titel="Foto-Analyse: Google Gemini (kostenlos)" akzent={GRUEN}>
        <p className="mb-3 text-[13px] leading-snug text-grau">
          Für die Foto-Analyse in „Ernährung“. Kostenlosen Schlüssel holen: auf{' '}
          <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer" className="underline" style={{ color: GRUEN }}>
            aistudio.google.com/apikey
          </a>{' '}
          mit deinem Google-Konto anmelden → „API-Schlüssel erstellen“ → kopieren → hier einfügen.
        </p>
        <SchluesselFeld wert={gemini} onAendern={setGemini} platzhalter="AIza…" />

        <label className="mb-1.5 block text-[13px] text-grau">Modell</label>
        <div className="mb-1 flex gap-2">
          <input value={modell} onChange={(e) => setModell(e.target.value)} list="gemini-modelle" autoCapitalize="off" spellCheck={false} className="h-11 min-w-0 flex-1 rounded-2xl bg-karte2 px-3 text-[15px] outline-none" />
          {modell !== STANDARD_MODELL && (
            <button onClick={() => setModell(STANDARD_MODELL)} className="tippbar rounded-2xl bg-karte2 px-3 text-[13px] text-grau">
              Standard
            </button>
          )}
        </div>
        <datalist id="gemini-modelle">
          {[...new Set([STANDARD_MODELL, ...modelle])].map((m) => (
            <option key={m} value={m} />
          ))}
        </datalist>
        <p className="mb-4 text-[12px] text-grau">
          „{STANDARD_MODELL}“ zeigt automatisch immer auf das aktuelle Flash-Modell von Google. Ist es überlastet oder abgeschaltet, nimmt die App von selbst ein anderes verfügbares Modell.
        </p>

        <div className="grid grid-cols-2 gap-2">
          <button onClick={speichereGemini} className="tippbar min-h-12 rounded-2xl text-[15px] font-semibold text-black" style={{ background: GRUEN }}>
            Speichern
          </button>
          <button onClick={testen} disabled={!gemini.trim() || testet} className="tippbar min-h-12 rounded-2xl bg-karte2 text-[15px] font-semibold disabled:opacity-40">
            {testet ? 'Teste …' : 'Testen'}
          </button>
        </div>
        {meldung && <p className="mt-3 whitespace-pre-line break-words text-[14px] leading-snug">{meldung}</p>}
      </Karte>

      <Karte titel="Alternative: Claude (Anthropic)">
        <p className="mb-3 text-[13px] leading-snug text-grau">
          Optional und kostenpflichtig (ein paar Cent pro Foto, Guthaben auf console.anthropic.com). Wird nur benutzt, wenn <b>kein</b> Gemini-Schlüssel eingetragen ist.
        </p>
        <SchluesselFeld wert={claude} onAendern={setClaude} platzhalter="sk-ant-…" />
        <button
          onClick={() => {
            setzeKiSchluessel(claude)
            setAnbieter(kiAnbieter())
            setMeldung(claude.trim() ? '✅ Claude-Schlüssel gespeichert.' : 'Claude-Schlüssel entfernt.')
          }}
          className="tippbar min-h-11 w-full rounded-2xl bg-karte2 text-[15px] font-semibold"
        >
          Claude-Schlüssel speichern
        </button>
      </Karte>

      <p className="px-1 text-[13px] text-grau">
        Aktiv für die Foto-Analyse: <b className="text-text">{anbieter ?? 'keine KI (nur manuelle Eingabe)'}</b>
      </p>

      <Karte titel="Datenschutz">
        <ul className="list-disc space-y-1.5 pl-5 text-[13px] leading-snug text-grau">
          <li>Schlüssel liegen nur im Speicher dieses Geräts, nicht im Code, nicht auf GitHub und nicht in Backups. Auf einem neuen Gerät trägst du sie neu ein.</li>
          <li>Für die Analyse wird nur das verkleinerte Foto (und dein Hinweis) verschickt, sonst keine Daten aus der App.</li>
          <li>Im kostenlosen Gemini-Tarif darf Google eingeschickte Inhalte zur Verbesserung seiner Dienste nutzen. Fotografiere also nur dein Essen.</li>
          <li>Ohne Schlüssel oder Internet funktioniert die manuelle Eingabe ganz normal weiter.</li>
        </ul>
      </Karte>

      <p className="pt-2 text-center text-[12px] text-grau">Life Dashboard · Version {__APP_VERSION__}</p>
    </Seite>
  )
}
