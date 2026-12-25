// Werkzeugleiste oben auf Heute: Suche (am PC mit Tastenkürzel), Apple-Abgleich und "+ Eintrag".
// Am Handy steht sie unter der Begrüßung in voller Breite, der Eintrag-Knopf zeigt dort nur das "+".
import { Plus, Search } from 'lucide-react'
import { SUCH_TASTE, oeffneSuche } from '../../core/ui/Suche'
import { SyncSymbol } from '../kalender/SyncKnopf'

export default function Kopfleiste({ onEintrag }: { onEintrag: () => void }) {
  return (
    <>
      {/* Sieht aus wie ein Suchfeld, öffnet aber das Suchfenster (dort steht das echte Eingabefeld) */}
      <button
        type="button"
        onClick={oeffneSuche}
        className="tippbar flex h-11 min-w-0 flex-1 items-center gap-2 rounded-full bg-karte px-3.5 text-left text-[15px] text-grau md:w-[280px] md:flex-none"
        aria-label={`Suchen (${SUCH_TASTE})`}
      >
        <Search size={16} className="shrink-0" />
        <span className="flex-1 truncate">Suchen</span>
        <kbd className="hidden rounded-md border border-linie px-1.5 font-sans text-[12px] md:inline">{SUCH_TASTE}</kbd>
      </button>
      <SyncSymbol />
      <button
        type="button"
        onClick={onEintrag}
        className="tippbar flex h-11 w-11 shrink-0 items-center justify-center gap-1.5 rounded-full bg-[#0a84ff] text-[15px] font-semibold text-black md:w-auto md:px-[18px]"
        aria-label="Neuer Eintrag"
      >
        <Plus size={16} strokeWidth={2.6} />
        <span className="hidden md:inline">Eintrag</span>
      </button>
    </>
  )
}
