// Karte "Puls am Tag" auf Körper: Pulskurve eines Tages direkt von Garmin, mit Schlaf und Workouts als Flächen dahinter.
// Kommt bei jedem Öffnen frisch über den Worker (gemerkt nur bis zum Schließen der App). Ohne Garmin-Verbindung unsichtbar.
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Area, AreaChart, ReferenceArea, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { db } from '../../core/db'
import { heute, tagPlus, tagVon, uhrzeit } from '../../core/datum'
import { kurzDatum, mittel } from '../../core/format'
import { WorkerVeraltet, holePuls, type PulsTag } from '../../core/garmin'
import { DIAGRAMM } from '../../core/ui/diagramm'
import Karte from '../../core/ui/Karte'
import { Kennzahlen } from '../fitness/Bausteine'
import { ohneDoppelte } from '../fitness/workouts'
import { useGarminVerbindung } from '../mehr/Garmin'
import { ROT } from './farben'

const gemerkt = new Map<string, PulsTag | null>()
const achse = { tick: { fill: '#8e8e93', fontSize: 11 }, axisLine: false, tickLine: false } as const
const STUNDE = 3_600_000

export default function PulskurveKarte() {
  const v = useGarminVerbindung()
  const [tag, setTag] = useState(heute())
  const [stand, setStand] = useState<{ tag: string; puls?: PulsTag | null; fehler?: Error } | null>(null)
  const { url, code, letzterAbgleich } = v ?? {}

  useEffect(() => {
    if (!url || !code) return
    let aktuell = true
    // Heute wächst die Kurve noch, deshalb nach jedem Abgleich neu holen. Vergangene Tage sind fertig.
    const schluessel = `${tag}|${tag === heute() ? letzterAbgleich : ''}`
    if (gemerkt.has(schluessel)) setStand({ tag, puls: gemerkt.get(schluessel) })
    else
      holePuls({ url, code }, tag).then(
        (puls) => {
          gemerkt.set(schluessel, puls)
          if (aktuell) setStand({ tag, puls })
        },
        (fehler: Error) => aktuell && setStand({ tag, fehler }),
      )
    return () => {
      aktuell = false
    }
  }, [url, code, letzterAbgleich, tag])

  const start = new Date(`${tag}T00:00:00`).getTime()
  const ende = new Date(`${tagPlus(tag, 1)}T00:00:00`).getTime()
  const flaechen =
    useLiveQuery(async () => {
      const schlaf = (await db.schlaf.bulkGet([tag, tagPlus(tag, 1)])).flatMap((s) => (s?.einschlafen && s.aufwachen ? [{ von: Date.parse(s.einschlafen), bis: Date.parse(s.aufwachen), farbe: '#5e5ce6' }] : []))
      const sport = ohneDoppelte(await db.workouts.where('start').between(tagPlus(tag, -1), tagPlus(tag, 2)).toArray())
        .filter((w) => tagVon(w.start) === tag)
        .map((w) => ({ von: Date.parse(w.start), bis: Date.parse(w.start) + w.dauerMin * 60_000, farbe: ROT }))
      return [...schlaf, ...sport].map((f) => ({ ...f, von: Math.max(start, f.von), bis: Math.min(ende, f.bis) })).filter((f) => f.bis > f.von)
    }, [tag]) ?? []

  if (!v) return null
  const da = stand?.tag === tag ? stand : null // sonst lädt der neue Tag noch
  const punkte = da?.puls?.punkte ?? []
  const pfeil = 'tippbar flex h-9 w-9 items-center justify-center rounded-full bg-karte2 disabled:opacity-30'

  return (
    <Karte
      titel="Puls am Tag"
      akzent={ROT}
      rechts={
        <div className="flex items-center gap-2">
          <button className={pfeil} onClick={() => setTag(tagPlus(tag, -1))} aria-label="Tag zurück">
            <ChevronLeft size={18} />
          </button>
          <span className="min-w-16 text-center text-[13px] font-semibold">{tag === heute() ? 'Heute' : kurzDatum(tag)}</span>
          <button className={pfeil} onClick={() => setTag(tagPlus(tag, 1))} disabled={tag >= heute()} aria-label="Tag vor">
            <ChevronRight size={18} />
          </button>
        </div>
      }
    >
      {punkte.length > 1 ? (
        <>
          <Kennzahlen
            werte={[
              { wert: String(da!.puls!.min), label: 'Tiefster' },
              { wert: String(Math.round(mittel(punkte.flatMap((p) => (p.puls === null ? [] : [p.puls])))!)), label: 'Schnitt' },
              { wert: String(da!.puls!.max), label: 'Höchster' },
            ]}
          />
          <div className="mt-3 h-44">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={punkte} margin={{ top: 8, right: 4, left: -8, bottom: 0 }}>
                <defs>
                  <linearGradient id="pulsverlauf" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={ROT} stopOpacity={0.35} />
                    <stop offset="100%" stopColor={ROT} stopOpacity={0} />
                  </linearGradient>
                </defs>
                {flaechen.map((f) => (
                  <ReferenceArea key={`${f.farbe}${f.von}`} x1={f.von} x2={f.bis} fill={f.farbe} fillOpacity={0.18} strokeOpacity={0} />
                ))}
                <XAxis dataKey="zeit" type="number" domain={[start, ende]} ticks={[0, 6, 12, 18].map((s) => start + s * STUNDE)} tickFormatter={(t) => `${new Date(Number(t)).getHours()} Uhr`} {...achse} />
                <YAxis domain={[(min: number) => Math.floor((min - 5) / 10) * 10, (max: number) => Math.ceil((max + 5) / 10) * 10]} tickCount={4} allowDecimals={false} {...achse} width={44} />
                <Tooltip
                  contentStyle={{ background: 'var(--color-hinweis)', border: 'none', borderRadius: 12, color: 'var(--color-text)', fontSize: 13 }}
                  itemStyle={{ color: 'var(--color-text)' }}
                  labelFormatter={(t) => `${uhrzeit(new Date(Number(t)).toISOString())} Uhr`}
                  formatter={(w) => [String(w), 'Puls']}
                />
                <Area {...DIAGRAMM} type="monotone" dataKey="puls" stroke={ROT} strokeWidth={2} fill="url(#pulsverlauf)" dot={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          {flaechen.length > 0 && (
            <div className="mt-2 flex gap-4 text-[12px] text-grau">
              {[['#5e5ce6', 'Schlaf'], [ROT, 'Training']]
                .filter(([farbe]) => flaechen.some((f) => f.farbe === farbe))
                .map(([farbe, text]) => (
                  <span key={text} className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: farbe }} /> {text}
                  </span>
                ))}
            </div>
          )}
        </>
      ) : da?.fehler instanceof WorkerVeraltet ? (
        <Link to="/einstellungen/garmin" className="tippbar block text-[14px] text-grau">
          Dafür braucht dein Garmin-Worker einmal ein Update. <b style={{ color: ROT }}>So geht’s ›</b>
        </Link>
      ) : (
        <p className="text-[14px] text-grau">{!da ? 'Wird geladen …' : da.fehler ? `⚠️ ${da.fehler.message}` : 'Für diesen Tag hat Garmin noch keinen Puls.'}</p>
      )}
    </Karte>
  )
}
