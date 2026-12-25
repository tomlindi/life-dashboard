// Eine abgerundete Glaskarte. Der Grundbaustein des ganzen Designs.
// Kante und Schatten kommen automatisch von der Regel ".bg-karte.rounded-3xl" in index.css.
import type { ReactNode } from 'react'
import { lesbar } from '../darstellung'

interface Props {
  titel?: string
  akzent?: string // Farbe der Überschrift
  rechts?: ReactNode // z. B. ein kleiner Link oben rechts
  children: ReactNode
  className?: string // z. B. die Breite im Raster von "Heute" (SPANNE in modules/heute/karten.ts)
}

export default function Karte({ titel, akzent, rechts, children, className = '' }: Props) {
  return (
    <section className={`rounded-3xl bg-karte p-4 md:p-5 ${className}`}>
      {(titel || rechts) && (
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="min-w-0 truncate text-[15px] font-semibold" style={{ color: lesbar(akzent) ?? 'var(--color-text)' }}>
            {titel}
          </h2>
          {rechts}
        </div>
      )}
      {children}
    </section>
  )
}
