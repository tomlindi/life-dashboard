// Blatt "Ansicht": wie Monat und Tag aussehen, dazu der Weg zu "Kalender ein- und ausblenden".
import { Check, ChevronRight, Columns2, Grid3x3, LayoutList, List, Rows3, Square, type LucideIcon } from 'lucide-react'
import Sheet from '../../core/ui/Sheet'
import { ROT } from './farben'

export type MonatsWahl = 'kompakt' | 'gestapelt' | 'details' | 'liste'
export type TagesWahl = 'tag' | 'mehrere' | 'liste'

const MONAT: [MonatsWahl, string, LucideIcon][] = [
  ['kompakt', 'Kompakt', Grid3x3],
  ['gestapelt', 'Gestapelt', Rows3],
  ['details', 'Details', LayoutList],
  ['liste', 'Liste', List],
]
const TAG: [TagesWahl, string, LucideIcon][] = [
  ['tag', 'Einzelner Tag', Square],
  ['mehrere', 'Mehrere Tage', Columns2],
  ['liste', 'Liste', List],
]

interface Props {
  offen: boolean
  onZu: () => void
  ebene: 'monat' | 'tag'
  monat: MonatsWahl
  tag: TagesWahl
  onMonat: (w: MonatsWahl) => void
  onTag: (w: TagesWahl) => void
  ausgeblendet: number
  onKalender: () => void
}

export default function AnsichtWahl({ offen, onZu, ebene, monat, tag, onMonat, onTag, ausgeblendet, onKalender }: Props) {
  const zeilen = ebene === 'monat' ? MONAT.map(([id, name, Icon]) => ({ id, name, Icon, an: id === monat, los: () => onMonat(id) })) : TAG.map(([id, name, Icon]) => ({ id, name, Icon, an: id === tag, los: () => onTag(id) }))
  return (
    <Sheet titel={ebene === 'monat' ? 'Monatsansicht' : 'Tagesansicht'} offen={offen} onZu={onZu}>
      <div className="mb-4 overflow-hidden rounded-2xl bg-karte2 px-4">
        {zeilen.map(({ id, name, Icon, an, los }, i) => (
          <button
            key={id}
            aria-pressed={an}
            onClick={() => {
              los()
              onZu()
            }}
            className={`tippbar flex min-h-12 w-full items-center gap-3 text-left text-[16px] ${i > 0 ? 'border-t border-linie' : ''}`}
          >
            <Icon size={19} className="text-grau" />
            <span className="flex-1">{name}</span>
            {an && <Check size={20} color={ROT} strokeWidth={2.5} />}
          </button>
        ))}
      </div>
      <button onClick={onKalender} className="tippbar flex min-h-12 w-full items-center gap-3 rounded-2xl bg-karte2 px-4 text-left text-[16px]">
        <span className="flex-1">Kalender ein- und ausblenden</span>
        {ausgeblendet > 0 && <span className="text-[13px] text-grau">{ausgeblendet} aus</span>}
        <ChevronRight size={18} className="text-grau" />
      </button>
    </Sheet>
  )
}
