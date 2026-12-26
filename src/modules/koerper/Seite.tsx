// Bereich "Körper", in Gruppen: oben Herz (Ruhepuls, Pulskurve, Pulszonen, Ausdauer-Trend, HRV), dann Energie, Atmung und Gewicht.
// Werte kommen direkt von Garmin (Einstellungen → Garmin) oder aus Apple Health. Karten ohne Werte erscheinen nicht.
// Gewicht kommt aus Apple Health oder deiner eigenen Eingabe (dieselbe Tabelle wie bei Fitness).
import { useState, type ReactNode } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { db } from '../../core/db'
import { tagPlus } from '../../core/datum'
import { kurzDatum, zahl } from '../../core/format'
import { useHealthVerlauf } from '../../core/healthDaten'
import Seite from '../../core/ui/Seite'
import Karte from '../../core/ui/Karte'
import HealthSymbol from '../../core/ui/HealthSymbol'
import { ZeitraumWahl, zeitraumAb, type ZeitraumLabel } from '../../core/ui/Zeitraum'
import { GewichtKarte } from '../fitness/Diagramme'
import { Segment } from '../fitness/Bausteine'
import { GarminKnopf, useGarminVerbindung } from '../mehr/Garmin'
import BodyBatteryKarte from './BodyBatteryKarte'
import EinfluesseKarte from './EinfluesseKarte'
import { LUFT, ROT } from './farben'
import HerzKarte from './HerzKarte'
import HrvKarte from './HrvKarte'
import PulskurveKarte from './PulskurveKarte'
import PulszonenKarte from './PulszonenKarte'
import TrendKarte from './TrendKarte'
import StressMusterKarte from './StressMusterKarte'
import { DIAGRAMM } from '../../core/ui/diagramm'

const FARBE = '#40c8e0'
const achse = { tick: { fill: '#8e8e93', fontSize: 11 }, axisLine: false, tickLine: false } as const
const tooltipStil = { background: 'var(--color-hinweis)', border: 'none', borderRadius: 12, color: 'var(--color-text)', fontSize: 13 }

/** Liniendiagramm für einen Wert über die Zeit (z. B. KFA), mit Zeitraum-Wahl. Ohne Werte erscheint die Karte nicht, mit nur einem Wert ohne Diagramm. */
function VerlaufKarte({ titel, einheit, werte, farbe, oben }: { titel: string; einheit: string; werte: { datum: string; wert: number }[]; farbe: string; oben?: ReactNode }) {
  const [zeitraum, setZeitraum] = useState<ZeitraumLabel>('1J')
  const imZeitraum = werte.filter((w) => w.datum >= zeitraumAb(zeitraum))
  const erster = imZeitraum[0]
  // x = Tage seit dem ersten Wert -> echte Zeitachse (Abstände zwischen Messungen stimmen)
  const daten = imZeitraum.map((w) => ({ ...w, x: Math.round((Date.parse(w.datum + 'T12:00:00') - Date.parse(erster.datum + 'T12:00:00')) / 86400000) }))
  const letzter = werte[werte.length - 1]
  if (!letzter) return null

  return (
    <Karte
      titel={titel}
      akzent={farbe}
      rechts={
        <span className="flex items-center gap-1.5 text-[17px] font-bold">
          <HealthSymbol />
          {zahl(letzter.wert)} {einheit}
        </span>
      }
    >
      {oben}
      {werte.length >= 2 && <ZeitraumWahl wert={zeitraum} onWahl={setZeitraum} />}
      {daten.length >= 2 && (
        <div className="h-40">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={daten} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
              <XAxis
                dataKey="x"
                type="number"
                domain={['dataMin', 'dataMax']}
                tickCount={4}
                tickFormatter={(x) => kurzDatum(tagPlus(erster.datum, Number(x))).replace(/^\w+\.,\s*/, '')}
                {...achse}
              />
              <YAxis domain={[(min: number) => Math.floor(min - 1), (max: number) => Math.ceil(max + 1)]} {...achse} width={44} />
              <Tooltip
                contentStyle={tooltipStil}
                formatter={(v) => [`${zahl(Number(v))} ${einheit}`, titel]}
                labelFormatter={(_, p) => (p?.[0]?.payload?.datum ? kurzDatum(p[0].payload.datum) : '')}
              />
              <Line {...DIAGRAMM} type="monotone" dataKey="wert" stroke={farbe} strokeWidth={3} dot={daten.length <= 40 ? { r: 3, fill: farbe } : false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </Karte>
  )
}

/** Überschrift einer Gruppe, wie auf "Mehr". */
const Gruppe = ({ name }: { name: string }) => <h2 className="-mb-1 mt-3 px-1 text-[13px] font-semibold text-grau">{name}</h2>

/** Zwei bis drei verwandte Werte in einer Karte, zum Umschalten. Einträge ohne Werte fehlen. */
function Umschaltkarte({ auswahl }: { auswahl: { id: string; titel: string; einheit: string; werte: { datum: string; wert: number }[]; farbe: string }[] }) {
  const da = auswahl.filter((a) => a.werte.length > 0)
  const [id, setId] = useState('')
  const w = da.find((a) => a.id === id) ?? da[0]
  if (!w) return null
  return (
    <VerlaufKarte
      key={w.id}
      titel={w.titel}
      einheit={w.einheit}
      werte={w.werte}
      farbe={w.farbe}
      oben={da.length > 1 && <Segment label="Wert" optionen={da.map((a) => [a.id, a.titel] as const)} wert={w.id} onWahl={setId} />}
    />
  )
}

export default function KoerperSeite() {
  const gewicht = useLiveQuery(() => db.gewicht.orderBy('datum').last(), [])
  const kfa = useHealthVerlauf('kfa')
  const cm = useHealthVerlauf('groesse').at(-1)?.wert
  const puls = useHealthVerlauf('puls')
  const sauerstoff = useHealthVerlauf('sauerstoff')
  const atem = useHealthVerlauf('atemfrequenz')
  const sys = useHealthVerlauf('blutdruckSys')
  const dia = useHealthVerlauf('blutdruckDia')
  const energie = useHealthVerlauf('bodyBattery').length + useHealthVerlauf('stress').length > 0
  const bmi = gewicht && cm ? gewicht.kg / (cm / 100) ** 2 : undefined
  const garmin = useGarminVerbindung()

  return (
    <Seite titel="Körper" farbe={FARBE}>
      <HerzKarte />
      {/* Mit Garmin die echte Kurve, sonst der Tagesschnitt aus Apple Health */}
      {garmin ? <PulskurveKarte /> : <VerlaufKarte titel="Ø Puls am Tag" einheit="bpm" werte={puls} farbe={ROT} />}
      <PulszonenKarte />
      <TrendKarte />
      <HrvKarte />
      <Umschaltkarte
        auswahl={[
          { id: 'sys', titel: 'Blutdruck oben', einheit: 'mmHg', werte: sys, farbe: '#FF453A' },
          { id: 'dia', titel: 'Blutdruck unten', einheit: 'mmHg', werte: dia, farbe: '#FF9F0A' },
        ]}
      />

      {energie && <Gruppe name="Energie" />}
      <BodyBatteryKarte />
      <StressMusterKarte />
      <EinfluesseKarte />

      {sauerstoff.length + atem.length > 0 && <Gruppe name="Atmung" />}
      <Umschaltkarte
        auswahl={[
          { id: 'sauerstoff', titel: 'Blutsauerstoff', einheit: '%', werte: sauerstoff, farbe: LUFT },
          { id: 'atem', titel: 'Atemfrequenz', einheit: '/min', werte: atem, farbe: LUFT },
        ]}
      />

      <Gruppe name="Gewicht & Fett" />
      <GewichtKarte />
      <VerlaufKarte titel="Körperfett" einheit="%" werte={kfa} farbe="#FF9F0A" />
      {bmi && (
        <p className="px-1 text-[13px] text-grau">
          BMI {zahl(bmi)} bei {zahl(cm!, 0)} cm. Unterscheidet nicht zwischen Muskeln und Fett.
        </p>
      )}

      <GarminKnopf />
    </Seite>
  )
}
