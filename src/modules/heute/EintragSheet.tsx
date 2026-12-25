// Das Fenster "Neuer Eintrag" (Knopf "+" oben auf Heute): schnelle Aufgabe für heute, dazu Abkürzungen
// zum Anlegen von Termin, Notiz, Workout, Ausgabe, Schlaf und Stimmung und ein Glas Wasser mehr.
// Manche Abkürzungen öffnen die Seite mit "?neu=1", dort geht dann direkt das Formular auf (core/adresse.ts).
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { CalendarPlus, Droplet, Dumbbell, Moon, Smile, StickyNote, Wallet, type LucideIcon } from 'lucide-react'
import { db } from '../../core/db'
import { heute } from '../../core/datum'
import { speichereErinnerung } from '../../core/apple'
import { lesbar } from '../../core/darstellung'
import Sheet from '../../core/ui/Sheet'
import { SchnellEingabe } from '../../core/ui/Formular'
import { seiteZu } from '../../core/ui/Dock'
import TerminSheet from '../kalender/TerminSheet'
import { neueNotiz } from '../notizen/notizen'

const BLAU = '#0a84ff'

export default function EintragSheet({ offen, onZu }: { offen: boolean; onZu: () => void }) {
  const navigate = useNavigate()
  const [terminOffen, setTerminOffen] = useState(false)
  const tag = heute()
  const glaeser = useLiveQuery(async () => (await db.wasser.get(tag))?.glaeser ?? 0, [tag]) ?? 0

  /** Seite öffnen und das Fenster schließen. */
  const gehe = (pfad: string) => {
    onZu()
    navigate(pfad)
  }

  async function aufgabe(titel: string) {
    await speichereErinnerung({ titel, faellig: tag })
    onZu()
  }

  async function wasserPlus() {
    const alt = await db.wasser.get(tag)
    await db.wasser.put({ ...alt, datum: tag, glaeser: (alt?.glaeser ?? 0) + 1 })
  }

  const felder: { name: string; icon: LucideIcon; farbe: string; los: () => void }[] = [
    {
      name: 'Termin',
      icon: CalendarPlus,
      farbe: seiteZu('/kalender').farbe,
      los: () => {
        setTerminOffen(true)
        onZu()
      },
    },
    {
      name: 'Notiz',
      icon: StickyNote,
      farbe: seiteZu('/notizen').farbe,
      los: async () => gehe(`/notizen?notiz=${await neueNotiz()}`),
    },
    { name: 'Workout', icon: Dumbbell, farbe: seiteZu('/fitness').farbe, los: () => gehe('/fitness?neu=1') },
    { name: 'Ausgabe', icon: Wallet, farbe: seiteZu('/geld').farbe, los: () => gehe('/geld?neu=1') },
    { name: 'Schlaf', icon: Moon, farbe: seiteZu('/schlaf').farbe, los: () => gehe('/schlaf?neu=1') },
    { name: 'Stimmung', icon: Smile, farbe: seiteZu('/stimmung').farbe, los: () => gehe('/stimmung') },
  ]

  return (
    <>
      <Sheet titel="Neuer Eintrag" offen={offen} onZu={onZu}>
        <SchnellEingabe platzhalter="Aufgabe für heute" farbe={BLAU} onNeu={aufgabe} />

        <div className="mt-4 grid grid-cols-3 gap-2.5">
          {felder.map((f) => (
            <button
              key={f.name}
              type="button"
              onClick={f.los}
              className="tippbar flex min-h-[84px] flex-col items-center justify-center gap-2 rounded-2xl bg-karte2 px-2 text-[14px] font-medium"
            >
              <f.icon size={24} style={{ color: lesbar(f.farbe) }} />
              {f.name}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={wasserPlus}
          className="tippbar mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-karte2 text-[15px] font-medium"
        >
          <Droplet size={18} style={{ color: lesbar('#64d2ff') }} />
          Ein Glas Wasser mehr (heute {glaeser})
        </button>
      </Sheet>

      {/* Außerhalb des Fensters, weil das beim Antippen von "Termin" schließt */}
      <TerminSheet offen={terminOffen} onZu={() => setTerminOffen(false)} tag={tag} />
    </>
  )
}
