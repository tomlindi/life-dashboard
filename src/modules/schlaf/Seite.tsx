// Bereich "Schlaf": letzte Nacht, Schlafindex, Schlafenszeit, Phasen und Schlafzeiten (aus Apple Health oder Garmin),
// Ziel, Diagramm, Verlauf, Wochendurchschnitte, Qualität 1–5. Kommt eine Nacht aus Health, ersetzt sie die eigene Eingabe für diesen Tag.
import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Minus, Plus, Star } from 'lucide-react'
import { Bar, BarChart, Cell, ReferenceLine, ResponsiveContainer, Tooltip, XAxis } from 'recharts'
import { db, type Schlaf } from '../../core/db'
import { heute, kurzerWochentag, letzteTage, tagPlus, uhrzeit } from '../../core/datum'
import { kurzDatum, mittel, stundenText, zahl } from '../../core/format'
import { useEinstellung } from '../../core/einstellungen'
import Seite from '../../core/ui/Seite'
import Karte from '../../core/ui/Karte'
import Ring from '../../core/ui/Ring'
import Sheet from '../../core/ui/Sheet'
import { Eingabe, Knopf, Label, Leer } from '../../core/ui/Formular'
import SchlafVerlauf from './Verlauf'
import IndexVerlauf from './IndexVerlauf'
import { PhasenKarte, SchlafIndexKarte } from './HealthSchlaf'
import { useHealthNaechte } from '../../core/healthDaten'
import Herkunft from './Herkunft'
import Schlafenszeit from './Schlafenszeit'
import Schlafzeiten from './Schlafzeiten'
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
  const nach = new Map(schlaf.map((s) => [s.datum, s]))
  const garminTage = new Set(schlaf.filter((s) => s.quelle === 'garmin').map((s) => s.datum))
  // Einschlaf- und Aufwachzeit der letzten Nacht: aus dem Eintrag (Garmin), sonst aus Health
  const zeiten = letzteNacht?.einschlafen && letzteNacht.aufwachen ? letzteNacht : healthLetzte?.einschlafen ? healthLetzte : undefined

  // Diagramm: letzte 14 Nächte
  const daten = letzteTage(14).map((tag) => ({ tag, name: kurzerWochentag(tag).slice(0, 2), stunden: nach.get(tag)?.stunden ?? 0 }))

  // Durchschnitt je Woche: Blöcke à 7 Tage, die jüngste Woche zuerst
  const wochen = [0, 1, 2, 3].map((w) => {
    const ende = tagPlus(heute(), -7 * w)
    const tage = Array.from({ length: 7 }, (_, i) => tagPlus(ende, -i))
    const werte = tage.map((t) => nach.get(t)?.stunden).filter((x): x is number => x !== undefined)
    return { label: w === 0 ? 'Letzte 7 Tage' : `Vor ${w} ${w === 1 ? 'Woche' : 'Wochen'}`, schnitt: mittel(werte), anzahl: werte.length }
  })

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
      {healthNaechte.length > 0 && <PhasenKarte naechte={healthNaechte} garminTage={garminTage} />}
      <Schlafzeiten naechte={healthNaechte} />
      <IndexVerlauf naechte={healthNaechte} schlaf={schlaf} ziel={ziel} />

      <button onClick={() => setFormularOffen(true)} className="tippbar flex h-14 items-center justify-center gap-2 rounded-2xl text-[17px] font-semibold" style={{ background: FARBE }}>
        <Plus size={22} /> Schlaf eintragen
      </button>

      <Karte titel="Letzte 14 Nächte" akzent={FARBE} rechts={<span className="text-[12px] text-grau">Ziel {zahl(ziel)} h</span>}>
        <div className="h-40">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={daten} margin={{ top: 8, right: 0, left: 0, bottom: 0 }}>
              <XAxis dataKey="name" tick={{ fill: '#8e8e93', fontSize: 11 }} axisLine={false} tickLine={false} interval={0} />
              <Tooltip
                cursor={false}
                itemStyle={{ color: 'var(--color-text)' }} contentStyle={{ background: 'var(--color-hinweis)', border: 'none', borderRadius: 12, color: 'var(--color-text)', fontSize: 13 }}
                formatter={(v) => [stundenText(Number(v)), 'Schlaf']}
                labelFormatter={() => ''}
              />
              <ReferenceLine y={ziel} stroke="#8e8e93" strokeDasharray="4 4" />
              <Bar dataKey="stunden" radius={[5, 5, 5, 5]} minPointSize={3}>
                {daten.map((d) => (
                  <Cell key={d.tag} fill={d.stunden === 0 ? 'var(--color-linie)' : d.stunden >= ziel ? FARBE : '#3a3990'} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Karte>

      <SchlafVerlauf schlaf={schlaf} ziel={ziel} />

      <Karte titel="Durchschnitt pro Woche">
        <ul className="space-y-2">
          {wochen.map((w) => (
            <li key={w.label} className="flex items-center justify-between">
              <span className="text-[15px]">{w.label}</span>
              <span className="text-[15px] font-semibold" style={{ color: w.schnitt !== null && w.schnitt >= ziel ? FARBE : 'var(--color-text)' }}>
                {w.schnitt === null ? '–' : stundenText(Math.round(w.schnitt * 4) / 4)}
                <span className="ml-1 text-[12px] font-normal text-grau">({w.anzahl} Nächte)</span>
              </span>
            </li>
          ))}
        </ul>
        <div className="mt-4 flex items-center justify-between border-t border-linie pt-3">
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

      <Karte titel="Nächte bewerten">
        {schlaf.length === 0 ? (
          <Leer>Noch keine Schlafdaten. Trag sie ein, importiere sie aus Apple Health oder verbinde Garmin.</Leer>
        ) : (
          <ul>
            {schlaf.slice(0, 14).map((s, i) => (
              <li key={s.datum} className={`flex min-h-12 items-center gap-2 ${i > 0 ? 'border-t border-linie' : ''}`}>
                <div className="flex-1">
                  <p className="text-[15px]">{kurzDatum(s.datum)}</p>
                  <p className="text-[12px] text-grau">
                    {stundenText(s.stunden)}
                    {!!s.nickerchenMin && ` + ${s.nickerchenMin} min Nickerchen`} · {s.quelle === 'health' ? 'Health' : s.quelle === 'garmin' ? 'Garmin' : 'manuell'}
                  </p>
                </div>
                <Sterne wert={s.qualitaet} onWahl={(q) => db.schlaf.update(s.datum, { qualitaet: q })} groesse={18} />
              </li>
            ))}
          </ul>
        )}
      </Karte>

      <SchlafFormular offen={formularOffen} onZu={() => setFormularOffen(false)} vorhanden={schlaf} />
    </Seite>
  )
}
