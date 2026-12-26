// Kleine Bausteine, die mehrere Fitness-Seiten benutzen.
import { Gleiter } from '../../core/ui/Zeitraum'
import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { Minus, Plus } from 'lucide-react'
import { lesbar } from '../../core/darstellung'

export const FARBE = '#ff375f'
export const GUT = '#30d158'
export const MITTEL = '#ff9f0a'
export const AUSDAUER = '#0a84ff'

interface WahlProps<T extends string> {
  optionen: readonly (readonly [T, string])[]
  wert: T
  onWahl: (w: T) => void
  label: string
}

/** Reiter oben auf der Seite: einzelne Knöpfe, der gewählte in Akzentfarbe (wie die Halbjahre in Schule). */
export function Reiter<T extends string>({ optionen, wert, onWahl, label }: WahlProps<T>) {
  return (
    <div role="group" aria-label={label} className="flex gap-2">
      {optionen.map(([id, text]) => (
        <button
          key={id}
          onClick={() => onWahl(id)}
          aria-pressed={wert === id}
          className="tippbar farbwechsel min-h-11 min-w-0 flex-auto rounded-2xl px-1 text-[14px] font-semibold"
          style={{ background: wert === id ? FARBE : 'var(--color-karte)', color: wert === id ? '#000' : 'var(--color-text)' }}
        >
          {text}
        </button>
      ))}
    </div>
  )
}

/** Umschalter innerhalb einer Karte, z. B. Gym | Ausdauer (sieht aus wie 1M | 3M | 6M in core/ui/Zeitraum.tsx). */
export function Segment<T extends string>({ optionen, wert, onWahl, label }: WahlProps<T>) {
  return (
    <div role="group" aria-label={label} className="relative mb-3 flex gap-1 rounded-xl bg-karte2 p-1">
      <Gleiter anzahl={optionen.length} stelle={optionen.findIndex(([id]) => id === wert)} />
      {optionen.map(([id, text]) => (
        <button
          key={id}
          onClick={() => onWahl(id)}
          aria-pressed={wert === id}
          className="tippbar relative min-h-9 min-w-0 flex-1 rounded-lg text-[13px] font-semibold"
        >
          {text}
        </button>
      ))}
    </div>
  )
}

/** Der eine große Knopf einer Seite (wie "Schlaf eintragen"). */
export const HAUPTKNOPF = 'tippbar flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl text-[17px] font-semibold text-black disabled:opacity-30'
/** Kleiner Knopf in einer Zeile: Akzentfarbe auf zartem Grund. */
export const ZEILENKNOPF = { klasse: 'tippbar min-h-10 shrink-0 rounded-full px-4 text-[14px] font-semibold disabled:opacity-30', stil: { background: `color-mix(in srgb, ${FARBE} 22%, transparent)`, color: lesbar(FARBE) } }
/** Feste Kopfleiste während eines Trainings: gleiches Glas wie die Leiste unten. */
export const KOPFLEISTE = { background: 'var(--leiste)', border: '1px solid var(--leiste-rand)', boxShadow: 'var(--schatten-glas)' }

/** − Wert + */
export function PlusMinus({ label, text, onMinus, onPlus, minusAus, plusAus }: { label: string; text: string; onMinus: () => void; onPlus: () => void; minusAus?: boolean; plusAus?: boolean }) {
  const knopf = 'tippbar flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-karte2 disabled:opacity-30'
  return (
    <div className="flex items-center justify-between gap-3 py-1">
      <span className="text-[15px]">{label}</span>
      <div className="flex items-center gap-1">
        <button className={knopf} onClick={onMinus} disabled={minusAus} aria-label={`${label} weniger`}>
          <Minus size={18} />
        </button>
        <span className="min-w-16 text-center text-[15px] font-semibold tabular-nums">{text}</span>
        <button className={knopf} onClick={onPlus} disabled={plusAus} aria-label={`${label} mehr`}>
          <Plus size={18} />
        </button>
      </div>
    </div>
  )
}

/** Zahlen nebeneinander, z. B. Dauer | Sätze | Volumen. */
export function Kennzahlen({ werte }: { werte: { wert: string; label: string; zusatz?: string }[] }) {
  return (
    <div className="grid grid-flow-col auto-cols-fr gap-2 text-center">
      {werte.map((w) => (
        <div key={w.label} className="min-w-0">
          <p className="truncate text-[21px] font-bold tabular-nums">{w.wert}</p>
          <p className="text-[12px] text-grau">{w.label}</p>
          {w.zusatz && <p className="text-[12px] tabular-nums text-grau">{w.zusatz}</p>}
        </div>
      ))}
    </div>
  )
}

/** Aktuelle Zeit, die sich regelmäßig aktualisiert (für Uhren und Timer). */
export function useJetzt(alleMs = 250) {
  const [jetzt, setJetzt] = useState(Date.now())
  useEffect(() => {
    const t = setInterval(() => setJetzt(Date.now()), alleMs)
    return () => clearInterval(t)
  }, [alleMs])
  return jetzt
}

const RECHTS = 72
const LOESCHEN = 84

/** Zeile mit Wischgesten: nach rechts = Aktion, nach links = Löschen-Knopf erscheint. */
export function WischZeile({ children, rechtsText, onRechts, onLoeschen }: { children: ReactNode; rechtsText: string; onRechts: () => void; onLoeschen: () => void }) {
  const [versatz, setVersatz] = useState(0)
  const [offen, setOffen] = useState(false)
  const start = useRef<{ x: number; y: number; basis: number; aktiv: boolean | null } | null>(null)
  const gewischt = useRef(false) // nach dem Wischen kommt noch ein Klick, den schlucken wir
  // Beginnt die Geste auf einem Eingabefeld, würde der Browser Text markieren. Deshalb erst beim Loslassen fokussieren.
  const feld = useRef<HTMLInputElement | null>(null)

  function runter(e: PointerEvent) {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    gewischt.current = false
    feld.current = null
    if (e.target instanceof HTMLInputElement && document.activeElement !== e.target) {
      e.preventDefault()
      feld.current = e.target
    }
    start.current = { x: e.clientX, y: e.clientY, basis: offen ? -LOESCHEN : 0, aktiv: null }
  }
  function bewegt(e: PointerEvent) {
    const s = start.current
    if (!s) return
    const dx = e.clientX - s.x
    const dy = e.clientY - s.y
    if (s.aktiv === null) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return
      s.aktiv = Math.abs(dx) > Math.abs(dy) // senkrecht bleibt Scrollen
      if (s.aktiv) e.currentTarget.setPointerCapture(e.pointerId)
    }
    if (s.aktiv) setVersatz(Math.max(-LOESCHEN * 1.3, Math.min(RECHTS * 1.3, s.basis + dx)))
  }
  function hoch(abgebrochen: boolean) {
    const s = start.current
    const ziel = feld.current
    start.current = null
    feld.current = null
    if (!s?.aktiv) {
      if (ziel && !offen && !abgebrochen) ziel.focus()
      return
    }
    gewischt.current = true
    if (!abgebrochen && versatz >= RECHTS) onRechts()
    setOffen(!abgebrochen && versatz <= -LOESCHEN / 2)
    setVersatz(0)
  }

  const x = start.current?.aktiv ? versatz : offen ? -LOESCHEN : 0
  return (
    <div className="relative overflow-hidden rounded-xl">
      {x > 0 && (
        <span className="absolute inset-y-0 left-0 flex items-center text-[13px] font-semibold text-[#ff453a]" style={{ opacity: Math.min(1, x / RECHTS) }}>
          {rechtsText}
        </span>
      )}
      {x < 0 && (
        <button
          onClick={() => {
            setOffen(false)
            onLoeschen()
          }}
          className="absolute inset-y-1 right-0 rounded-xl bg-[#ff453a] text-[13px] font-semibold text-black"
          style={{ width: LOESCHEN - 8 }}
        >
          Löschen
        </button>
      )}
      <div
        style={{ transform: x ? `translateX(${x}px)` : undefined, transition: start.current?.aktiv ? 'none' : 'transform 150ms', touchAction: 'pan-y' }}
        onPointerDown={runter}
        onPointerMove={bewegt}
        onPointerUp={() => hoch(false)}
        onPointerCancel={() => hoch(true)}
        onClickCapture={(e) => {
          if (!gewischt.current && !offen) return
          if (!gewischt.current) setOffen(false) // Tippen auf eine offene Zeile schließt sie
          gewischt.current = false
          e.stopPropagation()
          e.preventDefault()
        }}
      >
        {children}
      </div>
    </div>
  )
}
