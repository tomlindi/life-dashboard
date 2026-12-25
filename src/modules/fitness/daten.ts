// Gemeinsame Datenbank-Abfragen der Fitness-Seiten.
import { useNavigate } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, setzeEinstellung, type AusdauerPlan, type GymPlan, type ProgrammBezug } from '../../core/db'
import { useEinstellung } from '../../core/einstellungen'
import { erlaubeTon } from '../../core/ton'
import { LAUF_KEY, starteLauf, type AusdauerLauf } from './ausdauer'
import { starteTraining } from './gym/daten'
import { ohneDoppelte } from './workouts'

export const useLauf = () => useEinstellung<AusdauerLauf | null>(LAUF_KEY, null)

/** Alles, was die vier Fitness-Reiter brauchen. */
export function useFitness() {
  const einheiten = useLiveQuery(() => db.gymEinheiten.orderBy('start').reverse().toArray(), []) ?? []
  const roh = useLiveQuery(() => db.workouts.orderBy('start').reverse().toArray(), []) ?? []
  const gymPlaene = useLiveQuery(() => db.gymPlaene.orderBy('sortierung').toArray(), []) ?? []
  const ausdauerPlaene = useLiveQuery(() => db.ausdauerPlaene.orderBy('sortierung').toArray(), []) ?? []
  const [lauf] = useLauf()
  return { einheiten, workouts: ohneDoppelte(roh), gymPlaene, ausdauerPlaene, laufend: einheiten.find((e) => !e.ende), lauf }
}
export type FitnessDaten = ReturnType<typeof useFitness>

/** Startet Gym oder Ausdauer und öffnet die passende Seite. Es läuft immer nur eine Einheit. */
export function useStart() {
  const navigate = useNavigate()
  return {
    gym: async (plan?: GymPlan, programm?: ProgrammBezug) => {
      erlaubeTon()
      const laufend = await db.gymEinheiten.filter((e) => !e.ende).first()
      navigate(`/fitness/gym/training/${laufend?.id ?? (await starteTraining(plan, programm))}`)
    },
    ausdauer: async (art: string, plan?: AusdauerPlan, programm?: ProgrammBezug) => {
      erlaubeTon()
      if (!(await db.einstellungen.get(LAUF_KEY))?.value) await setzeEinstellung(LAUF_KEY, starteLauf(art, plan, programm))
      navigate('/fitness/ausdauer')
    },
  }
}
