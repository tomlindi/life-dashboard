// Tagesansicht mit Stundenraster: ein Tag oder mehrere nebeneinander, oben ganztägige Termine und fällige Erinnerungen.
// Wischen blättert, langes Drücken (am PC Doppelklick) auf eine freie Stelle legt dort einen Termin an.
import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Circle, Clock, MapPin } from 'lucide-react'
import { schalteErinnerung } from '../../core/apple'
import Blaettern from '../../core/ui/Blaettern'
import { heute, kurzerWochentag, tagPlus, uhrzeit } from '../../core/datum'
import { db, type Termin } from '../../core/db'
import { ROT, schriftAuf } from './farben'
import { ganztaegigAm, liegtAm, tagNummer, zeitAm } from './mehrtaegig'
import { bloecke } from './raster'

const STUNDE = 56 // px
const RAND = 44 // px, Platz für die Uhrzeiten
const zwei = (n: number) => String(n).padStart(2, '0')

interface Props {
  tage: string[]
  schritt: number // so viele Tage weiter blättert ein Wisch
  neu?: { tag: string; minute: number } | null // hier wird gerade ein Termin angelegt
  termine: Termin[]
  farbe: (k?: string) => string
  onTermin: (t: Termin) => void
  onNeu: (tag: string, minute: number) => void
  onBlaettern: (richtung: 1 | -1) => void
}

export default function TagesAnsicht({ tage, schritt, neu, termine, farbe, onTermin, onNeu, onBlaettern }: Props) {
  const h = heute()
  const raster = useRef<HTMLDivElement>(null)
  const [jetzt, setJetzt] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setJetzt(new Date()), 30_000)
    return () => clearInterval(t)
  }, [])
  const minute = jetzt.getHours() * 60 + jetzt.getMinutes()
  // Termine, die erst jetzt dazukommen, ploppen auf
  const bekannt = useRef<Set<string> | null>(null)
  const frisch = useRef(new Set<string>())
  if (bekannt.current) for (const t of termine) if (!bekannt.current.has(t.id)) frisch.current.add(t.id)
  if (termine.length) bekannt.current = new Set(termine.map((t) => t.id))

  // Beim Öffnen zur jetzigen Zeit bzw. zum ersten Termin, danach beim Blättern an der Stelle bleiben
  const geladen = useRef(false)
  useLayoutEffect(() => {
    const main = raster.current?.closest('main')
    if (!main || geladen.current) return
    const erster = Math.min(...tage.flatMap((t) => bloecke(t, termine).map((b) => b.von)), 8 * 60)
    const ziel = tage.includes(h) ? Math.max(0, minute - 90) : Math.max(0, erster - 30)
    main.scrollTop = (ziel / 60) * STUNDE
    geladen.current = termine.length > 0
  })

  // ---------- Langes Drücken ----------
  const druck = useRef<{ x: number; y: number; timer: number } | null>(null)
  const loslassen = () => {
    if (druck.current) clearTimeout(druck.current.timer)
    druck.current = null
  }
  /** Stelle im Raster -> Minuten, auf halbe Stunden gerundet */
  const minuteBei = (el: Element, y: number) => Math.min(23 * 60, Math.max(0, Math.floor((((y - el.getBoundingClientRect().top) / STUNDE) * 60) / 30) * 30))
  const druecken = (tag: string) => (e: PointerEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget || e.pointerType === 'mouse') return
    const m = minuteBei(e.currentTarget, e.clientY)
    loslassen()
    druck.current = {
      x: e.clientX,
      y: e.clientY,
      timer: window.setTimeout(() => {
        druck.current = null
        onNeu(tag, m)
      }, 480),
    }
  }
  const bewegt = (e: PointerEvent) => {
    const d = druck.current
    if (d && Math.hypot(e.clientX - d.x, e.clientY - d.y) > 8) loslassen()
  }
  useEffect(() => loslassen, [])

  const spalten = (liste: string[]) => (
    <div className="relative flex h-full">
      {liste
        .map((tag) => ({ tag, bloecke: bloecke(tag, termine) }))
        .map((d) => (
          <div
            key={d.tag}
            data-tag={d.tag}
            className={`relative min-w-0 flex-1 ${liste.length > 1 ? 'border-l border-linie' : ''}`}
            style={{ WebkitTouchCallout: 'none' }}
            onPointerDown={druecken(d.tag)}
            onPointerMove={bewegt}
            onPointerUp={loslassen}
            onPointerCancel={loslassen}
            onDoubleClick={(e) => e.target === e.currentTarget && onNeu(d.tag, minuteBei(e.currentTarget, e.clientY))}
          >
            {neu?.tag === d.tag && (
              <span
                className="auftauchen pointer-events-none absolute inset-x-[2px] z-10 rounded-lg px-2.5 py-0.5 text-[14px] font-semibold text-white"
                style={{ top: (neu.minute / 60) * STUNDE + 1, height: STUNDE - 2, background: ROT, boxShadow: '0 6px 20px rgb(0 0 0 / 0.25)' }}
              >
                Neuer Termin
              </span>
            )}
            {d.bloecke.map(({ t, von, bis, spalte, spalten }) => {
              const hoehe = ((bis - von) / 60) * STUNDE
              const f = farbe(t.kalender)
              const zeit = zeitAm(t, d.tag)
              return (
                <button
                  key={t.id}
                  onClick={() => onTermin(t)}
                  className={`tippbar absolute flex flex-col items-start overflow-hidden rounded-lg py-0.5 pl-2.5 pr-1 text-left leading-tight ${frisch.current.has(t.id) ? 'auftauchen' : ''}`}
                  style={{
                    top: (von / 60) * STUNDE + 1,
                    height: hoehe - 2,
                    left: `calc(${(spalte / spalten) * 100}% + 1px)`,
                    width: `calc(${100 / spalten}% - 3px)`,
                    background: `linear-gradient(color-mix(in srgb, ${f} 28%, transparent) 0 0), var(--color-grund)`,
                    boxShadow: `inset 3px 0 0 ${f}`,
                    opacity: (t.ende ?? t.start) < jetzt.toISOString() ? 0.7 : 1,
                  }}
                >
                  <span className={`flex w-full items-center gap-1 font-semibold ${liste.length > 1 ? 'text-[11px]' : 'text-[14px]'}`} style={{ color: schriftAuf(f) }}>
                    <span className={liste.length > 1 && hoehe > 30 ? 'line-clamp-2 min-w-0 break-words' : 'truncate'}>{t.titel}</span>
                    {t.sync && <Clock size={11} className="shrink-0 text-[#ffd60a]" />}
                  </span>
                  {hoehe > 38 && liste.length < 3 && (
                    <span className="w-full truncate text-[12px] text-grau">
                      {zeit.von}
                      {zeit.bis && liste.length === 1 && ` – ${zeit.bis}`}
                    </span>
                  )}
                  {hoehe > 54 && t.ort && liste.length === 1 && (
                    <span className="flex w-full items-center gap-1 text-[12px] text-grau">
                      <MapPin size={11} className="shrink-0" /> <span className="truncate">{t.ort}</span>
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        ))}
      {/* Rote Linie für jetzt */}
      {liste.includes(h) && (
        <div className="pointer-events-none absolute inset-x-0 z-10 h-px" style={{ top: (minute / 60) * STUNDE, background: ROT }}>
          <span className="absolute -top-[3px] h-[7px] w-[7px] rounded-full" style={{ background: ROT, left: `${(liste.indexOf(h) / liste.length) * 100}%` }} />
        </div>
      )}
    </div>
  )

  return (
    <div className="einblenden">
      <div ref={raster} className="relative mt-2" style={{ height: 24 * STUNDE }}>
        {/* Stundenlinien. Die Zahl neben der jetzigen Uhrzeit entfällt, sonst überlappen sie */}
        {Array.from({ length: 25 }, (_, s) => (
          <div key={s} className="pointer-events-none absolute inset-x-0 flex items-center" style={{ top: s * STUNDE - 7, height: 14 }}>
            <span
              className="shrink-0 pr-2 text-right text-[11px] tabular-nums text-grau"
              style={{ width: RAND, visibility: tage.includes(h) && Math.abs(minute - s * 60) < 16 ? 'hidden' : undefined }}
            >
              {zwei(s % 24)}:00
            </span>
            <span className="h-px flex-1 bg-linie" />
          </div>
        ))}

        <Blaettern
          className="absolute inset-y-0 right-0"
          links={RAND}
          schluessel={(v) => tagPlus(tage[0], v * schritt)}
          onWechsel={onBlaettern}
          seite={(v) => spalten(tage.map((t) => tagPlus(t, v * schritt)))}
        />
        {tage.includes(h) && (
          <span
            className="pointer-events-none absolute z-10 rounded-full px-1 text-center text-[11px] font-bold tabular-nums leading-[18px] text-white"
            style={{ top: (minute / 60) * STUNDE - 9, width: RAND - 5, background: ROT }}
          >
            {uhrzeit(jetzt.toISOString())}
          </span>
        )}
      </div>
    </div>
  )
}

/** Ganztägige Termine und fällige Erinnerungen, steht fest im Kopf über dem Stundenraster. */
export function Ganztags({ tage, termine, farbe, onTermin }: Pick<Props, 'tage' | 'termine' | 'farbe' | 'onTermin'>) {
  const aufgaben = useLiveQuery(() => db.aufgaben.filter((a) => !a.erledigt && !!a.faellig && tage.includes(a.faellig)).toArray(), [tage.join()]) ?? []
  const jeTag = tage.map((tag) => ({ tag, ganztags: termine.filter((t) => liegtAm(t, tag) && ganztaegigAm(t, tag)), aufgaben: aufgaben.filter((a) => a.faellig === tag) }))
  if (!jeTag.some((d) => d.ganztags.length + d.aufgaben.length > 0)) return null
  return (
    <div key={tage[0]} className="einblenden flex max-h-[132px] overflow-y-auto border-t border-linie py-1.5">
      <span className="shrink-0 pr-2 pt-1 text-right text-[11px] leading-tight text-grau" style={{ width: RAND }}>
        ganz-
        <br />
        tägig
      </span>
      {jeTag.map((d) => (
        <div key={d.tag} className="min-w-0 flex-1 space-y-1 px-0.5">
          {d.ganztags.map((t) => (
            <button
              key={t.id}
              onClick={() => onTermin(t)}
              className="tippbar flex min-h-7 w-full items-center gap-1.5 rounded-lg px-2 text-left text-[13px] font-semibold"
              style={{ background: `color-mix(in srgb, ${farbe(t.kalender)} 32%, transparent)` }}
            >
              <span className="min-w-0 flex-1 truncate">{t.titel}</span>
              {tage.length === 1 && tagNummer(t, d.tag) && <span className="shrink-0 text-[11px] font-normal text-grau">{tagNummer(t, d.tag)}</span>}
            </button>
          ))}
          {d.aufgaben.map((a) => (
            <button
              key={a.id}
              onClick={() => void schalteErinnerung(a)}
              aria-label={`${a.titel} erledigen`}
              className="tippbar flex min-h-7 w-full items-center gap-1.5 rounded-lg bg-karte2 px-2 text-left text-[13px]"
            >
              <Circle size={13} className="shrink-0 text-grau" />
              <span className="min-w-0 truncate">{a.titel}</span>
            </button>
          ))}
        </div>
      ))}
    </div>
  )
}

/** Überschriften der Spalten, wenn mehrere Tage nebeneinander stehen. */
export function Spaltenkopf({ tage, onTag }: { tage: string[]; onTag: (tag: string) => void }) {
  return (
    <div className="flex pt-1" style={{ paddingLeft: RAND }}>
      {tage.map((t) => (
        <button key={t} onClick={() => onTag(t)} className="tippbar flex min-w-0 flex-1 items-center justify-center gap-1.5 py-1 text-[13px]" style={{ color: t === heute() ? ROT : undefined }}>
          <span className={t === heute() ? 'font-semibold' : 'text-grau'}>{kurzerWochentag(t)}</span>
          <span data-zahl={t} className="text-[17px] font-semibold">
            {Number(t.slice(8))}
          </span>
        </button>
      ))}
    </div>
  )
}
