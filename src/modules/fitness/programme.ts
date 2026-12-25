// Mehrwochen-Programme: feste Wochentage, automatische Steigerung, leichtere Wochen auf Knopfdruck.
//   Gym: Gewicht steigerst du über "Ziel geschafft", optional +1 Satz alle 2 Wochen (höchstens +2).
//   Ausdauer: pro Woche +1 Intervall bzw. +10 % Umfang.
//   Leichtere Woche: ein Drittel weniger Sätze, halb so viele Intervalle, 30 % weniger Umfang.
import type { AusdauerAbschnitt, AusdauerPlan, GymEinheit, GymPlan, Programm, Workout } from '../../core/db'
import { heute, neueId, tagPlus, wochenStart } from '../../core/datum'
import { kurzDatum } from '../../core/format'

export const WOCHENTAGE = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So']

export const neuesProgramm = (): Programm => ({
  id: neueId(),
  name: 'Neues Programm',
  startDatum: wochenStart(),
  wochen: 8,
  tage: [],
  gymExtraSatz: false,
  ausdauerSteigern: true,
  leichter: [],
})

/** Woche des Programms (1 = erste). Unter 1 = noch nicht gestartet, über `wochen` = vorbei. */
export const programmWoche = (p: Programm, montag = wochenStart()) =>
  Math.round((Date.parse(montag + 'T12:00:00Z') - Date.parse(p.startDatum + 'T12:00:00Z')) / 604_800_000) + 1

export const laeuftProgramm = (p: Programm, woche = programmWoche(p)) => woche >= 1 && woche <= p.wochen

export function programmText(p: Programm): string {
  const w = programmWoche(p)
  if (w < 1) return `Startet ${kurzDatum(p.startDatum)}`
  return w > p.wochen ? 'Abgeschlossen' : `Woche ${w} von ${p.wochen}`
}

export type TagStand = 'erledigt' | 'heute' | 'verpasst' | 'kommt'

/** Die Trainingstage einer Programmwoche mit ihrem Stand. */
export function wochenTage(p: Programm, woche: number, einheiten: GymEinheit[], workouts: Workout[], h = heute()) {
  const montag = tagPlus(p.startDatum, (woche - 1) * 7)
  const fertig = [...einheiten.filter((e) => e.ende), ...workouts]
  return [...p.tage]
    .sort((a, b) => a.tag - b.tag)
    .map((t) => {
      const datum = tagPlus(montag, t.tag)
      const erledigt = fertig.some((x) => x.programm?.id === p.id && x.programm.woche === woche && x.programm.tag === t.tag)
      const stand: TagStand = erledigt ? 'erledigt' : datum === h ? 'heute' : datum < h ? 'verpasst' : 'kommt'
      return { ...t, datum, stand }
    })
}

/** Gym-Plan, wie er in dieser Woche gilt. Der gespeicherte Plan bleibt unverändert. */
export function gymPlanFuerWoche(plan: GymPlan, p: Programm, woche: number): GymPlan {
  const extra = p.gymExtraSatz ? Math.min(2, Math.floor((woche - 1) / 2)) : 0
  const leichter = p.leichter.includes(woche)
  if (!extra && !leichter) return plan
  return {
    ...plan,
    uebungen: plan.uebungen.map((u) => {
      const saetze = u.saetze + extra
      return { ...u, saetze: Math.min(10, leichter ? Math.max(1, Math.round((saetze * 2) / 3)) : saetze) }
    }),
  }
}

function passeAn(a: AusdauerAbschnitt, woche: number, steigern: boolean, leichter: boolean): AusdauerAbschnitt {
  const wdh = a.wdh ?? 1
  if (wdh > 1) {
    const neu = steigern ? wdh + woche - 1 : wdh
    return { ...a, wdh: Math.min(30, leichter ? Math.ceil(neu / 2) : neu) }
  }
  const faktor = (steigern ? 1.1 ** (woche - 1) : 1) * (leichter ? 0.7 : 1)
  if (faktor === 1) return a
  const schritt = a.menge.einheit === 'zeit' ? 5 : 10
  return { ...a, menge: { ...a.menge, wert: Math.max(schritt, Math.round((a.menge.wert * faktor) / schritt) * schritt) } }
}

export function ausdauerPlanFuerWoche(plan: AusdauerPlan, p: Programm, woche: number): AusdauerPlan {
  return { ...plan, abschnitte: plan.abschnitte.map((a) => passeAn(a, woche, p.ausdauerSteigern, p.leichter.includes(woche))) }
}
