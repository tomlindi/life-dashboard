// Karte "Heute im Kalender" auf der Startseite: die Termine von heute (sonst die von morgen) mit Uhrzeit,
// Kalenderfarbe als Streifen, Titel und darunter Ort, Dauer oder Kalender. "Alle" öffnet den Kalender.
import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, type Termin } from '../../core/db'
import { heute, tagPlus } from '../../core/datum'
import { minutenText } from '../../core/format'
import { lesbar } from '../../core/darstellung'
import Karte from '../../core/ui/Karte'
import { SPANNE } from '../heute/karten'
import { ROT, kalenderName, useKalenderFarben } from './farben'
import { ganztaegigAm, letzterTag, liegtAm, tagNummer, zeitAm } from './mehrtaegig'

const MAX = 4 // mehr Termine als Zeile "+2 weitere"

/** "6 Stunden", "1 h 30 min", "45 min" (ohne Ende: nichts) */
function dauerText(t: Termin): string | undefined {
  if (!t.ende) return undefined
  const min = Math.round((Date.parse(t.ende) - Date.parse(t.start)) / 60000)
  if (min <= 0) return undefined
  return min % 60 === 0 && min >= 120 ? `${min / 60} Stunden` : minutenText(min)
}

export function HeuteImKalender() {
  const { farbe, sichtbar } = useKalenderFarben() // Farbstreifen wie in Apple Kalender; ausgeblendete Kalender weglassen
  const h = heute()
  const morgenTag = tagPlus(h, 1)
  // Termine, die vor übermorgen beginnen und bis heute oder später dauern. Der Blick ein Jahr zurück
  // erwischt auch mehrtägige Termine, die schon vor heute angefangen haben (z. B. Urlaub seit gestern).
  const termine =
    useLiveQuery(
      () =>
        db.termine
          .where('start')
          .between(new Date(`${tagPlus(h, -366)}T00:00:00`).toISOString(), new Date(`${tagPlus(h, 2)}T00:00:00`).toISOString())
          .sortBy('start'),
      [h],
    ) ?? []
  const jetzt = new Date().toISOString()
  // Heute: noch nicht vorbei (ganztägige bzw. mehrtägige Termine gelten den ganzen Tag)
  const heutige = termine.filter((t) => sichtbar(t.kalender) && liegtAm(t, h) && (ganztaegigAm(t, h) || letzterTag(t) > h || (t.ende ?? t.start) >= jetzt))
  const morgen = termine.filter((t) => sichtbar(t.kalender) && liegtAm(t, morgenTag))
  const liste = heutige.length ? heutige : morgen
  const tag = heutige.length ? h : morgenTag

  return (
    <Karte
      className={SPANNE.halb}
      titel={heutige.length || !morgen.length ? 'Heute im Kalender' : 'Morgen im Kalender'}
      akzent={ROT}
      rechts={
        <Link to="/kalender" className="tippbar text-[14px] font-semibold" style={{ color: lesbar(ROT) }}>
          Alle
        </Link>
      }
    >
      {liste.length === 0 ? (
        <p className="text-[14px] text-grau">{termine.some((t) => sichtbar(t.kalender) && liegtAm(t, h)) ? 'Heute keine Termine mehr, morgen auch nicht.' : 'Keine Termine heute und morgen.'}</p>
      ) : (
        <div className="flex flex-col gap-2.5">
          {liste.slice(0, MAX).map((t) => {
            const z = ganztaegigAm(t, tag) ? null : zeitAm(t, tag)
            return (
              <Link key={t.id} to={`/kalender?tag=${tag}`} className="tippbar flex items-stretch gap-3 rounded-2xl bg-text/5 px-3 py-2.5">
                <span className="w-[60px] shrink-0 text-[13px] leading-[1.4] text-grau">
                  {z ? (
                    <>
                      {z.von}
                      {z.bis && (
                        <>
                          <br />
                          {z.bis}
                        </>
                      )}
                    </>
                  ) : (
                    'ganztägig'
                  )}
                </span>
                <span className="w-1 shrink-0 rounded-full" style={{ background: farbe(t.kalender) }} />
                <span className="min-w-0">
                  <span className="block truncate text-[15px] font-semibold">{t.titel}</span>
                  <span className="block truncate text-[13px] text-grau">{t.ort || (z ? dauerText(t) : tagNummer(t, tag)) || kalenderName(t.kalender)}</span>
                </span>
              </Link>
            )
          })}
          {liste.length > MAX && <p className="px-1 text-[12px] text-grau">+{liste.length - MAX} weitere</p>}
        </div>
      )}
    </Karte>
  )
}
