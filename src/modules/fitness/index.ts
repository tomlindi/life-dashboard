// Meldet den Bereich "Fitness" bei der App an.
import { lazy } from 'react'
import { Dumbbell } from 'lucide-react'
import type { Modul } from '../../core/module'

const modul: Modul = {
  id: 'fitness',
  name: 'Fitness',
  icon: Dumbbell,
  farbe: '#ff375f',
  Seite: lazy(() => import('./Seite')),
  // Unterseiten für laufende Trainings und Pläne
  unterseiten: [
    { pfad: 'gym', Seite: lazy(() => import('./gym/Umleitung')) },
    { pfad: 'gym/training/:id', Seite: lazy(() => import('./gym/TrainingSeite')) },
    { pfad: 'gym/plan/:id', Seite: lazy(() => import('./gym/PlanSeite')) },
    { pfad: 'ausdauer', Seite: lazy(() => import('./AusdauerSeite')) },
    { pfad: 'ausdauer/plan/:id', Seite: lazy(() => import('./AusdauerPlanSeite')) },
    // Eigene Seite pro Sportart, z. B. /fitness/sport/Laufen
    { pfad: 'sport/:art', Seite: lazy(() => import('./SportSeite')) },
  ],
}
export default modul
