// Bereich "Fitness", aufgebaut wie Athlete Reboot: Training, Pläne, Verlauf, Fortschritt.
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRight, Play } from 'lucide-react'
import { hatParameter } from '../../core/adresse'
import Seite from '../../core/ui/Seite'
import { FARBE, Segment } from './Bausteine'
import { useFitness } from './daten'
import FortschrittTab from './FortschrittTab'
import { standardUebungenAnlegen } from './gym/daten'
import PlaeneTab from './PlaeneTab'
import { merkeTab, tabStand, type FitnessTab } from './tabStand'
import TrainingTab from './TrainingTab'
import VerlaufTab from './VerlaufTab'
import WorkoutFormular from './WorkoutFormular'

const TABS = [
  ['training', 'Training'],
  ['plaene', 'Pläne'],
  ['verlauf', 'Verlauf'],
  ['fortschritt', 'Fortschritt'],
] as const

export default function FitnessSeite() {
  const [tab, setTab] = useState<FitnessTab>(tabStand)
  const [formular, setFormular] = useState(() => hatParameter('neu')) // "+ Eintrag" auf Heute öffnet das Formular direkt
  const daten = useFitness()
  const { laufend, lauf } = daten

  useEffect(() => void standardUebungenAnlegen(), [])

  const Reiter = { training: TrainingTab, plaene: PlaeneTab, verlauf: VerlaufTab, fortschritt: FortschrittTab }[tab]
  const laeuft = laufend ? { name: laufend.name, zu: `/fitness/gym/training/${laufend.id}` } : lauf ? { name: lauf.name ?? lauf.art, zu: '/fitness/ausdauer' } : null

  return (
    <Seite titel="Fitness" farbe={FARBE}>
      <div className="sticky top-2 z-20 rounded-2xl" style={{ background: 'var(--color-hinweis)' }}>
        <Segment
          label="Bereich"
          optionen={TABS}
          wert={tab}
          farbe={FARBE}
          onWahl={(t) => {
            setTab(t)
            merkeTab(t)
            document.querySelector('main')?.scrollTo(0, 0)
          }}
        />
      </div>

      {laeuft && (
        <Link to={laeuft.zu} className="tippbar flex min-h-14 items-center gap-3 rounded-2xl px-4 text-black" style={{ background: FARBE }}>
          <Play size={20} fill="black" />
          <span className="min-w-0 flex-1 truncate text-[16px] font-semibold">{laeuft.name} läuft, weiter</span>
          <ChevronRight size={20} />
        </Link>
      )}

      <Reiter daten={daten} onEintragen={() => setFormular(true)} />
      <WorkoutFormular offen={formular} onZu={() => setFormular(false)} />
    </Seite>
  )
}
