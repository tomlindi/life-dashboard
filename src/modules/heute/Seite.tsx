// Startseite "Heute": ein Raster aus 12 Spalten. Am Handy stehen die Karten untereinander (die drei Kacheln nebeneinander),
// am Tablet zu zweit, am PC zu dritt nebeneinander (das Diagramm doppelt so breit). Jede Karte bringt ihre Breite
// selbst mit (SPANNE in karten.ts), damit Karten ohne Inhalt keine Lücke hinterlassen.
// Welche Karten in welcher Reihenfolge erscheinen, stellst du unter Einstellungen → Heute anpassen ein.
import { Fragment, useState, type ReactNode } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { begruessung, langesDatum } from '../../core/datum'
import { db } from '../../core/db'
import { ladeBeispieldaten, loescheBeispieldaten, gibtBeispieldaten } from '../../core/beispieldaten'
import { lesbar } from '../../core/darstellung'
import Seite from '../../core/ui/Seite'
import { LogoZeile } from '../../core/ui/Logo'
import { Aktivitaet, Habits } from './TagesUebersicht'
import SchnellEintrag from './SchnellEintrag'
import Wochenrueckblick from './Wochenrueckblick'
import Kacheln from './Kacheln'
import Kopfleiste from './Kopfleiste'
import EintragSheet from './EintragSheet'
import { BackupHinweis, GeburtstagsHinweis } from './Hinweise'
import { HeuteImKalender } from '../kalender/Widgets'
import { SyncRueckkehr } from '../kalender/SyncKnopf'
import Wertkacheln from './HealthKacheln'
import FaelligeAufgaben from './FaelligeAufgaben'
import NaechsteKlausur from './NaechsteKlausur'
import ErholungKarte from './ErholungKarte'
import GarminWerteKarte from './GarminWerteKarte'
import Morgenbericht from './Morgenbericht'
import RingeKarte from './RingeKarte'
import PulsKarte from './PulsKarte'
import KnieKarte from '../knie/HeuteKarte'
import FokusBanner from '../fokus/Banner'
import HobbyBanner from '../hobbys/Banner'
import { SPANNE, useHeuteKarten, type KartenId } from './karten'

export default function HeuteSeite() {
  // Zeigt entweder "Beispieldaten laden" oder "löschen", je nachdem was gerade da ist.
  const hatDemo = useLiveQuery(gibtBeispieldaten, [])
  const leer = useLiveQuery(async () => (await db.habits.count()) + (await db.workouts.count()) + (await db.stimmung.count()) === 0, [])
  const [karten] = useHeuteKarten()
  const [eintragOffen, setEintragOffen] = useState(false)
  const an = (id: KartenId) => karten.some((k) => k.id === id && k.an)

  /** Was zu jeder Karte gehört. */
  const KARTEN: Record<KartenId, () => ReactNode> = {
    ringe: () => <RingeKarte />,
    morgen: () => <Morgenbericht mitTipp={!an('ringe')} />,
    // Läuft der Fokus-Timer, zeigt ihn schon die Fokus-Kachel. Das Banner nur, wenn die Kacheln aus sind.
    timer: () => (
      <>
        {!an('health') && <FokusBanner />}
        <HobbyBanner />
      </>
    ),
    health: () => <Wertkacheln />,
    erholung: () => <ErholungKarte />,
    garminwerte: () => <GarminWerteKarte />,
    aktivitaet: () => <Aktivitaet />,
    widgets: () => <HeuteImKalender />,
    aufgaben: () => <FaelligeAufgaben />,
    klausur: () => <NaechsteKlausur />,
    habits: () => <Habits />,
    knie: () => <KnieKarte />,
    puls: () => <PulsKarte />,
    hinweise: () => (
      <>
        <GeburtstagsHinweis />
        <BackupHinweis />
      </>
    ),
    schnell: () => <SchnellEintrag />,
    rueckblick: () => (new Date().getDay() === 0 ? <Wochenrueckblick /> : null), // nur sonntags,
    bereiche: () => (
      <div className={SPANNE.voll}>
        <h2 className="mb-3 mt-2 px-1 text-[22px] font-bold">Bereiche</h2>
        <Kacheln />
      </div>
    ),
  }

  return (
    <Seite
      breit
      titel={begruessung()}
      untertitel={langesDatum()}
      oben={<LogoZeile groesse={24} klasse="text-[15px]" />}
      aktionen={<Kopfleiste onEintrag={() => setEintragOffen(true)} />}
    >
      <div className="grid grid-cols-12 gap-3 md:gap-4">
        {/* Zurück aus "Life Sync"? Dann hier importieren */}
        <SyncRueckkehr className={SPANNE.voll} />
        {karten
          .filter((k) => k.an)
          .map((k) => (
            <Fragment key={k.id}>{KARTEN[k.id]()}</Fragment>
          ))}

        {/* Beispieldaten */}
        {(hatDemo || leer) && (
          <button
            onClick={() => (hatDemo ? loescheBeispieldaten() : ladeBeispieldaten())}
            className={`${SPANNE.voll} tippbar mt-2 min-h-12 rounded-2xl bg-karte px-4 text-[15px] font-medium`}
            style={{ color: lesbar('#0a84ff') }}
          >
            {hatDemo ? 'Beispieldaten löschen' : 'Beispieldaten laden'}
          </button>
        )}
      </div>
      <EintragSheet offen={eintragOffen} onZu={() => setEintragOffen(false)} />
    </Seite>
  )
}
