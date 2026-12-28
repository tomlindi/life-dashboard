// Blatt "Ansicht": wie Monat und Tag aussehen. Der Knopf im Kopf zeigt immer das Zeichen der gewählten Ansicht.
import type { ReactNode } from 'react'
import { Check } from 'lucide-react'
import Sheet from '../../core/ui/Sheet'
import { ROT } from './farben'

export type MonatsWahl = 'kompakt' | 'gestapelt' | 'details' | 'liste'
export type TagesWahl = 'tag' | 'mehrere' | 'liste'

const z = (inhalt: ReactNode) => (
  <svg width="26" height="26" viewBox="0 0 26 26" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" aria-hidden>
    {inhalt}
  </svg>
)
const punkte = (y: number) => (
  <>
    <path d={`M4 ${y}h.01`} strokeWidth="2.8" />
    <path d={`M8.5 ${y}H22`} />
  </>
)
/** Zeichen der Ansichten, wie in Apple Kalender */
export const ZEICHEN: Record<MonatsWahl | 'tag' | 'mehrere', ReactNode> = {
  kompakt: z(<><rect x="1.5" y="8.5" width="23" height="9" rx="4.5" /><path d="M8.2 9v8M13 9v8M17.8 9v8" strokeLinecap="butt" /></>),
  gestapelt: z(<><rect x="2" y="3" width="22" height="7.6" rx="3.8" /><rect x="2" y="15.4" width="22" height="7.6" rx="3.8" /></>),
  details: z(<><rect x="2" y="2.5" width="22" height="8.6" rx="2" /><rect x="2" y="14.9" width="22" height="8.6" rx="2" /><path d="M6.5 6.8h13M6.5 19.2h6" strokeWidth="2" /></>),
  liste: z(<><rect x="3" y="3" width="20" height="9" rx="2" />{punkte(17)}{punkte(22)}</>),
  tag: z(<rect x="4" y="3" width="18" height="20" rx="3" />),
  mehrere: z(<><rect x="2" y="4" width="9.5" height="18" rx="2.2" /><rect x="14.5" y="4" width="9.5" height="18" rx="2.2" /></>),
}
const MONAT: [MonatsWahl, string][] = [
  ['kompakt', 'Kompakt'],
  ['gestapelt', 'Gestapelt'],
  ['details', 'Details'],
  ['liste', 'Liste'],
]
const TAG: [TagesWahl, string][] = [
  ['tag', 'Einzelner Tag'],
  ['mehrere', 'Mehrere Tage'],
  ['liste', 'Liste'],
]

interface Props {
  offen: boolean
  onZu: () => void
  ebene: 'monat' | 'tag'
  monat: MonatsWahl
  tag: TagesWahl
  onMonat: (w: MonatsWahl) => void
  onTag: (w: TagesWahl) => void
}

export default function AnsichtWahl({ offen, onZu, ebene, monat, tag, onMonat, onTag }: Props) {
  const zeilen = ebene === 'monat' ? MONAT.map(([id, name]) => ({ id, name, an: id === monat, los: () => onMonat(id) })) : TAG.map(([id, name]) => ({ id, name, an: id === tag, los: () => onTag(id) }))
  return (
    <Sheet titel={ebene === 'monat' ? 'Monatsansicht' : 'Tagesansicht'} offen={offen} onZu={onZu}>
      <div className="overflow-hidden rounded-2xl bg-karte2 px-4">
        {zeilen.map(({ id, name, an, los }, i) => (
          <button
            key={id}
            aria-pressed={an}
            onClick={() => {
              los()
              onZu()
            }}
            className={`tippbar flex min-h-12 w-full items-center gap-3 text-left text-[16px] ${i > 0 ? 'border-t border-linie' : ''}`}
          >
            {ZEICHEN[id]}
            <span className="flex-1">{name}</span>
            {an && <Check size={20} color={ROT} strokeWidth={2.5} />}
          </button>
        ))}
      </div>
    </Sheet>
  )
}
