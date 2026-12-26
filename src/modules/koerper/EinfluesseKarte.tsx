// Karte "Was beeinflusst dich" auf Körper: HRV (ohne HRV der Ruhepuls) nach langen und kurzen Nächten
// und nach Pausentagen und harten Trainings, aus den letzten 90 Tagen. Zeigt nur Zusammenhänge, keine Ursachen.
import { useLiveQuery } from 'dexie-react-hooks'
import { belastung } from '../../core/belastung'
import { db } from '../../core/db'
import { heute, tagPlus, tagVon } from '../../core/datum'
import { useHealthTage } from '../../core/healthDaten'
import { EINFLUSS_MIN, einfluesse } from '../../core/koerper'
import Karte from '../../core/ui/Karte'
import { ohneDoppelte } from '../fitness/workouts'

const FARBE = '#bf5af2'
const TAGE = 90

export default function EinfluesseKarte() {
  const ab = tagPlus(heute(), -TAGE)
  const werte = useHealthTage(['hrv', 'ruhepuls'], TAGE)
  const daten = useLiveQuery(async () => {
    const training = new Map<string, number>()
    for (const w of ohneDoppelte(await db.workouts.where('start').aboveOrEqual(ab).toArray())) training.set(tagVon(w.start), (training.get(tagVon(w.start)) ?? 0) + belastung(w))
    return { training, schlaf: new Map((await db.schlaf.where('datum').aboveOrEqual(ab).toArray()).map((s) => [s.datum, s.stunden])) }
  }, [ab])
  const mitHrv = (werte.hrv?.size ?? 0) >= (werte.ruhepuls?.size ?? 0) / 2 && !!werte.hrv?.size
  const messung = mitHrv ? werte.hrv : werte.ruhepuls
  if (!daten || !messung?.size) return null
  const liste = einfluesse(messung, daten.schlaf, daten.training)
  const einheit = mitHrv ? 'ms' : 'bpm'

  return (
    <Karte titel="Was beeinflusst dich" akzent={FARBE} rechts={<span className="text-[12px] text-grau">Ø {mitHrv ? 'HRV' : 'Ruhepuls'}</span>}>
      {liste.length === 0 ? (
        <p className="text-[14px] text-grau">Noch zu wenige Daten. Hier steht später, wie sich Schlaf und Training auf deine {mitHrv ? 'HRV' : 'Werte'} auswirken. Dafür braucht jede Seite mindestens {EINFLUSS_MIN} Tage.</p>
      ) : (
        <div className="space-y-4">
          {liste.map((e) => (
            <div key={e.frage}>
              <p className="mb-1.5 text-[14px] text-grau">{e.frage}</p>
              <div className="flex gap-2">
                {e.gruppen.map((g) => (
                  <div key={g.name} className="min-w-0 flex-1 rounded-2xl bg-karte2 px-3 py-2.5">
                    <p className="text-[20px] font-bold leading-tight">
                      {g.wert} <span className="text-[13px] font-medium text-grau">{einheit}</span>
                    </p>
                    <p className="text-[13px]">{g.name}</p>
                    <p className="text-[12px] text-grau">{g.tage} Tage</p>
                  </div>
                ))}
              </div>
            </div>
          ))}
          <p className="text-[12px] text-grau">Letzte {TAGE} Tage. {mitHrv ? 'Höher ist meist besser. ' : 'Niedriger ist meist besser. '}Das zeigt Zusammenhänge, keine Beweise.</p>
        </div>
      )}
    </Karte>
  )
}
