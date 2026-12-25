// Übernimmt ein Backup aus Athlete Reboot: Übungen, Pläne, Programme, Trainings, Ausdauer-Einheiten, Pausentage.
// Nichts wird gelöscht. Nochmal importieren holt nur Neues dazu und überschreibt keine Änderungen von hier.
import { db, holeEinstellung, setzeEinstellung, type EinheitUebung, type Menge, type Messung } from '../../core/db'
import { neueId } from '../../core/datum'
import { workoutOhneDoppel } from './ausdauer'
import { standardUebungenAnlegen, uebungNachName } from './gym/daten'

interface ArUebung { id: string; name: string; group: string; measure?: 'reps' | 'time' | 'distance' }
interface ArMenge { unit: 'time' | 'distance'; value: number }
interface ArPlan {
  id: string
  name: string
  kind?: 'gym' | 'cardio'
  hidden?: boolean
  sport?: string
  order?: number
  blocks?: { id: string; label: string; amount: ArMenge; repeat?: number; rest?: ArMenge; restLabel?: string }[]
  exercises?: { exerciseId: string; sets: number; repMin: number; repMax: number; restSec: number; warmupSets?: number }[]
}
interface ArTraining {
  id: string
  type: 'gym' | 'cardio'
  title: string
  startedAt: number
  endedAt?: number
  rating?: 'good' | 'meh'
  planId?: string
  program?: { programId: string; week: number; weekday: number }
  garminId?: string
  cardio?: { sport: string; distanceM?: number; rpe?: number; avgHr?: number }
  exercises?: {
    exerciseId: string
    timed?: boolean
    distance?: boolean
    target?: { repMin: number; repMax: number; restSec: number }
    sets: { kg: number | null; reps: number | null; done: boolean; failure?: boolean; warmup?: boolean }[]
  }[]
}
interface ArBackup {
  app: string
  exercises: ArUebung[]
  workouts: ArTraining[]
  restDays?: { date: string }[]
  plans?: ArPlan[]
  programs?: { id: string; name: string; startDate: string; weeks: number; days: { weekday: number; planId: string }[]; rules?: { gymExtraSet?: boolean; cardioProgress?: boolean }; lighterWeeks?: number[] }[]
}

const SPORT: Record<string, string> = { laufen: 'Laufen', rad: 'Rad', schwimmen: 'Schwimmen' }
const messungVon = (m?: string): Messung | undefined => (m === 'time' ? 'zeit' : m === 'distance' ? 'strecke' : undefined)
const menge = (a: ArMenge): Menge => ({ einheit: a.unit === 'time' ? 'zeit' : 'strecke', wert: a.value })
const bereich = (a: number, b: number) => (a === b ? String(a) : `${a}-${b}`)

/** Ist der Text ein Backup aus Athlete Reboot? */
export function istAthleteBackup(text: string): boolean {
  try {
    return (JSON.parse(text) as { app?: string } | null)?.app === 'athlete-reboot'
  } catch {
    return false
  }
}

export interface AthleteErgebnis {
  trainings: number
  einheiten: number
  plaene: number
  uebersprungen: number
}

export async function importiereAthlete(text: string): Promise<AthleteErgebnis> {
  const b = JSON.parse(text) as ArBackup
  if (!Array.isArray(b.exercises) || !Array.isArray(b.workouts)) throw new Error('Das Backup ist unvollständig.')
  await standardUebungenAnlegen()

  return db.transaction('rw', [db.uebungen, db.gymPlaene, db.ausdauerPlaene, db.programme, db.gymEinheiten, db.workouts, db.pausentage, db.einstellungen], async () => {
    const erg: AthleteErgebnis = { trainings: 0, einheiten: 0, plaene: 0, uebersprungen: 0 }
    const uebungIds = new Map<string, string>() // nur Übungen anlegen, die wirklich vorkommen
    const uebung = async (arId: string) => {
      const bekannt = uebungIds.get(arId)
      if (bekannt) return bekannt
      const e = b.exercises.find((x) => x.id === arId)
      const id = await uebungNachName(e?.name ?? 'Unbekannte Übung', e?.group, messungVon(e?.measure))
      uebungIds.set(arId, id)
      return id
    }

    // ---------- Pläne: merken, welcher Plan hier welcher ist. Einmal geholte werden nicht mehr angefasst. ----------
    const planIds = await holeEinstellung<Record<string, string>>('athletePlaene', {})
    const [gymPlaene, ausdauerPlaene] = [await db.gymPlaene.toArray(), await db.ausdauerPlaene.toArray()]
    for (const [i, p] of [...(b.plans ?? [])].sort((x, y) => (x.order ?? 0) - (y.order ?? 0)).entries()) {
      if (planIds[p.id]) continue
      if (p.kind === 'cardio') {
        const id = neueId()
        await db.ausdauerPlaene.put({
          id,
          name: p.name,
          art: SPORT[p.sport ?? 'laufen'] ?? 'Laufen',
          sortierung: ausdauerPlaene.length + i + 1,
          ausgeblendet: p.hidden,
          abschnitte: (p.blocks ?? []).map((a) => ({ id: neueId(), name: a.label, menge: menge(a.amount), wdh: a.repeat, pause: a.rest && menge(a.rest), pauseName: a.restLabel })),
        })
        planIds[p.id] = id
      } else {
        // Gleicher Name = derselbe Plan: Vorgaben aus Athlete Reboot, Startgewicht und Notizen von hier
        const alt = gymPlaene.find((x) => x.name.trim().toLowerCase() === p.name.trim().toLowerCase())
        const id = alt?.id ?? neueId()
        const uebungen = []
        for (const u of p.exercises ?? []) {
          const uebungId = await uebung(u.exerciseId)
          const vorher = alt?.uebungen.find((x) => x.uebungId === uebungId)
          uebungen.push({ id: neueId(), uebungId, saetze: u.sets, wdh: bereich(u.repMin, u.repMax), pauseSek: u.restSec, aufwaermSaetze: u.warmupSets, kg: vorher?.kg, notiz: vorher?.notiz })
        }
        await db.gymPlaene.put({ id, name: p.name, notiz: alt?.notiz, uebungen, sortierung: alt?.sortierung ?? gymPlaene.length + i + 1, ausgeblendet: p.hidden })
        planIds[p.id] = id
      }
      erg.plaene++
    }

    const programmIds = await holeEinstellung<string[]>('athleteProgramme', [])
    for (const p of b.programs ?? []) {
      if (programmIds.includes(p.id)) continue
      await db.programme.put({
        id: p.id,
        name: p.name,
        startDatum: p.startDate,
        wochen: p.weeks,
        tage: p.days.flatMap((d) => (planIds[d.planId] ? [{ tag: d.weekday, planId: planIds[d.planId] }] : [])),
        gymExtraSatz: p.rules?.gymExtraSet ?? false,
        ausdauerSteigern: p.rules?.cardioProgress ?? true,
        leichter: p.lighterWeeks ?? [],
      })
      programmIds.push(p.id)
    }

    // ---------- Trainings: gleiche Startzeit = schon da (auch die, die ursprünglich von hier kamen) ----------
    const starts = new Set((await db.gymEinheiten.toArray()).map((e) => Date.parse(e.start)))
    for (const w of b.workouts) {
      if (!w.endedAt) continue
      const start = new Date(w.startedAt).toISOString()
      const dauerSek = Math.max(1, Math.round((w.endedAt - w.startedAt) / 1000))
      const dauerMin = Math.max(1, Math.round(dauerSek / 60))
      const programm = w.program && { id: w.program.programId, woche: w.program.week, tag: w.program.weekday }

      if (w.type === 'cardio') {
        const id = `athlete:${w.id}`
        if (await db.workouts.get(id)) {
          erg.uebersprungen++
          continue
        }
        const art = SPORT[w.cardio?.sport ?? 'laufen'] ?? 'Laufen'
        // In beiden Apps von Hand eingetragen? Dann bleibt der Eintrag von hier.
        const vonHand = await db.workouts.where('art').equals(art).filter((x) => !x.garminId && !x.id.startsWith('athlete:') && Math.abs(Date.parse(x.start) - w.startedAt) < 900_000).first()
        if (vonHand) {
          erg.uebersprungen++
          continue
        }
        const neu = await workoutOhneDoppel({
          id,
          quelle: 'manuell',
          art,
          name: w.title && w.title !== art ? w.title : undefined,
          start,
          dauerMin,
          dauerSek,
          distanzKm: w.cardio?.distanceM ? w.cardio.distanceM / 1000 : undefined,
          anstrengung: w.cardio?.rpe,
          pulsSchnitt: w.cardio?.avgHr,
          garminId: w.garminId,
          programm,
        })
        if (neu) erg.einheiten++
        else erg.uebersprungen++
        continue
      }

      if (starts.has(w.startedAt)) {
        erg.uebersprungen++
        continue
      }
      const uebungen: EinheitUebung[] = []
      for (const e of w.exercises ?? []) {
        const saetze = e.sets
          .filter((s) => s.done)
          .map((s) => ({
            id: neueId(),
            kg: s.kg ?? 0, // ohne Gewicht = Körpergewicht
            wdh: s.reps ?? undefined,
            typ: s.warmup ? ('aufwaermen' as const) : s.failure ? ('versagen' as const) : ('normal' as const),
            erledigt: true,
          }))
        if (!saetze.length) continue
        uebungen.push({
          id: neueId(),
          uebungId: await uebung(e.exerciseId),
          messung: e.timed ? 'zeit' : e.distance ? 'strecke' : undefined,
          pauseSek: e.target?.restSec ?? 120,
          ziel: e.target && bereich(e.target.repMin, e.target.repMax),
          saetze,
        })
      }
      if (!uebungen.length) continue
      const id = `athlete:${w.id}`
      await db.gymEinheiten.put({
        id,
        name: w.title,
        planId: w.planId && planIds[w.planId],
        start,
        ende: new Date(w.endedAt).toISOString(),
        uebungen,
        bewertung: w.rating === 'good' ? 'gut' : w.rating === 'meh' ? 'mittel' : undefined,
        programm,
      })
      await db.workouts.put({ id: `gym:${id}`, quelle: 'manuell', art: 'Gym', start, dauerMin })
      starts.add(w.startedAt)
      erg.trainings++
    }

    await db.pausentage.bulkPut((b.restDays ?? []).map((r) => ({ datum: r.date })))
    await setzeEinstellung('athletePlaene', planIds)
    await setzeEinstellung('athleteProgramme', programmIds)
    return erg
  })
}
