// Termine als Liste, nach Tagen: alles ab einem Tag (Ansicht "Liste") oder die Treffer der Suche.
import { useState } from 'react'
import { Clock, MapPin } from 'lucide-react'
import { heute, tagPlus, tagVon, uhrzeit } from '../../core/datum'
import type { Termin } from '../../core/db'
import { ROT } from './farben'
import { ganztaegigAm, letzterTag, tageDesTermins, tagNummer } from './mehrtaegig'
import { GanztagsZeichen } from './MonatsAnsicht'

export function TerminZeile({ t, tag, farbe, onTermin, linie }: { t: Termin; tag: string; farbe: (k?: string) => string; onTermin: (t: Termin) => void; linie: boolean }) {
  const ganz = ganztaegigAm(t, tag)
  const nurEnde = !ganz && tagVon(t.start) < tag // läuft seit einem früheren Tag und endet heute
  const mehrere = tagVon(t.start) !== letzterTag(t)
  const vorbei = !t.ganztaegig && (t.ende ?? t.start) < new Date().toISOString()
  const unten = [t.ort, ganz ? tagNummer(t, tag) : null].filter(Boolean).join(' · ')
  return (
    <button onClick={() => onTermin(t)} className={`tippbar flex min-h-[46px] w-full items-center gap-2.5 px-2 text-left ${linie ? 'border-t border-linie' : ''}`}>
      {ganz ? <span className="self-start py-3"><GanztagsZeichen t={t} farbe={farbe} groesse={21} /></span> : <span className="my-2.5 w-1 shrink-0 self-stretch rounded-full" style={{ background: farbe(t.kalender), opacity: vorbei ? 0.6 : 1 }} />}
      <span className={`min-w-0 flex-1 py-2.5 ${vorbei ? 'opacity-65' : ''}`}>
        <span className="flex items-center gap-1.5 text-[17px] font-bold leading-snug">
          <span className="truncate">{t.titel}</span>
          {t.sync && <Clock size={13} className="shrink-0 text-gelb" aria-label="Wird noch abgeglichen" />}
        </span>
        {unten && (
          <span className="flex items-center gap-1 text-[13px] text-grau">
            {t.ort && <MapPin size={12} className="shrink-0" />}
            <span className="truncate">{unten}</span>
          </span>
        )}
      </span>
      <span className={`shrink-0 self-start py-2.5 text-right text-[15px] font-medium leading-snug tabular-nums ${vorbei ? 'opacity-65' : ''}`}>
        <span className="block">{ganz ? 'Ganztägig' : nurEnde ? 'Ende' : uhrzeit(t.start)}</span>
        {!ganz && t.ende && (nurEnde || !mehrere) && <span className="block text-grau">{uhrzeit(t.ende)}</span>}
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
          <button onClick={() => onTag(tag)} className="tippbar mb-1.5 px-1 text-[14px] font-semibold" style={{ color: tag === h ? ROT : 'var(--color-grau)' }}>
            {tag === h ? 'Heute · ' : tag === tagPlus(h, 1) ? 'Morgen · ' : ''}
            {new Date(tag + 'T12:00:00').toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', ...(tag.slice(0, 4) !== h.slice(0, 4) && { year: 'numeric' }) })}
          </button>
          <div className="-mx-1 border-y border-linie">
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
