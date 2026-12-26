// Termine als Liste, nach Tagen: alles ab einem Tag (Ansicht "Liste") oder die Treffer der Suche.
import { useState } from 'react'
import { Clock, MapPin } from 'lucide-react'
import { heute, tagPlus } from '../../core/datum'
import type { Termin } from '../../core/db'
import { ROT } from './farben'
import { ganztaegigAm, tageDesTermins, tagNummer, zeitAm } from './mehrtaegig'

export function TerminZeile({ t, tag, farbe, onTermin, linie }: { t: Termin; tag: string; farbe: (k?: string) => string; onTermin: (t: Termin) => void; linie: boolean }) {
  const zeit = ganztaegigAm(t, tag) ? null : zeitAm(t, tag)
  return (
    <button onClick={() => onTermin(t)} className={`tippbar flex min-h-[52px] w-full items-center gap-3 py-2 text-left ${linie ? 'border-t border-linie' : ''}`}>
      <span className="w-1 shrink-0 self-stretch rounded-full" style={{ background: farbe(t.kalender) }} />
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5 text-[16px] font-medium">
          <span className="truncate">{t.titel}</span>
          {t.sync && <Clock size={13} className="shrink-0 text-[#ffd60a]" />}
        </span>
        {(t.ort || t.kalender || tagNummer(t, tag)) && (
          <span className="flex items-center gap-1 text-[13px] text-grau">
            {t.ort && <MapPin size={12} className="shrink-0" />}
            <span className="truncate">{[t.ort, t.kalender, tagNummer(t, tag)].filter(Boolean).join(' · ')}</span>
          </span>
        )}
      </span>
      <span className="shrink-0 text-right text-[13px] leading-tight tabular-nums">
        <span className="block">{zeit ? zeit.von : 'ganztägig'}</span>
        {zeit?.bis && <span className="block text-grau">{zeit.bis}</span>}
      </span>
    </button>
  )
}

export default function ListenAnsicht({ termine, ab, nurErsterTag, farbe, onTermin, onTag, leer }: { termine: Termin[]; ab?: string; nurErsterTag?: boolean; farbe: (k?: string) => string; onTermin: (t: Termin) => void; onTag: (tag: string) => void; leer: string }) {
  const [max, setMax] = useState(40) // so viele Tage auf einmal
  const proTag = new Map<string, Termin[]>()
  for (const t of termine) for (const tag of nurErsterTag ? tageDesTermins(t).slice(0, 1) : tageDesTermins(t)) if (!ab || tag >= ab) proTag.set(tag, [...(proTag.get(tag) ?? []), t])
  const tage = [...proTag.keys()].sort()
  const h = heute()
  if (!tage.length) return <p className="py-10 text-center text-[15px] text-grau">{leer}</p>
  return (
    <div className="space-y-4 pt-3">
      {tage.slice(0, max).map((tag) => (
        <section key={tag}>
          <button onClick={() => onTag(tag)} className="tippbar mb-1.5 px-1 text-[13px] font-semibold" style={{ color: tag === h ? ROT : 'var(--color-grau)' }}>
            {tag === h ? 'Heute · ' : tag === tagPlus(h, 1) ? 'Morgen · ' : ''}
            {new Date(tag + 'T12:00:00').toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', ...(tag.slice(0, 4) !== h.slice(0, 4) && { year: 'numeric' }) })}
          </button>
          <div className="rounded-3xl bg-karte px-4 py-1">
            {proTag
              .get(tag)!
              .sort((a, b) => Number(ganztaegigAm(b, tag)) - Number(ganztaegigAm(a, tag)) || a.start.localeCompare(b.start))
              .map((t, i) => (
                <TerminZeile key={t.id} t={t} tag={tag} farbe={farbe} onTermin={onTermin} linie={i > 0} />
              ))}
          </div>
        </section>
      ))}
      {tage.length > max && (
        <button onClick={() => setMax(max + 60)} className="tippbar min-h-12 w-full rounded-2xl bg-karte text-[15px] font-semibold">
          Mehr anzeigen
        </button>
      )}
    </div>
  )
}
