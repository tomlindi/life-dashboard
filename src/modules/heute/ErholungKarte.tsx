// Karte "Erholung" auf Heute: ein eigener Richtwert aus dem Schlaf dieser Nacht, dem Ruhepuls und dem Training der letzten Tage.
// Ohne Schlaf von heute erscheint die Karte nicht. Ausblenden: Einstellungen → Heute anpassen.
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../core/db'
import { heute, tagPlus, tagVon } from '../../core/datum'
import { erholung, erholungText, trainingsLast } from '../../core/erholung'
import { useEinstellung } from '../../core/einstellungen'
import { indexFarbe, schlafIndex } from '../../core/health'
import { useHealthNaechte, useHealthTage } from '../../core/healthDaten'
import Karte from '../../core/ui/Karte'
import Ring from '../../core/ui/Ring'
import { ohneDoppelte } from '../fitness/workouts'
import { SPANNE } from './karten'

const FARBE = '#66d4cf'

export default function ErholungKarte() {
  const [ziel] = useEinstellung<number>('schlafZiel', 8)
  const naechte = useHealthNaechte(60)
  const schlafHeute = useLiveQuery(() => db.schlaf.get(heute()), [])
  const puls = useHealthTage(['ruhepuls'], 30).ruhepuls
  const workouts = useLiveQuery(async () => ohneDoppelte(await db.workouts.where('start').aboveOrEqual(tagPlus(heute(), -30)).toArray()), []) ?? []

  // Schlaf nur von heute: Schlafindex aus Health, sonst Stunden im Verhältnis zum Ziel
  const nacht = naechte.find((n) => n.datum === heute())
  const schlaf = nacht ? schlafIndex(nacht, ziel, naechte).wert : schlafHeute ? Math.min(100, (schlafHeute.stunden / ziel) * 100) : null
  if (schlaf === null) return null

  const training = new Map<string, number>()
  for (const w of workouts) {
    const tag = tagVon(w.start)
    training.set(tag, (training.get(tag) ?? 0) + trainingsLast(w.dauerMin, w.anstrengung))
  }
  const e = erholung(heute(), schlaf, puls ?? new Map(), training)

  return (
    <Karte titel="Erholung" akzent={FARBE} className={SPANNE.halb}>
      <div className="flex items-center gap-4">
        <Ring fortschritt={e.wert / 100} farbe={indexFarbe(e.wert)} groesse={84} dicke={11}>
          <p className="text-[24px] font-bold leading-none">{e.wert}</p>
        </Ring>
        <div className="min-w-0 flex-1">
          <p className="text-[17px] font-semibold">{erholungText(e.wert)}</p>
          <ul className="mt-1 space-y-0.5">
            {e.teile.map((t) => (
              <li key={t.name} className="flex justify-between gap-2 text-[13px]">
                <span className="text-grau">{t.name}</span>
                <span className="truncate">{t.info}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <p className="mt-3 text-[12px] leading-snug text-grau">Eigener Richtwert, keine Body Battery. Für dein Knie zählt, was dein Physio sagt.</p>
    </Karte>
  )
}
