// Kleine Helfer für die Adresse der Seite. Die App benutzt den HashRouter, Adressen sehen so aus: "#/fitness?neu=1".
// So kann z. B. "+ Eintrag" auf Heute direkt das Workout-Formular auf der Fitness-Seite öffnen.

/** Steht dieser Parameter in der aktuellen Adresse? z. B. hatParameter('neu') bei "#/fitness?neu=1" */
export const hatParameter = (name: string) => new URLSearchParams(location.hash.split('?')[1] ?? '').has(name)
