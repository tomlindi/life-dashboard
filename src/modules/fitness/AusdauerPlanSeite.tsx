// Ausdauer-Plan bearbeiten: Sportart und Abschnitte mit Zeit oder Strecke, Wiederholungen und Pausen.
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowDown, ArrowUp, ChevronLeft, X } from 'lucide-react'
import { db, type AusdauerAbschnitt, type AusdauerPlan, type Menge } from '../../core/db'
import { heute, neueId } from '../../core/datum'
import Karte from '../../core/ui/Karte'
import { Chips } from '../../core/ui/Formular'
import { SPORTARTEN, sportart } from './arten'
import { abschnittText, planText } from './ausdauer'
import { UHR_HEUTE, UHR_SPORT, schalteHeute, type UhrHeute } from './ausdauerUhr'
import { useUhrStand } from './gym/uhr'
import { useEinstellung } from '../../core/einstellungen'
import { FARBE, PlusMinus, HAUPTKNOPF } from './Bausteine'
import { lesbar, useAkzent } from '../../core/darstellung'
import { useLauf, useStart } from './daten'
import { zahlText } from './gym/daten'

const FAKTOR = { min: 60, s: 1, m: 1, km: 1000 }
type Einheit = keyof typeof FAKTOR
const einheitVon = (m: Menge): Einheit => (m.einheit === 'zeit' ? (m.wert % 60 === 0 ? 'min' : 's') : m.wert >= 1000 ? 'km' : 'm')

/** Zahl und Einheit (min, s, m, km). Gespeichert wird beim Verlassen des Feldes. */
function MengeFeld({ label, menge, onAendern }: { label: string; menge: Menge; onAendern: (m: Menge) => void }) {
  const [einheit, setEinheit] = useState(() => einheitVon(menge))
  const speichere = (wert: number, e: Einheit) => {
    const zeit = e === 'min' || e === 's'
    const roh = Math.round(wert * FAKTOR[e])
    onAendern({ einheit: zeit ? 'zeit' : 'strecke', wert: zeit ? Math.min(18000, Math.max(5, roh)) : Math.min(100000, Math.max(10, roh)) })
  }
  const wert = Math.round((menge.wert / FAKTOR[einheit]) * 100) / 100
  return (
    <div className="flex items-center justify-between gap-3 py-1">
      <span className="text-[15px]">{label}</span>
      <div className="flex gap-2">
        <input
          key={`${menge.wert}${einheit}`}
          defaultValue={zahlText(wert)}
          inputMode="decimal"
          aria-label={label}
          onBlur={(e) => {
            const n = parseFloat(e.target.value.replace(',', '.'))
            if (n > 0) speichere(n, einheit)
          }}
          className="h-11 w-20 rounded-xl bg-mulde text-center font-semibold outline-none"
        />
        <select
          value={einheit}
          aria-label={`${label}, Einheit`}
          onChange={(e) => {
            const neu = e.target.value as Einheit
            setEinheit(neu)
            speichere(wert, neu)
          }}
          className="h-11 rounded-xl bg-karte2 px-2 outline-none"
        >
          {Object.keys(FAKTOR).map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </div>
    </div>
  )
}

export default function AusdauerPlanSeite() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const start = useStart()
  const [lauf] = useLauf()
  const uhr = useUhrStand()
  const [gewaehlt, setGewaehlt] = useEinstellung<UhrHeute | null>(UHR_HEUTE, null)
  useAkzent(FARBE)
  const plan = useLiveQuery(async () => (await db.ausdauerPlaene.get(id)) ?? null, [id])
  if (plan === undefined) return null
  if (plan === null)
    return (
      <div className="p-6 text-center text-grau">
        Plan nicht gefunden. <Link to="/fitness" className="text-[#ff375f]">Zurück</Link>
      </div>
    )

  const aendere = (fn: (p: AusdauerPlan) => void) => void db.ausdauerPlaene.where('id').equals(id).modify(fn)
  const abschnitt = (i: number, neu: Partial<AusdauerAbschnitt>) => aendere((p) => void Object.assign(p.abschnitte[i], neu))
  const aufUhr = gewaehlt?.datum === heute() && gewaehlt.ids.includes(id)
  const symbol = 'tippbar flex h-11 w-10 items-center justify-center text-grau disabled:opacity-20'

  return (
    <div className="mx-auto w-full max-w-3xl px-4 pb-10 pt-3">
      <Link to="/fitness" className="tippbar mb-2 inline-flex min-h-10 items-center text-[17px]" style={{ color: FARBE }}>
        <ChevronLeft size={22} /> Pläne
      </Link>
      <input
        defaultValue={plan.name}
        aria-label="Name"
        onBlur={(e) => aendere((p) => void (p.name = e.target.value.trim() || p.name))}
        className="w-full bg-transparent font-bold outline-none"
        style={{ fontSize: 28, color: lesbar(FARBE) }}
      />
      <p className="mb-3 text-[14px] text-grau">{planText(plan)}</p>
      <div className="flex flex-col gap-3">
        <button
          onClick={() => start.ausdauer(plan.art, plan)}
          disabled={!!lauf || !plan.abschnitte.length}
          className={HAUPTKNOPF}
          style={{ background: FARBE }}
        >
          Starten
        </button>
        {uhr && UHR_SPORT[plan.art] && (
          <button
            onClick={async () => setGewaehlt(schalteHeute(await db.ausdauerPlaene.toArray(), id, gewaehlt))}
            disabled={!aufUhr && !plan.abschnitte.length}
            aria-pressed={aufUhr}
            className="tippbar min-h-12 rounded-2xl bg-karte text-[16px] font-semibold disabled:opacity-40"
            style={{ color: aufUhr ? '#30d158' : FARBE }}
          >
            {aufUhr ? '✓ Heute auf der Uhr' : 'Heute auf die Uhr'}
          </button>
        )}
        <Karte>
          <Chips optionen={SPORTARTEN.map((s) => s.name).filter((n) => n !== 'Gym')} wert={plan.art} onWahl={(art) => aendere((p) => void (p.art = art))} farbe={sportart(plan.art).farbe} />
        </Karte>
        {plan.abschnitte.map((a, i) => {
          const wdh = a.wdh ?? 1
          return (
            <Karte key={a.id}>
              <div className="flex items-center">
                <input
                  defaultValue={a.name}
                  aria-label="Name des Abschnitts"
                  onBlur={(e) => abschnitt(i, { name: e.target.value.trim() || a.name })}
                  className="h-11 min-w-0 flex-1 bg-transparent text-[17px] font-semibold outline-none"
                  style={{ color: lesbar(FARBE) }}
                />
                <button className={symbol} disabled={i === 0} onClick={() => aendere((p) => void p.abschnitte.splice(i - 1, 0, p.abschnitte.splice(i, 1)[0]))} aria-label={`${a.name} nach oben`}>
                  <ArrowUp size={18} />
                </button>
                <button className={symbol} disabled={i === plan.abschnitte.length - 1} onClick={() => aendere((p) => void p.abschnitte.splice(i + 1, 0, p.abschnitte.splice(i, 1)[0]))} aria-label={`${a.name} nach unten`}>
                  <ArrowDown size={18} />
                </button>
                <button className={symbol} onClick={() => aendere((p) => void p.abschnitte.splice(i, 1))} aria-label={`${a.name} entfernen`}>
                  <X size={18} />
                </button>
              </div>
              <p className="mb-1 text-[13px] text-grau">{abschnittText(a)}</p>
              <MengeFeld label="Dauer oder Strecke" menge={a.menge} onAendern={(menge) => abschnitt(i, { menge })} />
              <PlusMinus
                label="Wiederholen"
                text={`${wdh}×`}
                minusAus={wdh <= 1}
                plusAus={wdh >= 30}
                onMinus={() => abschnitt(i, { wdh: wdh - 1 })}
                onPlus={() => abschnitt(i, { wdh: wdh + 1, pause: a.pause ?? { einheit: 'zeit', wert: 60 } })}
              />
              {wdh > 1 && a.pause && <MengeFeld label="Pause dazwischen" menge={a.pause} onAendern={(pause) => abschnitt(i, { pause })} />}
            </Karte>
          )
        })}
        <button
          onClick={() => aendere((p) => void p.abschnitte.push({ id: neueId(), name: 'Locker', menge: { einheit: 'zeit', wert: 600 } }))}
          className="tippbar min-h-12 rounded-2xl bg-karte text-[16px] font-semibold"
          style={{ color: FARBE }}
        >
          + Abschnitt
        </button>
        <button
          onClick={() => {
            aendere((p) => void (p.ausgeblendet = !p.ausgeblendet))
            navigate('/fitness')
          }}
          className="tippbar min-h-12 rounded-2xl bg-karte text-[15px]"
        >
          {plan.ausgeblendet ? 'Plan einblenden' : 'Plan ausblenden'}
        </button>
        <button
          onClick={async () => {
            if (!confirm(`Plan „${plan.name}“ löschen? (Bisherige Einheiten bleiben erhalten.)`)) return
            await db.ausdauerPlaene.delete(id)
            navigate('/fitness')
          }}
          className="tippbar min-h-12 rounded-2xl bg-karte text-[15px] text-[#ff453a]"
        >
          Plan löschen
        </button>
      </div>
    </div>
  )
}
