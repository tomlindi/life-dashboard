// Monatsansicht zum Durchscrollen, mit drei Stufen: kompakt (Punkte), gestapelt (Balken), details (Titel).
// Mehrtägige Termine laufen als Balken durch die Woche. Ein Tipp auf einen Tag öffnet die Tagesansicht.
import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { Termin } from '../../core/db'
import { heute, tagVon } from '../../core/datum'
import { lesbar } from '../../core/darstellung'
import { ROT, kalenderName, schriftAuf } from './farben'
import { letzterTag, liegtAm } from './mehrtaegig'
import { monatPlus, monatVon, monatsId, spuren, wochenImMonat, type Monat } from './raster'

export type Stufe = 'kompakt' | 'gestapelt' | 'details'
const MAX = { kompakt: 0, gestapelt: 6, details: 4 }
const VORHER = 12
const KOPF = 50 // px, Zeile mit dem Monatsnamen
const ANZAHL = 27
const ZEILE = { kompakt: 62, gestapelt: 78, details: 112 } // px, Höhe einer Woche

export const WOCHENTAGE = ['M', 'D', 'M', 'D', 'F', 'S', 'S']
/** Zeile mit den Wochentagen, in Monat und Tag gleich. */
export const Wochentage = () => (
  <div className="grid grid-cols-7 text-center">
    {WOCHENTAGE.map((w, i) => (
      <span key={i} className="text-[11px] font-semibold text-grau">
        {w}
      </span>
    ))}
  </div>
)

interface Props {
  termine: Termin[]
  farbe: (k?: string) => string
  stufe: Stufe
  ziel: { tag: string; nr: number; weich?: boolean } // dorthin scrollen, bei neuer nr erneut
  onTag: (tag: string) => void
  onSichtbar: (m: Monat) => void
}

export default function MonatsAnsicht({ termine, farbe, stufe, ziel, onTag, onSichtbar }: Props) {
  const [liste, setListe] = useState(() => ({ ab: monatPlus(monatVon(ziel.tag), -VORHER), anzahl: ANZAHL }))
  const box = useRef<HTMLDivElement>(null)
  const zuletzt = useRef(ziel.nr) // nur ein neuer Befehl gleitet, alles andere springt
  const halten = useRef<string | null>(null) // nach "Frühere Monate" hier stehen bleiben
  const zielMonat = monatsId(monatVon(ziel.tag))
  const monate = useMemo(() => Array.from({ length: liste.anzahl }, (_, i) => monatPlus(liste.ab, i)), [liste])

  // Liegt das Ziel außerhalb (z. B. aus der Jahresansicht), die Liste dorthin verlegen, danach scrollen
  useLayoutEffect(() => {
    const id = halten.current ?? zielMonat
    halten.current = null
    if (!monate.some((m) => monatsId(m) === id)) setListe({ ab: monatPlus(monatVon(ziel.tag), -VORHER), anzahl: ANZAHL })
    else box.current?.querySelector(`[data-monat="${id}"]`)?.scrollIntoView({ block: 'start', behavior: ziel.weich && ziel.nr !== zuletzt.current ? 'smooth' : 'instant' })
    zuletzt.current = ziel.nr
  }, [ziel.nr, liste.ab, stufe]) // eslint-disable-line react-hooks/exhaustive-deps -- nur auf Befehl scrollen

  // Welcher Monat steht oben? Am Ende der Liste kommen weitere dazu.
  useEffect(() => {
    const main = box.current?.closest('main')
    if (!main) return
    let bild = 0
    const pruefe = () => {
      cancelAnimationFrame(bild)
      bild = requestAnimationFrame(() => {
        const oben = main.getBoundingClientRect().top + 190
        const alle = [...(box.current?.querySelectorAll<HTMLElement>('[data-monat]') ?? [])]
        const el = alle.find((e) => e.getBoundingClientRect().bottom > oben)
        if (el) onSichtbar({ jahr: Number(el.dataset.monat!.slice(0, 4)), monat: Number(el.dataset.monat!.slice(5)) - 1 })
        if (main.scrollHeight - main.scrollTop - main.clientHeight < 1200) setListe((l) => (l.anzahl < 160 ? { ...l, anzahl: l.anzahl + 12 } : l))
      })
    }
    pruefe()
    main.addEventListener('scroll', pruefe, { passive: true })
    return () => {
      cancelAnimationFrame(bild)
      main.removeEventListener('scroll', pruefe)
    }
  }, [liste, stufe]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div ref={box}>
      <button
        onClick={() => {
          halten.current = monatsId(liste.ab)
          setListe({ ab: monatPlus(liste.ab, -VORHER), anzahl: liste.anzahl + VORHER })
        }}
        className="tippbar min-h-11 w-full text-[14px] font-semibold" style={{ color: lesbar(ROT) }}>
        Frühere Monate
      </button>
      {monate.map((m) => (
        <MonatsBlock key={monatsId(m)} m={m} termine={termine} farbe={farbe} stufe={stufe} onTag={onTag} />
      ))}
    </div>
  )
}

const MonatsBlock = memo(function MonatsBlock({ m, termine, farbe, stufe, onTag }: { m: Monat } & Pick<Props, 'termine' | 'farbe' | 'stufe' | 'onTag'>) {
  const wochen = wochenImMonat(m)
  const [anfang, ende] = [`${monatsId(m)}-01`, `${monatsId(m)}-31`]
  const imMonat = termine.filter((t) => tagVon(t.start) <= ende && letzterTag(t) >= anfang)
  const spalte = wochen[0].findIndex(Boolean)
  return (
    // content-visibility: Monate außerhalb des Bildschirms kosten fast nichts. Die Höhe muss genau stimmen, sonst verspringt das Scrollen
    <section data-monat={monatsId(m)} aria-label={`${new Date(m.jahr, m.monat, 1).toLocaleDateString('de-DE', { month: 'long', year: 'numeric' })}`} style={{ scrollMarginTop: 114, contentVisibility: 'auto', containIntrinsicSize: `auto ${KOPF + wochen.length * (ZEILE[stufe] + 1)}px` }}>
      <div className="grid h-[50px] grid-cols-7 pt-4">
        <h2 className="whitespace-nowrap text-center text-[20px] font-bold" style={{ gridColumnStart: spalte + 1, color: monatsId(m) === heute().slice(0, 7) ? ROT : undefined }}>
          {new Date(m.jahr, m.monat, 1).toLocaleDateString('de-DE', { month: 'short' }).replace('.', '')}
        </h2>
      </div>
      {wochen.map((w, i) => (
        <Woche key={i} woche={w} termine={imMonat} farbe={farbe} stufe={stufe} onTag={onTag} />
      ))}
    </section>
  )
})

function Woche({ woche, termine, farbe, stufe, onTag }: { woche: (string | null)[] } & Pick<Props, 'termine' | 'farbe' | 'stufe' | 'onTag'>) {
  const h = heute()
  const { teile, mehr } = spuren(woche, termine, MAX[stufe])
  const hoch = stufe === 'details' ? 'h-[17px]' : 'h-[5px]'
  return (
    <div className="relative grid grid-cols-7 border-t border-linie">
      {/* Knöpfe für die Tage liegen über allem, die Termine sind nur Anzeige */}
      {woche.map((tag, i) => {
        if (!tag) return <span key={i} style={{ gridColumn: i + 1, gridRow: '1 / -1' }} />
        const n = termine.filter((t) => liegtAm(t, tag)).length
        return (
          <button
            key={tag}
            onClick={() => onTag(tag)}
            aria-label={`${new Date(tag + 'T12:00:00').toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })}, ${n === 1 ? '1 Termin' : `${n} Termine`}`}
            aria-current={tag === h ? 'date' : undefined}
            className={`tippbar z-10 flex flex-col items-center pt-1 `}
            style={{ height: ZEILE[stufe], gridColumn: i + 1, gridRow: 1 }}
          >
            <span data-zahl={tag} className="flex h-8 w-8 items-center justify-center rounded-full text-[17px]" style={{ background: tag === h ? ROT : undefined, color: tag === h ? '#fff' : i >= 5 ? 'var(--color-grau)' : undefined, fontWeight: tag === h ? 600 : 400 }}>
              {Number(tag.slice(8))}
            </span>
            {stufe === 'kompakt' && <Punkte kalender={[...new Set(termine.filter((t) => liegtAm(t, tag)).map((t) => kalenderName(t.kalender)))]} farbe={farbe} />}
          </button>
        )
      })}
      {stufe !== 'kompakt' && (
        <div className="pointer-events-none absolute inset-x-0 bottom-1 top-[38px] grid grid-cols-7 content-start gap-y-[2px]" aria-hidden>
          {teile.map(({ t, von, breite, spur, balken }) => (
            <span
              key={t.id}
              className={`${hoch} mx-px min-w-0 overflow-hidden whitespace-nowrap rounded-[4px] px-[3px] text-[10.5px] font-medium leading-[17px]`}
              style={{ gridColumn: `${von + 1} / span ${breite}`, gridRow: spur + 1, background: `color-mix(in srgb, ${farbe(t.kalender)} ${stufe === 'gestapelt' ? 85 : balken ? 42 : 20}%, transparent)`, color: balken ? 'var(--color-text)' : schriftAuf(farbe(t.kalender)) }}
            >
              {stufe === 'details' && t.titel}
            </span>
          ))}
          {mehr.map(
            (n, i) =>
              n > 0 && (
                <span key={`m${i}`} className="text-center text-[10px] font-semibold leading-[15px] text-grau" style={{ gridColumn: i + 1, gridRow: MAX[stufe] }}>
                  +{n}
                </span>
              ),
          )}
        </div>
      )}
    </div>
  )
}

/** Kleine runde Punkte unter einem Datum: einer pro Kalender, höchstens 3, bei mehr ein "+". */
export function Punkte({ kalender, farbe }: { kalender: string[]; farbe: (k: string) => string }) {
  const sortiert = [...kalender].sort((a, b) => a.localeCompare(b, 'de'))
  return (
    <span className="mt-0.5 flex h-[5px] items-center gap-[3px]">
      {sortiert.slice(0, 3).map((k) => (
        <span key={k} className="h-[5px] w-[5px] rounded-full" style={{ background: farbe(k) }} />
      ))}
      {sortiert.length > 3 && <span className="text-[9px] font-bold leading-none text-grau">+</span>}
    </span>
  )
}
