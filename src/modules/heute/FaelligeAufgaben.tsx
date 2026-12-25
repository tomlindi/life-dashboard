// Karte "Aufgaben heute" auf der Startseite: alles, was heute fällig oder schon überfällig ist (überfällige rot,
// Fähnchen wie in Erinnerungen). Abhaken geht direkt hier (wird beim nächsten "Mit Apple abgleichen" an Erinnerungen
// geschickt); Abgehaktes bleibt durchgestrichen stehen, bis du die Seite verlässt. "+ Neu" legt eine Aufgabe für heute an.
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { Check, Flag } from 'lucide-react'
import { db, type Aufgabe } from '../../core/db'
import { heute } from '../../core/datum'
import { relativ } from '../../core/format'
import { schalteErinnerung, speichereErinnerung } from '../../core/apple'
import { lesbar } from '../../core/darstellung'
import { ROT } from '../kalender/farben'
import { SPANNE } from './karten'

const BLAU = '#0a84ff'
const ORANGE = '#ff9f0a' // Fähnchen-Farbe wie in Apples Erinnerungen

export default function FaelligeAufgaben() {
  const alle = useLiveQuery(() => db.aufgaben.toArray(), []) ?? []
  const h = heute()
  const [gerade, setGerade] = useState<string[]>([]) // hier gerade abgehakt: bleiben durchgestrichen sichtbar
  const [neuOffen, setNeuOffen] = useState(false)

  // Fällige (offen, heute oder früher) plus die gerade abgehakten. Überfällige zuerst, dann markierte und wichtige.
  const zeilen = alle
    .filter((a) => (!a.erledigt && !!a.faellig && a.faellig <= h) || gerade.includes(a.id))
    .sort((a, b) => (a.faellig ?? h).localeCompare(b.faellig ?? h) || Number(!!b.markiert) - Number(!!a.markiert) || (b.prioritaet ?? 0) - (a.prioritaet ?? 0))
  const uebrige = alle.filter((a) => !a.erledigt).length - zeilen.filter((a) => !a.erledigt).length

  async function abhaken(a: Aufgabe) {
    if (!a.erledigt) setGerade((g) => [...g, a.id])
    await schalteErinnerung(a)
  }
  async function neu(titel: string) {
    setNeuOffen(false)
    if (titel.trim()) await speichereErinnerung({ titel: titel.trim(), faellig: h })
  }

  const kreis = <span className="h-[26px] w-[26px] rounded-full border-2 border-grau" />

  return (
    <section className={`${SPANNE.halb} rounded-3xl bg-karte px-2 pb-2 pt-3.5 md:pr-[18px]`}>
      <div className="mb-1 flex items-center justify-between pl-3">
        <h2 className="text-[15px] font-semibold" style={{ color: lesbar(BLAU) }}>
          Aufgaben heute
        </h2>
        <button type="button" onClick={() => setNeuOffen(true)} className="tippbar min-h-9 pl-3 pr-2 text-[15px] font-semibold md:pr-0" style={{ color: lesbar(BLAU) }}>
          + Neu
        </button>
      </div>

      {neuOffen && (
        <div className="flex min-h-[54px] items-center">
          <span className="flex w-11 shrink-0 items-center justify-center">{kreis}</span>
          <input
            autoFocus
            placeholder="Neue Aufgabe für heute"
            aria-label="Neue Aufgabe"
            className="h-10 min-w-0 flex-1 bg-transparent pl-1 text-[15px] outline-none placeholder:text-grau"
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                const text = e.currentTarget.value
                e.currentTarget.value = '' // sonst speichert das Verlassen des Felds noch einmal
                void neu(text)
              }
              if (e.key === 'Escape') setNeuOffen(false)
            }}
            onBlur={(e) => void neu(e.currentTarget.value)}
          />
        </div>
      )}

      {zeilen.length === 0 && !neuOffen ? (
        <p className="px-3 pb-2 pt-1 text-[14px] text-grau">Heute ist nichts fällig. 🎉</p>
      ) : (
        <ul>
          {zeilen.map((a, i) => {
            const ueberfaellig = !a.erledigt && !!a.faellig && a.faellig < h
            return (
              <li key={a.id} className={`flex min-h-[54px] items-center ${i > 0 || neuOffen ? 'border-t border-linie' : ''}`}>
                <button
                  type="button"
                  onClick={() => abhaken(a)}
                  className="tippbar flex h-11 w-11 shrink-0 items-center justify-center"
                  aria-label={`${a.titel}: ${a.erledigt ? 'als offen markieren' : 'als erledigt markieren'}`}
                >
                  {a.erledigt ? (
                    <span className="flex h-[26px] w-[26px] items-center justify-center rounded-full" style={{ background: BLAU }}>
                      <Check size={15} strokeWidth={3} color="#000" />
                    </span>
                  ) : (
                    kreis
                  )}
                </button>
                <span className="min-w-0 flex-1 pl-1">
                  <span className={`block truncate text-[15px] leading-snug ${a.erledigt ? 'text-grau line-through' : ''}`} style={{ color: ueberfaellig ? ROT : undefined }}>
                    {(a.prioritaet ?? 0) > 0 && !a.erledigt && <span style={{ color: ueberfaellig ? ROT : lesbar(BLAU) }}>{'!'.repeat(a.prioritaet!)} </span>}
                    {a.titel}
                  </span>
                  <span className="block truncate text-[13px]" style={{ color: ueberfaellig ? ROT : 'var(--color-grau)' }}>
                    {a.erledigt ? 'erledigt' : ueberfaellig ? `überfällig · ${relativ(a.faellig!)}` : 'heute'}
                    {a.liste ? ` · ${a.liste}` : ''}
                  </span>
                </span>
                {a.markiert && <Flag size={16} color={ORANGE} fill={ORANGE} className="mr-2 shrink-0" aria-label="markiert" />}
              </li>
            )
          })}
        </ul>
      )}

      {uebrige > 0 && (
        <Link to="/erinnerungen" className="tippbar block px-3 pb-1 pt-2 text-[12px] text-grau">
          {uebrige} {uebrige === 1 ? 'weitere offene Aufgabe' : 'weitere offene Aufgaben'} ›
        </Link>
      )}
    </section>
  )
}
