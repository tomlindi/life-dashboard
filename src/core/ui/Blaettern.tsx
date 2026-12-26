// Seiten, die beim Wischen am Finger kleben (Tage, Wochen, Monate im Kalender). Loslassen rastet mit einer Feder ein.
// Die Nachbarseiten werden erst gezeichnet, wenn man anfängt zu wischen.
import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { bewege, feder, ruhig } from './bewegung'

interface Props {
  schluessel: (versatz: -1 | 0 | 1) => string // eindeutig und sortierbar, z. B. das Datum
  seite: (versatz: -1 | 0 | 1) => ReactNode
  onWechsel: (richtung: 1 | -1) => void
  className?: string
  links?: number // px, Abstand links
}

export default function Blaettern({ schluessel, seite, onWechsel, className = '', links }: Props) {
  const band = useRef<HTMLDivElement>(null)
  const [nachbarn, setNachbarn] = useState(false)
  const start = useRef<{ x: number; y: number; id: number } | null>(null)
  const zug = useRef<{ dx: number; letzteX: number; letzteZeit: number; tempo: number } | null>(null)
  const einrasten = useRef<(() => void) | null>(null) // laufendes Einrasten sofort beenden
  const gezogen = useRef(false)

  // Wechsel von außen (Tag angetippt, "Heute"): kurz aus der richtigen Richtung hereingleiten
  const jetzt = schluessel(0)
  const vorher = useRef(jetzt)
  useLayoutEffect(() => {
    if (vorher.current !== jetzt && !gezogen.current) {
      const r = jetzt > vorher.current ? 1 : -1
      bewege(
        band.current,
        [
          { transform: `translateX(${r * 28}%)`, opacity: 0 },
          { opacity: 1, offset: 0.55 },
          { transform: 'none', opacity: 1 },
        ],
        feder(0.36),
      )
    }
    vorher.current = jetzt
  }, [jetzt])
  useEffect(() => () => void (einrasten.current = null), [])

  const beginn = (e: PointerEvent) => {
    einrasten.current?.()
    gezogen.current = false
    // Ganz am linken Rand nicht, das ist die Zurück-Geste der App
    start.current = e.pointerType !== 'mouse' && e.isPrimary && e.clientX > 28 ? { x: e.clientX, y: e.clientY, id: e.pointerId } : null
  }
  const bewegung = (e: PointerEvent) => {
    const s = start.current
    if (!s || e.pointerId !== s.id) return
    if (!zug.current) {
      const [dx, dy] = [e.clientX - s.x, e.clientY - s.y]
      if (Math.hypot(dx, dy) < 9) return
      if (Math.abs(dx) < Math.abs(dy) * 1.2) return void (start.current = null)
      band.current!.setPointerCapture(e.pointerId)
      gezogen.current = true
      s.x = e.clientX
      zug.current = { dx: 0, letzteX: e.clientX, letzteZeit: e.timeStamp, tempo: 0 }
      setNachbarn(true)
      return
    }
    const z = zug.current
    const dt = e.timeStamp - z.letzteZeit
    if (dt > 0) z.tempo = z.tempo * 0.6 + ((e.clientX - z.letzteX) / dt) * 0.4
    z.letzteX = e.clientX
    z.letzteZeit = e.timeStamp
    z.dx = e.clientX - s.x
    band.current!.style.transform = `translateX(${z.dx}px)`
  }
  const ende = (e: PointerEvent) => {
    const z = zug.current
    start.current = null
    zug.current = null
    const el = band.current
    if (!z || !el) return
    const breite = el.offsetWidth
    const tempo = e.timeStamp - z.letzteZeit > 80 ? 0 : z.tempo // vor dem Loslassen angehalten?
    const weit = Math.abs(z.dx) > breite * 0.4 || (Math.abs(tempo) > 0.3 && Math.sign(tempo) === Math.sign(z.dx))
    const r = e.type === 'pointercancel' || !weit ? 0 : z.dx < 0 ? 1 : -1
    const fertig = () => {
      if (!einrasten.current) return
      einrasten.current = null
      flushSync(() => {
        if (r) onWechsel(r)
        setNachbarn(false)
      })
      a?.cancel()
      el.style.transform = ''
      setTimeout(() => (gezogen.current = false), 50) // erst nach dem Klick, der auf das Loslassen folgt
    }
    einrasten.current = fertig
    const a = ruhig() ? null : el.animate([{ transform: `translateX(${z.dx}px)` }, { transform: `translateX(${-r * breite}px)` }], { ...feder(0.34), fill: 'forwards' })
    if (a) a.onfinish = fertig
    else fertig()
  }

  return (
    <div style={{ overflowX: 'clip', left: links }} className={className}>
      <div
        ref={band}
        className="relative h-full"
        style={{ touchAction: 'pan-y' }}
        onPointerDown={beginn}
        onPointerMove={bewegung}
        onPointerUp={ende}
        onPointerCancel={ende}
        onClickCapture={(e) => {
          if (!gezogen.current) return
          e.stopPropagation()
          e.preventDefault()
        }}
      >
        {([-1, 0, 1] as const).map(
          (v) =>
            (v === 0 || nachbarn) && (
              // Schlüssel = Inhalt: Nach dem Einrasten bleibt die Nachbarseite einfach stehen
              <div
                key={schluessel(v)}
                aria-hidden={v !== 0 || undefined}
                className={v === 0 ? 'h-full' : 'absolute inset-x-0 top-0 h-full'}
                style={{ transform: v ? `translateX(${v * 100}%)` : undefined }}
              >
                {seite(v)}
              </div>
            ),
        )}
      </div>
    </div>
  )
}
