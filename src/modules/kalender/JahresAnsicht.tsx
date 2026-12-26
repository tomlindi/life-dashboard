// Jahresansicht: zwölf kleine Monate, ein Tipp öffnet den Monat. Heute ist rot, Tage mit Terminen sind etwas kräftiger.
import { heute } from '../../core/datum'
import { ROT } from './farben'
import { monatsId, wochenImMonat, type Monat } from './raster'

export default function JahresAnsicht({ jahr, belegt, onMonat }: { jahr: number; belegt: ReadonlySet<string>; onMonat: (m: Monat) => void }) {
  const h = heute()
  return (
    <div className="einblenden grid grid-cols-3 gap-x-4 gap-y-5 pt-3 md:grid-cols-4 md:gap-x-8 md:gap-y-8">
      {Array.from({ length: 12 }, (_, monat) => {
        const m = { jahr, monat }
        const name = new Date(jahr, monat, 1).toLocaleDateString('de-DE', { month: 'long' })
        return (
          <button key={monat} data-klein={monatsId(m)} onClick={() => onMonat(m)} aria-label={`${name} ${jahr}`} className="tippbar flex flex-col text-left">
            <span className="mb-1 text-[17px] font-semibold md:text-[20px]" style={{ color: h.startsWith(monatsId(m)) ? ROT : undefined }}>
              {new Date(jahr, monat, 1).toLocaleDateString('de-DE', { month: 'short' }).replace('.', '')}
            </span>
            <span className="grid w-full grid-cols-7 text-center text-[10px] leading-[16px] md:text-[13px] md:leading-[24px]" aria-hidden>
              {wochenImMonat(m)
                .flat()
                .map((tag, i) => (
                  <span key={i} className="rounded-full" style={tag === h ? { background: ROT, color: '#fff', fontWeight: 700 } : { color: tag && belegt.has(tag) ? undefined : 'var(--color-grau)', fontWeight: tag && belegt.has(tag) ? 600 : 400 }}>
                    {tag ? Number(tag.slice(8)) : ''}
                  </span>
                ))}
            </span>
          </button>
        )
      })}
    </div>
  )
}
