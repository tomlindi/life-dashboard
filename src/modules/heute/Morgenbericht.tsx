// Karte "Morgenbericht" ganz oben auf Heute: letzte Nacht, Erholung, Termine, Aufgaben und ein Tipp.
// Abends zusätzlich die empfohlene Schlafenszeit. Zeilen ohne Daten fallen weg.
import { useLiveQuery } from 'dexie-react-hooks'
import { Link } from 'react-router-dom'
import { BatteryCharging, BedDouble, CalendarDays, ChevronRight, Lightbulb, ListTodo, Moon, type LucideIcon } from 'lucide-react'
import { db } from '../../core/db'
import { heute, tagPlus, uhrzeit } from '../../core/datum'
import { minutenText } from '../../core/format'
import { useEinstellung } from '../../core/einstellungen'
import { erholungText } from '../../core/erholung'
import { indexFarbe } from '../../core/health'
import { useHealthNaechte } from '../../core/healthDaten'
import { schlafenszeit, type FreieZeit } from '../../core/schlafenszeit'
import Karte from '../../core/ui/Karte'
import { useKalenderFarben } from '../kalender/farben'
import { ganztaegigAm, liegtAm } from '../kalender/mehrtaegig'
import { GarminStatus } from '../mehr/Garmin'
import { useErholungHeute } from './erholungDaten'
import { SPANNE } from './karten'

const BLAU = '#0a84ff'

/** Eine Zeile: Symbol, kleine Überschrift, Inhalt. Mit `zu` führt ein Tipp darauf zur passenden Seite. */
function Zeile({ symbol: Symbol, farbe, titel, wert, info, zu }: { symbol: LucideIcon; farbe: string; titel: string; wert: string; info?: string; zu?: string }) {
  const inhalt = (
    <>
      <Symbol size={20} color={farbe} className="shrink-0" />
      <span className="min-w-0 flex-1">
        <span className="block text-[12px] leading-tight text-grau">{titel}</span>
        <span className="block text-[15px] font-semibold leading-snug">{wert}</span>
        {info && <span className="block truncate text-[13px] leading-snug text-grau">{info}</span>}
      </span>
      {zu && <ChevronRight size={16} className="shrink-0 text-grau" />}
    </>
  )
  const klasse = 'flex min-h-[52px] items-center gap-3 py-2'
  return zu ? (
    <Link to={zu} className={`tippbar ${klasse}`}>
      {inhalt}
    </Link>
  ) : (
    <div className={klasse}>{inhalt}</div>
  )
}

/** Der Tipp für heute, orange bei einer Warnung. Steht in „Dein Tag“, ohne diese Karte im Morgenbericht. */
export function Tipp({ text, warnung }: { text: string; warnung: boolean }) {
  return (
    <div className="mt-3 flex gap-3 rounded-2xl bg-karte2 p-3">
      <Lightbulb size={20} color={warnung ? '#ff9f0a' : '#ffd60a'} className="shrink-0" />
      <p className="min-w-0 text-[14px] leading-snug">
        <span className="block text-[12px] text-grau">Tipp für heute</span>
        {text}
      </p>
    </div>
  )
}

export default function Morgenbericht({ mitTipp }: { mitTipp: boolean }) {
  const h = heute()
  const stunde = new Date().getHours()
  const titel = stunde < 11 ? 'Dein Morgen' : stunde < 18 ? 'Dein Tag' : 'Dein Abend'

  const [ziel] = useEinstellung<number>('schlafZiel', 8)
  const [weckzeiten] = useEinstellung('weckzeiten', { schule: '06:30', frei: '09:00' })
  const [freieZeiten] = useEinstellung<FreieZeit[]>('freieZeiten', [])
  const { sichtbar } = useKalenderFarben()
  const naechte = useHealthNaechte(60)
  const schlaf = useLiveQuery(() => db.schlaf.get(h), [h])
  const { erholung, warnung, tipp } = useErholungHeute()
  // Ein Jahr zurück, damit auch mehrtägige Termine von früher mitzählen
  const termine = useLiveQuery(() => db.termine.where('start').below(new Date(`${tagPlus(h, 1)}T00:00:00`).toISOString()).and((t) => liegtAm(t, h)).sortBy('start'), [h]) ?? []
  const aufgaben = useLiveQuery(() => db.aufgaben.filter((a) => !a.erledigt && !!a.faellig && a.faellig <= h).toArray(), [h]) ?? []

  // ---- Letzte Nacht ----
  const nacht = naechte.find((n) => n.datum === h)
  const schlafMin = schlaf ? Math.round(schlaf.stunden * 60) : nacht?.schlafMin
  const von = schlaf?.einschlafen || nacht?.einschlafen
  const bis = schlaf?.aufwachen || nacht?.aufwachen
  const schlafInfo = [von && bis ? `${uhrzeit(von)} – ${uhrzeit(bis)} Uhr` : '', schlaf?.garminScore ? `Schlafwert ${schlaf.garminScore}` : ''].filter(Boolean).join(' · ')

  // ---- Termine heute: als Nächstes der erste, der noch nicht angefangen hat ----
  const heutige = termine.filter((t) => sichtbar(t.kalender))
  const jetzt = new Date().toISOString()
  const naechster = heutige.find((t) => !ganztaegigAm(t, h) && t.start >= jetzt)
  const laufend = heutige.find((t) => !ganztaegigAm(t, h) && t.start < jetzt && (t.ende ?? '') > jetzt)
  const ganztags = heutige.find((t) => ganztaegigAm(t, h))
  const terminInfo = naechster
    ? `${uhrzeit(naechster.start)} Uhr · ${naechster.titel}`
    : laufend
      ? `Jetzt: ${laufend.titel}`
      : ganztags
        ? `Ganztägig: ${ganztags.titel}`
        : 'Alle Termine sind vorbei'

  const ueberfaellig = aufgaben.filter((a) => a.faellig! < h).length

  const hatZeilen = schlafMin !== undefined || !!erholung || heutige.length > 0 || aufgaben.length > 0 || stunde >= 18
  if (!hatZeilen && !(mitTipp && tipp)) return null // sonst stünde da nur die Überschrift

  return (
    <Karte className={SPANNE.breit} titel={titel} akzent={BLAU}>
      <div className="grid grid-cols-1 divide-y divide-linie md:grid-cols-2 md:gap-x-6 md:divide-y-0">
        {schlafMin !== undefined && <Zeile symbol={BedDouble} farbe="#5e5ce6" titel="Schlaf letzte Nacht" wert={minutenText(schlafMin)} info={schlafInfo || undefined} zu="/schlaf" />}
        {erholung && (
          <Zeile symbol={BatteryCharging} farbe={indexFarbe(erholung.wert)} titel="Erholung" wert={`${erholung.wert} von 100 · ${erholungText(erholung.wert)}`} />
        )}
        {heutige.length > 0 && (
          <Zeile symbol={CalendarDays} farbe="#ff453a" titel="Termine heute" wert={`${heutige.length} ${heutige.length === 1 ? 'Termin' : 'Termine'}`} info={terminInfo} zu="/kalender" />
        )}
        {aufgaben.length > 0 && (
          <Zeile
            symbol={ListTodo}
            farbe={BLAU}
            titel="Aufgaben"
            wert={`${aufgaben.length} ${aufgaben.length === 1 ? 'Aufgabe' : 'Aufgaben'} fällig`}
            info={ueberfaellig ? `davon ${ueberfaellig} überfällig` : undefined}
            zu="/erinnerungen"
          />
        )}
        {stunde >= 18 && <Zeile symbol={Moon} farbe="#bf5af2" titel="Schlafenszeit heute" wert={`${schlafenszeit(h, weckzeiten, ziel, freieZeiten).uhr} Uhr`} zu="/schlaf" />}
      </div>

      {mitTipp && tipp && <Tipp text={tipp} warnung={!!warnung} />}
      <GarminStatus klasse="mt-2 px-1" />
    </Karte>
  )
}
