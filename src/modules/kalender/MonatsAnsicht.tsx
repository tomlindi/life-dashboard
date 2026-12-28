// Monatsansicht zum Durchscrollen, wie in Apple Kalender, mit drei Stufen: kompakt (ein Farbstreifen pro Tag),
// gestapelt (Balken), details (Titel und Uhrzeit). Mehrtägige Termine laufen als Balken durch die Woche,
// links an der Trennlinie steht die Kalenderwoche. Ein Tipp auf einen Tag öffnet die Tagesansicht.
import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { CalendarDays, Star } from 'lucide-react'
import type { Termin } from '../../core/db'
import { heute, tagVon, uhrzeit } from '../../core/datum'
import { ROT, balkenFarbe, schriftAuf } from './farben'
import { letzterTag, liegtAm } from './mehrtaegig'
import { DETAIL, amTag, detailWoche, kalenderWoche, monatPlus, monatVon, monatsId, spuren, wochenImMonat, type Monat } from './raster'

export type Stufe = 'kompakt' | 'gestapelt' | 'details'
const SPUREN = 3 // Balken in "gestapelt", bei mehr steht in der letzten Zeile "+4"
const VORHER = 12
const KOPF = 36 // px, Zeile mit dem Monatsnamen
const ANZAHL = 27
const OBEN = 56 // px, von der Trennlinie bis zum ersten Termin
/** Höhe einer Woche in px. In "details" wächst sie mit dem vollsten Tag. */
const hoeheVon = (stufe: Stufe, woche: (string | null)[], termine: Termin[]) => (stufe === 'kompakt' ? 69 : stufe === 'gestapelt' ? 89 : Math.max(118, OBEN + detailWoche(woche, termine).hoehe + 32))

export const WOCHENTAGE = ['M', 'D', 'M', 'D', 'F', 'S', 'S']
/** Zeile mit den Wochentagen, in Monat und Tag gleich, über die ganze Breite. */
export const Wochentage = () => (
  <div className="-mx-4 grid grid-cols-7 pb-1 text-center">
    {WOCHENTAGE.map((w, i) => (
      <span key={i} className={`text-[11px] font-bold ${i >= 5 ? 'text-grau' : ''}`}>
        {w}
      </span>
    ))}
  </div>
)

const kopfHoehe = () => document.querySelector<HTMLElement>('main [data-kopf]')?.offsetHeight ?? 140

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
    else {
      const block = box.current?.querySelector<HTMLElement>(`[data-monat="${id}"]`)
      const frei = (box.current?.closest('main')?.clientHeight ?? 0) - kopfHoehe() - 170 // sichtbar zwischen Kopf und Leiste
      const woche = id === zielMonat ? block?.querySelector(`[data-zahl="${ziel.tag}"]`)?.closest<HTMLElement>('[data-woche]') : null
      // Der große Name im Kopf ersetzt den kleinen: der liegt genau unter dem Kopf. Passt der Tag nicht mehr mit drauf, oben mit seiner Woche anfangen
      const unten = !!block && !!woche && woche.getBoundingClientRect().bottom - block.getBoundingClientRect().top - KOPF > frei
      const el = unten ? woche : block
      if (el) el.style.scrollMarginTop = `${kopfHoehe() - (unten ? 0 : KOPF) - 6}px`
      el?.scrollIntoView({ block: 'start', behavior: ziel.weich && ziel.nr !== zuletzt.current ? 'smooth' : 'instant' })
    }
    zuletzt.current = ziel.nr
  }, [ziel.nr, liste.ab, stufe]) // eslint-disable-line react-hooks/exhaustive-deps -- nur auf Befehl scrollen

  // In "details" hängt die Höhe der Wochen von den Terminen ab. Kommen beim Abgleich welche dazu, bleibt der sichtbare Monat trotzdem stehen
  const anker = useRef<{ id: string; oben: number } | null>(null)
  useLayoutEffect(() => {
    const main = box.current?.closest('main')
    const el = anker.current && box.current?.querySelector(`[data-monat="${anker.current.id}"]`)
    if (main && el) main.scrollTop += el.getBoundingClientRect().top - anker.current!.oben
  }, [termine])

  // Welcher Monat steht oben? Am Ende der Liste kommen weitere dazu.
  useEffect(() => {
    const main = box.current?.closest('main')
    if (!main) return
    let bild = 0
    const pruefe = () => {
      cancelAnimationFrame(bild)
      bild = requestAnimationFrame(() => {
        const oben = main.getBoundingClientRect().top + kopfHoehe() + 60
        const alle = [...(box.current?.querySelectorAll<HTMLElement>('[data-monat]') ?? [])]
        const el = alle.find((e) => e.getBoundingClientRect().bottom > oben)
        if (el) anker.current = { id: el.dataset.monat!, oben: el.getBoundingClientRect().top }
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
    <div ref={box} className="-mx-4" style={{ overflowAnchor: 'none' }}>
      <button
        onClick={() => {
          halten.current = monatsId(liste.ab)
          setListe({ ab: monatPlus(liste.ab, -VORHER), anzahl: liste.anzahl + VORHER })
        }}
        className="tippbar min-h-11 w-full text-[14px] font-semibold text-grau">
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
  const hoehen = wochen.map((w) => hoeheVon(stufe, w, imMonat))
  return (
    // content-visibility: Monate außerhalb des Bildschirms kosten fast nichts. Die Höhe muss genau stimmen, sonst verspringt das Scrollen
    <section data-monat={monatsId(m)} aria-label={`${new Date(m.jahr, m.monat, 1).toLocaleDateString('de-DE', { month: 'long', year: 'numeric' })}`} style={{ contentVisibility: 'auto', containIntrinsicSize: `auto ${KOPF + hoehen.reduce((a, b) => a + b, 0)}px` }}>
      {/* Der Name steht über dem Ersten. Reicht rechts der Platz nicht, rutscht er nach links */}
      <div className="flex items-end pb-[5px] pr-4" style={{ height: KOPF }}>
        <span style={{ flex: `0 1 calc(${(spalte / 7) * 100}% - ${spalte ? 4 : -16}px)` }} />
        <h2 className="shrink-0 text-[20px] font-bold leading-none">{new Date(m.jahr, m.monat, 1).toLocaleDateString('de-DE', { month: 'long' })}</h2>
      </div>
      {wochen.map((w, i) => (
        <Woche key={i} woche={w} hoehe={hoehen[i]} termine={imMonat} farbe={farbe} stufe={stufe} onTag={onTag} />
      ))}
    </section>
  )
})

/** Trennlinie über einer Woche, nur über Tagen dieses Monats. Davor steht die Kalenderwoche, die aktuelle in Rot. */
export function WochenLinie({ woche }: { woche: (string | null)[] }) {
  const von = woche.findIndex(Boolean)
  const bis = woche.findLastIndex(Boolean)
  const kw = kalenderWoche(woche[von]!)
  const jetzt = woche.includes(heute())
  return (
    <span className="pointer-events-none absolute inset-x-0 top-0" aria-hidden>
      <span className="absolute h-px bg-linie" style={{ left: von ? `${(von / 7) * 100}%` : 21, right: `${((6 - bis) / 7) * 100}%` }} />
      <span className="absolute -translate-x-full -translate-y-1/2 text-[11px] font-semibold leading-none" style={{ left: von ? `calc(${(von / 7) * 100}% - 4px)` : 17, color: jetzt ? ROT : 'var(--color-grau)' }}>
        {kw}
      </span>
    </span>
  )
}

function Woche({ woche, hoehe, termine, farbe, stufe, onTag }: { woche: (string | null)[]; hoehe: number } & Pick<Props, 'termine' | 'farbe' | 'stufe' | 'onTag'>) {
  const h = heute()
  return (
    <div data-woche className="relative grid grid-cols-7">
      <WochenLinie woche={woche} />
      {/* Knöpfe für die Tage liegen über allem, die Termine sind nur Anzeige */}
      {woche.map((tag, i) => {
        if (!tag) return <span key={i} style={{ gridColumn: i + 1, gridRow: 1 }} />
        const n = termine.filter((t) => liegtAm(t, tag)).length
        return (
          <button
            key={tag}
            onClick={() => onTag(tag)}
            aria-label={`${new Date(tag + 'T12:00:00').toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })}, ${n === 1 ? '1 Termin' : `${n} Termine`}`}
            aria-current={tag === h ? 'date' : undefined}
            className="tippbar z-10 flex flex-col items-center pt-[9px]"
            style={{ height: hoehe, gridColumn: i + 1, gridRow: 1 }}
          >
            <span data-zahl={tag} className="flex h-[38px] w-[38px] items-center justify-center rounded-full text-[18px] font-bold" style={{ background: tag === h ? ROT : undefined, color: tag === h ? '#fff' : i >= 5 ? 'var(--color-grau)' : undefined }}>
              {Number(tag.slice(8))}
            </span>
            {stufe === 'kompakt' && (
              <span className="mt-[8px]">
                <Streifen termine={amTag(tag, termine)} farbe={farbe} />
              </span>
            )}
          </button>
        )
      })}
      {stufe === 'gestapelt' && <Gestapelt woche={woche} termine={termine} farbe={farbe} />}
      {stufe === 'details' && <Details woche={woche} termine={termine} farbe={farbe} />}
    </div>
  )
}

/** Lage eines Balkens. Geht er über die Zeile hinaus, läuft er ohne Rundung bis an den Rand. */
const lage = ({ von, breite, davor, danach }: { von: number; breite: number; davor: boolean; danach: boolean }) => ({
  left: `calc(${(von / 7) * 100}% + ${davor ? 0 : 2}px)`,
  width: `calc(${(breite / 7) * 100}% - ${(davor ? 0 : 2) + (danach ? 0 : 2)}px)`,
  ...(davor && { borderTopLeftRadius: 0, borderBottomLeftRadius: 0 }),
  ...(danach && { borderTopRightRadius: 0, borderBottomRightRadius: 0 }),
})

function Gestapelt({ woche, termine, farbe }: { woche: (string | null)[] } & Pick<Props, 'termine' | 'farbe'>) {
  const { teile, mehr } = spuren(woche, termine, SPUREN)
  return (
    <div className="pointer-events-none absolute inset-x-0" style={{ top: OBEN - 1 }} aria-hidden>
      {teile.map((x) => (
        <span key={x.t.id} className="absolute h-[6px] rounded-full" style={{ top: x.spur * 9, background: balkenFarbe(farbe(x.t.kalender)), ...lage(x) }} />
      ))}
      {mehr.map(
        (n, i) =>
          n > 0 && (
            <span key={i} className="absolute text-center text-[10px] font-semibold leading-none text-grau" style={{ top: (SPUREN - 1) * 9 + 1, left: `${(i / 7) * 100}%`, width: `${100 / 7}%` }}>
              +{n}
            </span>
          ),
      )}
    </div>
  )
}

const AUSLAUF = 'linear-gradient(to right, #000 calc(100% - 12px), transparent)' // abgeschnittene Titel laufen weich aus

function Details({ woche, termine, farbe }: { woche: (string | null)[] } & Pick<Props, 'termine' | 'farbe'>) {
  const { balken, kaesten, rest } = detailWoche(woche, termine)
  const flaeche = (t: Termin) => ({ background: `color-mix(in srgb, ${farbe(t.kalender)} 24%, var(--color-grund))`, color: schriftAuf(farbe(t.kalender)) })
  return (
    <div className="pointer-events-none absolute inset-x-0" style={{ top: OBEN - 1 }} aria-hidden>
      {balken.map((x) => (
        <span
          key={x.t.id}
          className="absolute flex items-center gap-[3px] overflow-hidden px-[2px] text-[11px] font-bold"
          style={{ top: x.spur * (DETAIL.chip + DETAIL.luecke), height: DETAIL.chip, borderRadius: x.t.ganztaegig ? 9 : 4, ...flaeche(x.t), ...lage(x) }}
        >
          {x.t.ganztaegig && <GanztagsZeichen t={x.t} farbe={farbe} groesse={13} />}
          <span className="min-w-0 flex-1 overflow-hidden whitespace-nowrap leading-[17px]" style={{ maskImage: AUSLAUF, WebkitMaskImage: AUSLAUF }}>
            {x.t.titel}
          </span>
        </span>
      ))}
      {kaesten.map(({ t, spalte, oben }) => (
        <span
          key={t.id}
          className="absolute flex flex-col justify-between overflow-hidden rounded-[4px] px-[2px] py-[1px] text-[11px] leading-[13px]"
          style={{ top: oben, height: DETAIL.block, ...flaeche(t), ...lage({ von: spalte, breite: 1, davor: false, danach: false }) }}
        >
          <span lang="de" className="line-clamp-2 font-bold" style={{ hyphens: 'auto', WebkitHyphens: 'auto', overflowWrap: 'break-word' }}>
            {t.titel}
          </span>
          <span className="font-medium opacity-80">{uhrzeit(t.start)}</span>
        </span>
      ))}
      {rest.map(({ spalte, n, oben }) => (
        <span key={spalte} className="absolute text-center text-[10px] font-semibold leading-[14px] text-grau" style={{ top: oben, left: `${(spalte / 7) * 100}%`, width: `${100 / 7}%` }}>
          +{n}
        </span>
      ))}
    </div>
  )
}

/** Runder Punkt mit Symbol vor ganztägigen Terminen: Stern bei Feiertagen, sonst Kalenderblatt. */
export function GanztagsZeichen({ t, farbe, groesse }: { t: Termin; farbe: (k?: string) => string; groesse: number }) {
  const Icon = /feiertag/i.test(t.kalender ?? '') ? Star : CalendarDays
  return (
    <span className="flex shrink-0 items-center justify-center rounded-full" style={{ width: groesse, height: groesse, background: farbe(t.kalender) }}>
      <Icon size={groesse * 0.62} color="#fff" fill={Icon === Star ? '#fff' : 'none'} strokeWidth={2.6} />
    </span>
  )
}

/** Farbstreifen unter einem Datum: ein Stück pro Termin, zusammen eine kleine Pille. */
export function Streifen({ termine, farbe }: { termine: Termin[]; farbe: (k?: string) => string }) {
  return (
    <span className="flex h-[6px] justify-center overflow-hidden rounded-full" aria-hidden>
      {termine.map((t) => (
        <span key={t.id} className="h-full" style={{ width: Math.min(termine.length === 1 ? 12 : 6, 44 / termine.length), background: balkenFarbe(farbe(t.kalender)) }} />
      ))}
    </span>
  )
}
