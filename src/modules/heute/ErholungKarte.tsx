// Karte "Erholung" auf Heute: ein eigener Richtwert aus Schlaf, Ruhepuls, HRV, Body Battery und Training (siehe erholungDaten.ts).
// Ist der Körper auffällig belastet, steht oben ein Warnhinweis. Ohne Schlaf von heute und ohne Warnung erscheint
// die Karte nicht. Ausblenden: Einstellungen → Heute anpassen.
import { erholungText } from '../../core/erholung'
import { indexFarbe } from '../../core/health'
import Karte from '../../core/ui/Karte'
import Ring from '../../core/ui/Ring'
import { useErholungHeute } from './erholungDaten'
import { SPANNE } from './karten'

const FARBE = '#66d4cf'

export default function ErholungKarte() {
  const { erholung: e, warnung } = useErholungHeute()
  if (!e && !warnung) return null

  return (
    <Karte titel="Erholung" akzent={FARBE} className={SPANNE.halb}>
      {warnung && (
        <div role="alert" className={`flex gap-2 rounded-2xl p-3 text-[13px] leading-snug ${e ? 'mb-3' : ''}`} style={{ background: 'rgba(255, 159, 10, 0.16)' }}>
          <span aria-hidden>⚠️</span>
          <p className="min-w-0">{warnung}</p>
        </div>
      )}
      {e && (
        <>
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
          <p className="mt-3 text-[12px] leading-snug text-grau">
            Eigener Richtwert aus Schlaf, Ruhepuls, HRV, Body Battery und Training. Für dein Knie zählt, was dein Physio sagt.
          </p>
        </>
      )}
    </Karte>
  )
}
