// Bereich "Schlaf": nur die letzte Nacht (Dauer, Schlafindex, Phasen aus Apple Health oder Garmin), Schlafenszeit und Ziel.
// Frühere Nächte bleiben gespeichert (für Schnitt, Erholung und Regelmäßigkeit), stehen hier aber nicht.
// Kommt eine Nacht aus Health, ersetzt sie die eigene Eingabe für diesen Tag.
import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Minus, Plus, Star } from 'lucide-react'
import { db, type Schlaf } from '../../core/db'
import { heute, tagPlus, uhrzeit } from '../../core/datum'
import { stundenText, zahl } from '../../core/format'
import { useEinstellung } from '../../core/einstellungen'
import Seite from '../../core/ui/Seite'
import Karte from '../../core/ui/Karte'
import Ring from '../../core/ui/Ring'
import Sheet from '../../core/ui/Sheet'
import { Eingabe, Knopf, Label, Leer } from '../../core/ui/Formular'
import { PhasenKarte, SchlafIndexKarte } from './HealthSchlaf'
import { useHealthNaechte } from '../../core/healthDaten'
import Herkunft from './Herkunft'
import Schlafenszeit from './Schlafenszeit'
import { hatParameter } from '../../core/adresse'

const FARBE = '#5e5ce6'

/** Fünf Sterne zum Antippen. */
function Sterne({ wert, onWahl, groesse = 22 }: { wert?: number; onWahl: (w: number) => void; groesse?: number }) {
  return (
    <div className="flex">
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} onClick={() => onWahl(n)} className="tippbar p-1" aria-label={`Qualität ${n} von 5`}>
          <Star size={groesse} color="#ffd60a" fill={wert && n <= wert ? '#ffd60a' : 'transparent'} />
        </button>
      ))}
    </div>
  )
}

function SchlafFormular({ offen, onZu, vorhanden }: { offen: boolean; onZu: () => void; vorhanden: Schlaf[] }) {
  const [datum, setDatum] = useState(heute())
  const [stunden, setStunden] = useState(8)
  const [qualitaet, setQualitaet] = useState<number | undefined>(3)
  const [garmin, setGarmin] = useState('') // Garmin Sleep Score als Text (freiwillig)

  // Gibt es für den Tag schon einen Eintrag (z. B. aus Health)? Dann seine Werte vorbelegen.
  const geladen = vorhanden.length > 0 // über "+ Eintrag" öffnet das Formular, bevor die Datenbank geantwortet hat
  useEffect(() => {
    const e = vorhanden.find((s) => s.datum === datum)
    if (offen && e) {
      setStunden(e.stunden)
      setQualitaet(e.qualitaet)
    }
    if (offen) setGarmin(e?.garminScore === undefined ? '' : String(e.garminScore))
    // eslint-disable-next-line react-hooks/exhaustive-deps -- nur bei Datumswechsel, Öffnen und wenn die Daten da sind
  }, [datum, offen, geladen])

  async function speichern() {
    const alt = vorhanden.find((s) => s.datum === datum)
    const score = garmin.trim() === '' ? NaN : Number(garmin.replace(',', '.'))
    const garminScore = Number.isFinite(score) ? Math.min(100, Math.max(0, Math.round(score))) : undefined
    // Garmin-Werte (Phasen, Zeiten, Nickerchen) des alten Eintrags behalten
    await db.schlaf.put({ ...alt, demo: undefined, datum, stunden, qualitaet, garminScore, quelle: alt?.quelle ?? 'manuell' })
    onZu()
  }

  return (
    <Sheet titel="Schlaf eintragen" offen={offen} onZu={onZu}>
      <div className="mb-4">
        <Eingabe label="Aufgewacht am" type="date" value={datum} max={heute()} onChange={(e) => setDatum(e.target.value)} />
      </div>
      <Label>Dauer</Label>
      <div className="mb-4 flex items-center justify-between rounded-2xl bg-karte2 p-2">
        <button onClick={() => setStunden((s) => Math.max(0, s - 0.25))} className="tippbar flex h-12 w-12 items-center justify-center rounded-full bg-mulde" aria-label="15 Minuten weniger">
          <Minus size={20} />
        </button>
        <span className="text-[24px] font-bold" style={{ color: FARBE }}>
          {stundenText(stunden)}
        </span>
        <button onClick={() => setStunden((s) => Math.min(16, s + 0.25))} className="tippbar flex h-12 w-12 items-center justify-center rounded-full bg-mulde" aria-label="15 Minuten mehr">
          <Plus size={20} />
        </button>
      </div>
      <Label>Wie gut hast du geschlafen?</Label>
      <div className="mb-5">
        <Sterne wert={qualitaet} onWahl={setQualitaet} groesse={32} />
      </div>
      <div className="mb-5">
        <Eingabe label="Garmin Sleep Score (freiwillig)" type="number" inputMode="numeric" min={0} max={100} placeholder="0 bis 100" value={garmin} onChange={(e) => setGarmin(e.target.value)} />
      </div>
      <Knopf farbe={FARBE} onClick={speichern}>
        Speichern
      </Knopf>
    </Sheet>
  )
}

export default function SchlafSeite() {
  const schlaf = useLiveQuery(() => db.schlaf.orderBy('datum').reverse().toArray(), []) ?? []
  const [ziel, setZiel] = useEinstellung<number>('schlafZiel', 8)
  const [formularOffen, setFormularOffen] = useState(() => hatParameter('neu')) // "?neu=1" öffnet das Formular direkt

  const letzteNacht = schlaf.find((s) => s.datum === heute()) ?? schlaf.find((s) => s.datum === tagPlus(heute(), -1))
  // Nächte aus den Health-Schlafphasen (für Schlafindex und Phasen-Balken)
  const healthNaechte = useHealthNaechte(365)
  const healthLetzte = letzteNacht ? healthNaechte.find((n) => n.datum === letzteNacht.datum) : undefined
  const garminTage = new Set(schlaf.filter((s) => s.quelle === 'garmin').map((s) => s.datum))
  // Einschlaf- und Aufwachzeit der letzten Nacht: aus dem Eintrag (Garmin), sonst aus Health
  const zeiten = letzteNacht?.einschlafen && letzteNacht.aufwachen ? letzteNacht : healthLetzte?.einschlafen ? healthLetzte : undefined

  return (
    <Seite titel="Schlaf" farbe={FARBE}>
      <Karte titel="Letzte Nacht" akzent={FARBE} rechts={<Herkunft health={letzteNacht?.quelle === 'health'} garmin={letzteNacht?.quelle === 'garmin'} />}>
        {letzteNacht ? (
          <div className="flex items-center gap-5">
            <Ring fortschritt={letzteNacht.stunden / ziel} farbe={FARBE} groesse={112} dicke={14}>
              <div>
                <p className="text-[24px] font-bold leading-none">{zahl(letzteNacht.stunden)}</p>
                <p className="mt-0.5 text-[11px] text-grau">Stunden</p>
              </div>
            </Ring>
            <div>
              <p className="text-[15px]">{stundenText(letzteNacht.stunden)}</p>
              {zeiten && (
                <p className="text-[13px] text-grau">
                  {uhrzeit(zeiten.einschlafen!)}–{uhrzeit(zeiten.aufwachen!)}
                </p>
              )}
              {!!letzteNacht.nickerchenMin && <p className="text-[13px] text-grau">+ Nickerchen {letzteNacht.nickerchenMin} min</p>}
              {letzteNacht.garminScore !== undefined && <p className="text-[13px] text-grau">Garmin-Schlafwert {letzteNacht.garminScore}</p>}
              <p className="mb-1 text-[13px] text-grau">Ziel: {stundenText(ziel)}</p>
              <Sterne wert={letzteNacht.qualitaet} onWahl={(q) => db.schlaf.update(letzteNacht.datum, { qualitaet: q })} />
            </div>
          </div>
        ) : (
          <Leer>Noch kein Eintrag für letzte Nacht.</Leer>
        )}
      </Karte>

      {/* Nur mit Schlafphasen (aus Apple Health oder Garmin) */}
      {healthLetzte && <SchlafIndexKarte nacht={healthLetzte} alle={healthNaechte} ziel={ziel} garmin={garminTage.has(healthLetzte.datum)} />}
      <Schlafenszeit naechte={healthNaechte} ziel={ziel} />
      {healthLetzte && <PhasenKarte nacht={healthLetzte} garmin={garminTage.has(healthLetzte.datum)} />}

      <button onClick={() => setFormularOffen(true)} className="tippbar flex h-14 items-center justify-center gap-2 rounded-2xl text-[17px] font-semibold" style={{ background: FARBE }}>
        <Plus size={22} /> Schlaf eintragen
      </button>

      <Karte>
        <div className="flex items-center justify-between">
          <span className="text-[15px]">Schlafziel</span>
          <div className="flex items-center gap-3">
            <button onClick={() => setZiel(Math.max(5, ziel - 0.5))} className="tippbar flex h-10 w-10 items-center justify-center rounded-full bg-karte2" aria-label="Ziel verringern">
              <Minus size={18} />
            </button>
            <span className="w-12 text-center text-[17px] font-semibold">{zahl(ziel)} h</span>
            <button onClick={() => setZiel(Math.min(12, ziel + 0.5))} className="tippbar flex h-10 w-10 items-center justify-center rounded-full bg-karte2" aria-label="Ziel erhöhen">
              <Plus size={18} />
            </button>
          </div>
        </div>
      </Karte>

      <SchlafFormular offen={formularOffen} onZu={() => setFormularOffen(false)} vorhanden={schlaf} />
    </Seite>
  )
}
