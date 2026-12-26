// Ein Termin zum Ansehen: Zeit, Kalender, Ort (öffnet Apple Karten), Notiz. Von hier aus bearbeiten oder löschen.
import { useDienst } from '../../core/dienst'
import { useEinstellung } from '../../core/einstellungen'
import { tagPlus, tagVon, uhrzeit } from '../../core/datum'
import type { Termin } from '../../core/db'
import { minutenText, relativ } from '../../core/format'
import { ICLOUD_KALENDER, type ICloudKalender } from '../../core/icloud'
import { loescheTermin } from '../../core/termine'
import Sheet from '../../core/ui/Sheet'
import { ROT, kalenderName } from './farben'
import { letzterTag } from './mehrtaegig'

const tagText = (tag: string) => new Date(tag + 'T12:00:00').toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

/** Darf Life diesen Termin ändern? Ohne iCloud-Verbindung immer (geht dann über den Kurzbefehl). */
export function useNurLesen(termin?: Termin) {
  const [alle] = useEinstellung<ICloudKalender[]>(ICLOUD_KALENDER, [])
  const icloud = useDienst() ? alle : []
  return { verbunden: icloud.length > 0, nurLesen: icloud.length > 0 && !!termin && termin.quelle === 'kalender' && (!termin.icloud || icloud.find((k) => k.name === termin.kalender)?.schreibbar === false) }
}

export default function TerminDetail({ termin: t, farbe, onZu, onBearbeiten }: { termin: Termin | null; farbe: (k?: string) => string; onZu: () => void; onBearbeiten: (t: Termin) => void }) {
  const { verbunden, nurLesen } = useNurLesen(t ?? undefined)
  if (!t) return null
  const [von, bis] = [tagVon(t.start), letzterTag(t)]
  const dauer = t.ende && !t.ganztaegig ? Math.round((Date.parse(t.ende) - Date.parse(t.start)) / 60000) : 0
  const link = t.notiz?.match(/https?:\/\/[^\s<>"]+/)?.[0]

  async function loeschen() {
    if (!confirm(`„${t!.titel}“ löschen? ${nurLesen ? '(Nur in Life, im Apple Kalender bleibt er.)' : verbunden ? (t!.icloud?.vorkommen ? '(Nur dieser eine Termin der Serie, auch in Apple Kalender.)' : '(Auch in Apple Kalender.)') : '(Wird beim nächsten Abgleich auch in Apple Kalender gelöscht.)'}`)) return
    await loescheTermin(t!)
    onZu()
  }

  return (
    <Sheet titel={t.titel} offen onZu={onZu}>
      <div className="mb-5 space-y-1 text-[16px]">
        {von === bis ? (
          <>
            <p>{tagText(von)}</p>
            <p className="text-grau">{t.ganztaegig ? 'Ganztägig' : `${uhrzeit(t.start)}${t.ende ? ` bis ${uhrzeit(t.ende)} Uhr` : ' Uhr'}${dauer > 0 ? ` · ${minutenText(dauer)}` : ''}`}</p>
          </>
        ) : (
          <>
            <p>
              Von {tagText(von)}
              {!t.ganztaegig && `, ${uhrzeit(t.start)}`}
            </p>
            <p>
              Bis {tagText(t.ganztaegig ? bis : tagVon(t.ende!))}
              {!t.ganztaegig && `, ${uhrzeit(t.ende!)}`}
            </p>
          </>
        )}
        {bis >= tagPlus(tagVon(new Date().toISOString()), 0) && <p className="text-[13px] text-grau">{relativ(von)}</p>}
      </div>

      <div className="mb-5 overflow-hidden rounded-2xl bg-karte2 px-4">
        <div className="flex min-h-12 items-center justify-between gap-3">
          <span className="text-grau">Kalender</span>
          <span className="flex min-w-0 items-center gap-2">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: farbe(t.kalender) }} />
            <span className="truncate">{kalenderName(t.kalender)}</span>
          </span>
        </div>
        {t.icloud?.vorkommen && (
          <div className="flex min-h-12 items-center justify-between gap-3 border-t border-linie">
            <span className="text-grau">Wiederholt sich</span>
            <span>Ja</span>
          </div>
        )}
        {t.ort && (
          <a href={`https://maps.apple.com/?q=${encodeURIComponent(t.ort)}`} target="_blank" rel="noreferrer" className="tippbar flex min-h-12 items-center justify-between gap-3 border-t border-linie py-2">
            <span className="text-grau">Ort</span>
            <span className="min-w-0 text-right" style={{ color: ROT }}>
              {t.ort}
            </span>
          </a>
        )}
      </div>

      {t.notiz && (
        <div className="mb-5">
          <p className="mb-1.5 text-[13px] text-grau">Notizen</p>
          <p className="select-text whitespace-pre-line break-words text-[15px] leading-snug">{t.notiz}</p>
          {link && (
            <a href={link} target="_blank" rel="noreferrer" className="tippbar mt-2 inline-block text-[15px] font-semibold" style={{ color: ROT }}>
              Link öffnen ›
            </a>
          )}
        </div>
      )}
      {t.sync && <p className="mb-3 text-[13px] text-[#ff9f0a]">Noch nicht mit Apple abgeglichen</p>}
      {nurLesen && <p className="mb-3 text-[13px] text-grau">{t.icloud ? 'Dieser Kalender ist schreibgeschützt.' : 'Dieser Termin liegt nicht in iCloud. Ändern geht nur in der Kalender-App.'}</p>}

      <div className="flex gap-2">
        {!(nurLesen && t.icloud) && (
          <button onClick={loeschen} className="tippbar h-14 flex-1 rounded-2xl bg-karte2 text-[16px]" style={{ color: ROT }}>
            Löschen
          </button>
        )}
        {!nurLesen && (
          <button onClick={() => onBearbeiten(t)} className="tippbar h-14 flex-1 rounded-2xl text-[17px] font-semibold text-white" style={{ background: ROT }}>
            Bearbeiten
          </button>
        )}
      </div>
    </Sheet>
  )
}
