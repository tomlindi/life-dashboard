// Merkt sich den zuletzt offenen Fitness-Reiter, solange die App offen ist (z. B. nach "Zurück" aus einem Training).
export type FitnessTab = 'training' | 'plaene' | 'verlauf' | 'fortschritt'
let stand: FitnessTab = 'training'
export const tabStand = () => stand
export const merkeTab = (t: FitnessTab) => void (stand = t)
