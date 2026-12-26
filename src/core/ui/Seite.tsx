// Rahmen für jede Seite: große Überschrift (wie bei Apple) und Abstand.
// Die Safe Area (Notch oben) behandelt App.tsx, hier geht es nur um den Inhalt.
// Auf Seiten, die nicht im Dock stehen, gibt es oben links "‹ Zurück".
// Das ist wichtig: Als Homescreen-App hat das iPhone keine eigene Zurück-Wischgeste vom Rand.
// Deshalb baut die App sie selbst nach: vom linken Rand nach rechts wischen (siehe core/ui/Dock.tsx).
// Am PC ist der Inhalt höchstens 768 px breit (wie auf dem iPad), außer die Seite ist "breit" (Heute mit Raster).
import type { ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
import { ZurueckKnopf, useIstUebersicht } from './Dock'
import { lesbar, useAkzent } from '../darstellung'

interface Props {
  titel: string
  untertitel?: string
  farbe?: string // Akzentfarbe: Überschrift, Zurück-Knopf und der Schein hinter dem Inhalt
  rechts?: ReactNode // z. B. ein kleiner Knopf rechts neben der Überschrift
  aktionen?: ReactNode // Werkzeugleiste (Suche, Knöpfe): am PC rechts neben der Überschrift, am Handy darunter in voller Breite
  oben?: ReactNode // kleine Zeile über dem Untertitel, nur am Handy (z. B. das Logo auf Heute)
  breit?: boolean // volle Breite am PC (für ein Raster), sonst höchstens 768 px
  children: ReactNode
}

export default function Seite({ titel, untertitel, farbe, rechts, aktionen, oben, breit, children }: Props) {
  const uebersicht = useIstUebersicht(useLocation().pathname)
  useAkzent(farbe)
  return (
    <div className={`mx-auto w-full px-4 pb-8 pt-3 md:px-6 md:pt-5 ${breit ? 'max-w-[1600px]' : 'max-w-3xl'}`}>
      {!uebersicht && <ZurueckKnopf farbe={farbe} />}
      <header className="mb-4 flex flex-wrap items-end gap-x-4 gap-y-3 px-1">
        <div className="min-w-0 flex-1 basis-60">
          {oben && <div className="mb-3 md:hidden">{oben}</div>}
          {untertitel && <p className="text-[13px] font-semibold uppercase tracking-wide text-grau">{untertitel}</p>}
          <h1 className="text-[28px] font-bold leading-tight md:text-[34px]" style={{ color: lesbar(farbe) }}>
            {titel}
          </h1>
        </div>
        {rechts && <div className="mb-1 shrink-0">{rechts}</div>}
        {aktionen && <div className="flex w-full items-center gap-2.5 md:ml-auto md:w-auto">{aktionen}</div>}
      </header>
      <div className={breit ? '' : 'auftritt flex flex-col gap-3'}>{children}</div>
    </div>
  )
}
