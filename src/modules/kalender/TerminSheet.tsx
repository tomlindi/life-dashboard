// Neuer Termin / Termin bearbeiten (wie "Neues Ereignis" in Apple Kalender).
import { useEffect, useState } from 'react'
import { Clock } from 'lucide-react'
import type { Termin } from '../../core/db'
import { tagPlus, tagString } from '../../core/datum'
import { loescheTermin, speichereTermin } from '../../core/termine'
import { ICLOUD_KALENDER, ICLOUD_ZIEL, type ICloudKalender } from '../../core/icloud'
import { useDienst } from '../../core/dienst'
import { useEinstellung } from '../../core/einstellungen'
import Sheet from '../../core/ui/Sheet'
import { Eingabe, Label } from '../../core/ui/Formular'
import { ROT } from './farben'

const zwei = (n: number) => String(n).padStart(2, '0')
/** ISO -> Wert für <input type="datetime-local"> ("2026-10-03T14:30") in lokaler Zeit */
const lokal = (iso: string) => {
  const d = new Date(iso)
  return `${tagString(d)}T${zwei(d.getHours())}:${zwei(d.getMinutes())}`
}

export default function TerminSheet({ offen, onZu, termin, tag, minute }: { offen: boolean; onZu: () => void; termin?: Termin; tag: string; minute?: number }) {
  const [titel, setTitel] = useState('')
  const [ort, setOrt] = useState('')
  const [ganztaegig, setGanztaegig] = useState(false)
  const [start, setStart] = useState('')
  const [ende, setEnde] = useState('')
  const [notiz, setNotiz] = useState('')
  const [fehler, setFehler] = useState('')
  // Direkt mit iCloud verbunden: Kalender für neue Termine wählen, fremde Termine nur ansehen
  const [alleKalender] = useEinstellung<ICloudKalender[]>(ICLOUD_KALENDER, [])
  const icloud = useDienst() ? alleKalender : []
  const schreibbar = icloud.filter((k) => k.schreibbar)
  const [zielName, setZielName] = useEinstellung<string | null>(ICLOUD_ZIEL, null)
  const ziel = schreibbar.find((k) => k.name === zielName) ?? schreibbar[0]
  const nurLesen = icloud.length > 0 && !!termin && termin.quelle === 'kalender' && (!termin.icloud || icloud.find((k) => k.name === termin.kalender)?.schreibbar === false)

  useEffect(() => {
    if (!offen) return
    setFehler('')
    if (termin) {
      setTitel(termin.titel)
      setOrt(termin.ort ?? '')
      setGanztaegig(!!termin.ganztaegig)
      setStart(lokal(termin.start))
      setEnde(lokal(termin.ende ?? new Date(Date.parse(termin.start) + 3600000).toISOString()))
      setNotiz(termin.notiz ?? '')
    } else {
      // Neuer Termin: gewünschte Uhrzeit (Minuten seit Mitternacht), sonst die nächste volle Stunde, 1 Stunde lang
      const ab = minute ?? Math.min(22, new Date().getHours() + 1) * 60
      const uhr = (m: number) => `${zwei(Math.floor(m / 60))}:${zwei(m % 60)}`
      setTitel('')
      setOrt('')
      setGanztaegig(false)
      setStart(`${tag}T${uhr(ab)}`)
      setEnde(`${tag}T${uhr(Math.min(ab + 60, 24 * 60 - 1))}`)
      setNotiz('')
    }
  }, [offen, termin, tag, minute])

  // Ganztägig zählt nur der Tag, sonst auch die Uhrzeit
  const endeZuFrueh = !!start && !!ende && (ganztaegig ? ende.slice(0, 10) < start.slice(0, 10) : ende < start)
  const gueltig = titel.trim() !== '' && start.length >= 16 && !endeZuFrueh && !nurLesen

  async function sichern() {
    if (!gueltig) return
    const startTag = start.slice(0, 10)
    const endeTag = (ende || start).slice(0, 10)
    try {
    await speichereTermin(
      {
        titel: titel.trim(),
        ort: ort.trim() || undefined,
        notiz: notiz.trim() || undefined,
        ganztaegig: ganztaegig || undefined,
        kalender: termin ? termin.kalender : ziel?.name,
        zielId: termin?.zielId,
        projektId: termin?.projektId,
        start: new Date(ganztaegig ? `${startTag}T00:00:00` : start).toISOString(),
        ende: new Date(ganztaegig ? `${tagPlus(endeTag, 1)}T00:00:00` : ende || start).toISOString(),
      },
      termin,
    )
    } catch (e) {
      return setFehler((e as Error).message)
    }
    onZu()
  }

  return (
    <Sheet titel={termin ? 'Termin bearbeiten' : 'Neuer Termin'} offen={offen} onZu={onZu}>
      <div className="mb-4 flex flex-col gap-3">
        <Eingabe label="Titel" value={titel} onChange={(e) => setTitel(e.target.value)} placeholder="z. B. Mathe-Nachhilfe" autoFocus={!termin} />
        <Eingabe label="Ort (optional)" value={ort} onChange={(e) => setOrt(e.target.value)} />
      </div>

      <button onClick={() => setGanztaegig(!ganztaegig)} className="mb-3 flex min-h-11 w-full items-center justify-between rounded-2xl bg-karte2 px-4">
        <span className="text-[16px]">Ganztägig</span>
        <span className="relative h-[31px] w-[51px] rounded-full transition-colors" style={{ background: ganztaegig ? '#30d158' : 'var(--color-leer)' }}>
          <span className="absolute top-[2px] h-[27px] w-[27px] rounded-full bg-white transition-all" style={{ left: ganztaegig ? 22 : 2 }} />
        </span>
      </button>

      <div className="mb-4 flex flex-col gap-3">
        <Eingabe
          label="Beginn"
          type={ganztaegig ? 'date' : 'datetime-local'}
          value={ganztaegig ? start.slice(0, 10) : start}
          onChange={(e) => {
            const neu = ganztaegig ? `${e.target.value}T00:00` : e.target.value
            // Ende mitschieben, damit die Dauer gleich bleibt
            const dauer = Date.parse(ende) - Date.parse(start)
            setStart(neu)
            if (Number.isFinite(dauer) && dauer >= 0) setEnde(lokal(new Date(Date.parse(neu) + dauer).toISOString()))
          }}
        />
        <Eingabe label="Ende" type={ganztaegig ? 'date' : 'datetime-local'} value={ganztaegig ? ende.slice(0, 10) : ende} onChange={(e) => setEnde(ganztaegig ? `${e.target.value}T00:00` : e.target.value)} />
      </div>

      {endeZuFrueh && <p className="-mt-2 mb-4 text-[14px]" style={{ color: ROT }}>Das Ende liegt vor dem Beginn.</p>}

      {!termin && schreibbar.length > 1 && (
        <label className="mb-4 block">
          <span className="mb-1.5 block text-[13px] text-grau">Kalender</span>
          <select value={ziel?.name} onChange={(e) => setZielName(e.target.value)} className="h-12 w-full rounded-2xl bg-karte2 px-4 outline-none">
            {schreibbar.map((k) => (
              <option key={k.pfad}>{k.name}</option>
            ))}
          </select>
        </label>
      )}

      <Label>Notizen</Label>
      <textarea value={notiz} onChange={(e) => setNotiz(e.target.value)} rows={3} className="mb-4 w-full resize-none rounded-2xl bg-karte2 p-3 outline-none" />

      {nurLesen && <p className="mb-3 text-[14px] text-grau">{termin?.icloud ? 'Dieser Kalender ist schreibgeschützt.' : 'Dieser Termin liegt nicht in iCloud. Ändern geht nur in der Kalender-App.'}</p>}
      {!nurLesen && termin?.icloud?.vorkommen && <p className="mb-3 text-[14px] text-grau">Gehört zu einer Serie. Geändert oder gelöscht wird nur dieser eine Termin.</p>}
      {fehler && <p className="mb-3 text-[14px]" style={{ color: ROT }}>{fehler}</p>}
      {termin?.kalender && <p className="mb-3 text-[13px] text-grau">Kalender: {termin.kalender}</p>}
      {termin?.sync && (
        <p className="mb-3 flex items-center gap-1.5 text-[13px] text-[#ffd60a]">
          <Clock size={14} /> Noch nicht mit Apple abgeglichen
        </p>
      )}

      <div className="flex gap-2">
        {termin && !(nurLesen && termin.icloud) && (
          <button
            onClick={async () => {
              if (!confirm(`„${termin.titel}“ löschen? ${nurLesen ? '(Nur in Life, im Apple Kalender bleibt er.)' : icloud.length ? '(Auch in Apple Kalender.)' : '(Wird beim nächsten Abgleich auch in Apple Kalender gelöscht.)'}`)) return
              await loescheTermin(termin)
              onZu()
            }}
            className="tippbar h-14 rounded-2xl bg-karte2 px-5 text-[16px]"
            style={{ color: ROT }}
          >
            Löschen
          </button>
        )}
        <button onClick={sichern} disabled={!gueltig} className="tippbar h-14 flex-1 rounded-2xl text-[17px] font-semibold disabled:opacity-40" style={{ background: ROT }}>
          {termin ? 'Sichern' : 'Hinzufügen'}
        </button>
      </div>
    </Sheet>
  )
}
