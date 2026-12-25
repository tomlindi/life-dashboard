// Ein Eingabe-Fenster aus dichtem Glas, das von unten hochfährt (wie bei Apple). Am PC steht es als Fenster in der Mitte.
import type { ReactNode } from 'react'
import { X } from 'lucide-react'

interface Props {
  titel: string
  offen: boolean
  onZu: () => void
  children: ReactNode
}

/** Aussehen des Glases für Sheet und Suche: dichter als Karten und weichgezeichnet, weil Inhalt dahinter liegt. */
export const SHEET_GLAS = {
  background: 'var(--color-sheet)',
  border: '1px solid var(--glas-rand)',
  boxShadow: 'var(--schatten-sheet)',
  backdropFilter: 'blur(32px) saturate(180%)',
  WebkitBackdropFilter: 'blur(32px) saturate(180%)', // Safari
} as const

export default function Sheet({ titel, offen, onZu, children }: Props) {
  if (!offen) return null
  return (
    // Der dunkle Schleier: Antippen schließt das Fenster
    <div data-fenster className="fixed inset-0 z-50 flex items-end bg-black/60 md:items-center md:justify-center md:p-6" onClick={onZu}>
      <div
        // stopPropagation: Tippen im Fenster selbst soll es nicht schließen
        onClick={(e) => e.stopPropagation()}
        className="max-h-[90%] w-full overflow-y-auto rounded-t-3xl p-5 md:max-h-[85vh] md:max-w-lg md:rounded-3xl"
        style={{ ...SHEET_GLAS, paddingBottom: 'calc(env(safe-area-inset-bottom) + 20px)' }}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-[20px] font-bold">{titel}</h2>
          <button onClick={onZu} className="tippbar flex h-10 w-10 items-center justify-center rounded-full bg-karte2" aria-label="Schließen">
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}
