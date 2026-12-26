// Karte "Pulszonen" auf Körper: Minuten in Zone 1 bis 5 aus allen Workouts einer Woche (von der Uhr). Ohne Zonen unsichtbar.
import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../core/db'
import { tagPlus, tagVon, wochenStart, wocheVon } from '../../core/datum'
import { minutenText } from '../../core/format'
import { zonenSumme } from '../../core/koerper'
import FuellBalken from '../../core/ui/FuellBalken'
import Karte from '../../core/ui/Karte'
import { Segment } from '../fitness/Bausteine'
import { ohneDoppelte } from '../fitness/workouts'
import { ROT } from './farben'

const ZONEN = [
  { name: 'Sehr locker', farbe: '#8e8e93' },
  { name: 'Locker', farbe: '#0a84ff' },
  { name: 'Mittel', farbe: '#30d158' },
  { name: 'Hart', farbe: '#ff9f0a' },
  { name: 'Maximal', farbe: '#ff453a' },
]

export default function PulszonenKarte() {
  const [welche, setWelche] = useState<'diese' | 'letzte'>('diese')
  const workouts = useLiveQuery(async () => ohneDoppelte(await db.workouts.toArray()).filter((w) => w.zonenMin?.length), []) ?? []
  if (!workouts.length) return null
  const woche = welche === 'diese' ? wochenStart() : tagPlus(wochenStart(), -7)
  const liste = workouts.filter((w) => wocheVon(tagVon(w.start)) === woche)
  const minuten = zonenSumme(liste)
  const groesste = Math.max(1, ...minuten)

  return (
    <Karte titel="Pulszonen" akzent={ROT} rechts={<span className="text-[12px] text-grau">{liste.length === 1 ? '1 Workout' : `${liste.length} Workouts`}</span>}>
      <Segment label="Woche" optionen={[['diese', 'Diese Woche'], ['letzte', 'Letzte Woche']] as const} wert={welche} onWahl={setWelche} />
      {liste.length === 0 ? (
        <p className="text-[14px] text-grau">Noch kein Workout mit Puls von der Uhr.</p>
      ) : (
        <ul className="space-y-2.5">
          {ZONEN.map((z, i) => (
            <li key={z.name} className="flex items-center gap-3 text-[14px]">
              <span className="w-[92px] shrink-0">
                {i + 1} <span className="text-grau">{z.name}</span>
              </span>
              <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-karte2">
                <FuellBalken anteil={minuten[i] / groesste} farbe={z.farbe} />
              </div>
              <span className="w-[76px] shrink-0 text-right font-semibold tabular-nums">{minutenText(minuten[i])}</span>
            </li>
          ))}
        </ul>
      )}
    </Karte>
  )
}
