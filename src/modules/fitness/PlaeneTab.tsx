// Fitness → Pläne: Gym-Pläne, Ausdauer-Pläne, Programme, dazu Import und Export.
import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronRight, ClipboardCopy, ClipboardPaste, FileDown, FileUp } from 'lucide-react'
import { db, type AusdauerPlan, type GymPlan } from '../../core/db'
import { neueId } from '../../core/datum'
import { teileDatei } from '../../core/backup'
import { useEinstellung } from '../../core/einstellungen'
import { leseZwischenablage } from '../../core/zwischenablage'
import Karte from '../../core/ui/Karte'
import { PlusKnopf } from '../../core/ui/Formular'
import SortierListe from '../../core/ui/SortierListe'
import { importiereAthlete, istAthleteBackup } from './athleteImport'
import { neuerAusdauerPlan, planText } from './ausdauer'
import { FARBE, Segment } from './Bausteine'
import type { FitnessDaten } from './daten'
import { exportDateiname, gymCsv, gymJson, importierePlaene } from './gym/daten'
import Programme from './ProgrammListe'

const mehrzahl = (n: number, eins: string, viele: string) => `${n} ${n === 1 ? eins : viele}`

export default function PlaeneTab({ daten }: { daten: FitnessDaten }) {
  const [art, setArt] = useEinstellung<'gym' | 'ausdauer' | 'programme'>('fitnessPlanArt', 'gym')
  const navigate = useNavigate()
  const gym = art === 'gym'
  const liste: (GymPlan | AusdauerPlan)[] = gym ? daten.gymPlaene : daten.ausdauerPlaene
  const oeffne = (id: string) => navigate(gym ? `/fitness/gym/plan/${id}` : `/fitness/ausdauer/plan/${id}`)
  const speichere = async (id: string, neu: { sortierung?: number; ausgeblendet?: boolean }) => {
    if (gym) await db.gymPlaene.update(id, neu)
    else await db.ausdauerPlaene.update(id, neu)
  }

  async function neu() {
    const sortierung = Math.max(0, ...liste.map((p) => p.sortierung)) + 1
    if (gym) {
      const id = neueId()
      await db.gymPlaene.add({ id, name: 'Neuer Plan', uebungen: [], sortierung })
      oeffne(id)
    } else {
      const p = neuerAusdauerPlan(sortierung)
      await db.ausdauerPlaene.add(p)
      oeffne(p.id)
    }
  }

  const ausgeblendet = liste.filter((p) => p.ausgeblendet)
  return (
    <>
      <Karte titel="Deine Pläne" akzent={FARBE} rechts={art !== 'programme' && <PlusKnopf farbe={FARBE} onClick={neu} label="Plan" />}>
        <Segment label="Planart" optionen={[['gym', 'Gym'], ['ausdauer', 'Ausdauer'], ['programme', 'Programme']] as const} wert={art} onWahl={setArt} />
        {art === 'programme' ? (
          <p className="text-[14px] text-grau">Ein Programm verteilt deine Pläne auf Wochentage und steigert sich von selbst.</p>
        ) : liste.length === ausgeblendet.length ? (
          <p className="text-[14px] text-grau">Noch keine Pläne.</p>
        ) : (
          // Gedrückt halten und ziehen ändert die Reihenfolge
          <SortierListe
            eintraege={liste.filter((p) => !p.ausgeblendet)}
            schluessel={(p) => p.id}
            onNeueReihenfolge={(neueListe) => void Promise.all(neueListe.map((p, i) => speichere(p.id, { sortierung: i + 1 })))}
          >
            {(p, zieht) => (
              <button onClick={() => oeffne(p.id)} className={`tippbar flex min-h-16 w-full items-center gap-3 text-left ${zieht ? 'rounded-2xl bg-karte2 px-3' : ''}`}>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[17px]">{p.name}</span>
                  <span className="block truncate text-[13px] text-grau">
                    {'uebungen' in p ? `${p.uebungen.length} Übungen · ${p.uebungen.reduce((n, u) => n + u.saetze, 0)} Sätze` : planText(p)}
                  </span>
                </span>
                <ChevronRight size={16} className="text-grau" />
              </button>
            )}
          </SortierListe>
        )}
      </Karte>

      {art === 'programme' ? (
        <Programme daten={daten} />
      ) : (
        <>
          {ausgeblendet.length > 0 && (
            <Karte titel="Ausgeblendet" akzent={FARBE}>
              <ul>
                {ausgeblendet.map((p) => (
                  <li key={p.id} className="flex min-h-12 items-center gap-3">
                    <button onClick={() => oeffne(p.id)} className="tippbar min-h-11 min-w-0 flex-1 truncate text-left text-[15px] text-grau">
                      {p.name}
                    </button>
                    <button onClick={() => speichere(p.id, { ausgeblendet: undefined })} className="tippbar min-h-11 px-2 text-[14px] font-semibold" style={{ color: FARBE }}>
                      Einblenden
                    </button>
                  </li>
                ))}
              </ul>
            </Karte>
          )}
        </>
      )}

      <ImportExport />
    </>
  )
}

function ImportExport() {
  const [meldung, setMeldung] = useState('')
  const datei = useRef<HTMLInputElement>(null)

  /** Erkennt selbst, ob es ein Plan oder ein Backup aus Athlete Reboot ist. */
  async function importiere(text: string) {
    try {
      if (istAthleteBackup(text)) {
        const e = await importiereAthlete(text)
        const teile = [mehrzahl(e.trainings, 'Training', 'Trainings'), mehrzahl(e.einheiten, 'Ausdauer-Einheit', 'Ausdauer-Einheiten'), mehrzahl(e.plaene, 'Plan', 'Pläne')]
        setMeldung(`✅ Übernommen: ${teile.join(', ')}${e.uebersprungen ? ` · ${e.uebersprungen} waren schon da` : ''}`)
      } else {
        const { plaene, trainings } = await importierePlaene(text)
        setMeldung(`✅ Pläne: ${plaene.join(', ')}${trainings ? ` · ${mehrzahl(trainings, 'Training', 'Trainings')} übernommen` : ''}`)
      }
    } catch (e) {
      setMeldung('⚠️ ' + (e as Error).message)
    }
  }
  const exportiere = async (endung: 'csv' | 'json') =>
    setMeldung((await teileDatei(exportDateiname(endung), endung === 'csv' ? await gymCsv() : await gymJson(), endung === 'csv' ? 'text/csv' : 'application/json')) === 'abgebrochen' ? '' : '✅ Exportiert')

  const knopf = 'tippbar flex min-h-12 items-center justify-center gap-1.5 rounded-xl bg-karte2 text-[14px] font-semibold'
  return (
    <Karte titel="Import und Export" akzent={FARBE}>
      <div className="grid grid-cols-2 gap-2">
        <button
          className={knopf}
          onClick={async () => {
            try {
              await importiere((await leseZwischenablage()).text)
            } catch {
              setMeldung('⚠️ Kein Zugriff auf die Zwischenablage.')
            }
          }}
        >
          <ClipboardPaste size={16} /> Plan einfügen
        </button>
        <button className={knopf} onClick={() => datei.current?.click()}>
          <FileUp size={16} /> Datei laden
        </button>
        <button className={knopf} onClick={() => exportiere('csv')}>
          <FileDown size={16} /> CSV
        </button>
        <button className={knopf} onClick={() => exportiere('json')}>
          <FileDown size={16} /> JSON
        </button>
        <button
          className={`${knopf} col-span-2`}
          onClick={async () => {
            await navigator.clipboard.writeText(await gymCsv())
            setMeldung('✅ Kopiert')
          }}
        >
          <ClipboardCopy size={16} /> Für Claude kopieren
        </button>
      </div>
      <p className="mt-3 text-[13px] text-grau">Athlete Reboot umziehen: dort Zahnrad → Backup exportieren, hier „Datei laden“.</p>
      {meldung && (
        <p role="status" className="mt-2 text-[14px]">
          {meldung}
        </p>
      )}
      <input
        ref={datei}
        type="file"
        accept=".json,application/json,text/plain"
        className="hidden"
        onChange={async (e) => {
          const f = e.target.files?.[0]
          if (f) await importiere(await f.text())
          e.target.value = ''
        }}
      />
    </Karte>
  )
}
