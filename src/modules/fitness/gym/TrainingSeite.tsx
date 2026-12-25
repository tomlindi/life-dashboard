// Ein Gym-Training durchführen oder nachträglich bearbeiten.
// Jede Änderung wird sofort gespeichert. Auch wenn iOS die App im Hintergrund schließt, ist nichts verloren.
import { useEffect, useRef, useState, type MouseEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { Check, ChevronLeft, MoreHorizontal, Play, Trophy } from 'lucide-react'
import { db, type EinheitUebung, type GymBewertung, type GymEinheit, type Messung, type Satz, type SatzTyp } from '../../../core/db'
import { neueId } from '../../../core/datum'
import { zahl } from '../../../core/format'
import { useAkzent } from '../../../core/darstellung'
import { erlaubeTon, piep, vibriere } from '../../../core/ton'
import Karte from '../../../core/ui/Karte'
import Sheet from '../../../core/ui/Sheet'
import { uhrText } from '../ausdauer'
import { AUSDAUER, FARBE, GUT, Kennzahlen, MITTEL, WischZeile, useJetzt } from '../Bausteine'
import { arbeitssaetze, neueBestwerte } from '../fortschritt'
import { merkeTab } from '../tabStand'
import UebungWahl from './UebungWahl'
import { beendeTraining, letzteEinheitMit, loescheTraining, messungKurz, satzText, schlageBewertungVor, uebungHinzufuegen, uebungTauschen, volumen, zaehlt, zahlText, zielStand } from './daten'

const PAUSEN = [60, 90, 120, 150, 180, 240]
/** Antippen der Satznummer: normal → W (Aufwärmen) → D (Dropsatz). F (Versagen) kommt durch Wischen. */
const NAECHSTER_TYP: Record<SatzTyp, SatzTyp> = { normal: 'aufwaermen', aufwaermen: 'drop', drop: 'normal', versagen: 'normal' }
const TYP_KUERZEL: Record<SatzTyp, string> = { normal: '', aufwaermen: 'W', drop: 'D', versagen: 'F' }
const TYP_NAME: Record<SatzTyp, string> = { normal: 'normaler Satz', aufwaermen: 'Aufwärmsatz', drop: 'Dropsatz', versagen: 'bis zum Versagen' }
const TYP_FARBE: Record<SatzTyp, string> = { normal: 'var(--color-text)', aufwaermen: 'var(--color-gelb)', drop: '#64d2ff', versagen: '#ff453a' }

/** Ändert ein Training direkt in der Datenbank (immer auf dem neuesten Stand, nichts geht verloren). */
const aendere = (id: string, fn: (e: GymEinheit) => void) => db.gymEinheiten.where('id').equals(id).modify(fn)
/** Ändert eine Übung. Gesucht wird über die ID, nicht die Position, falls sich die Reihenfolge gerade ändert. */
const aendereUebung = (id: string, uebung: string, fn: (u: EinheitUebung, e: GymEinheit) => void) =>
  aendere(id, (e) => {
    const u = e.uebungen.find((x) => x.id === uebung)
    if (u) fn(u, e)
  })
const aendereSatz = (id: string, uebung: string, satz: string, fn: (s: Satz, u: EinheitUebung, e: GymEinheit) => void) =>
  aendereUebung(id, uebung, (u, e) => {
    const s = u.saetze.find((x) => x.id === satz)
    if (s) fn(s, u, e)
  })

/** Startet die Pause nach einem Satz (nach Aufwärmsätzen höchstens 1:00). */
function startePause(e: GymEinheit, u: EinheitUebung, s: Satz) {
  if (e.ende) return
  const sek = s.typ === 'aufwaermen' ? Math.min(60, u.pauseSek) : u.pauseSek
  e.pauseGesamt = sek
  e.pauseEnde = new Date(Date.now() + sek * 1000).toISOString()
}

/** Beendet das Halten: Satz abhaken mit der wirklich gehaltenen Zeit, Pause starten. */
const beendeHalten = (id: string, fertig = true) =>
  aendere(id, (e) => {
    const h = e.halten
    e.halten = undefined
    if (!h || !fertig) return
    for (const u of e.uebungen) {
      const s = u.saetze.find((x) => x.id === h.satzId)
      if (!s) continue
      s.wdh = Math.min(h.sek, Math.max(1, Math.round((Date.now() - h.start) / 1000)))
      s.kg ??= 0
      s.erledigt = true
      startePause(e, u, s)
    }
  })

const leseZahl = (s: string) => {
  const n = parseFloat(s.replace(',', '.'))
  return Number.isFinite(n) && n >= 0 ? n : undefined
}

/** Zahlenfeld, das beim Tippen sofort speichert, ohne dass der Cursor springt. */
function ZahlFeld({ wert, platzhalter, label, onAendern }: { wert?: number; platzhalter?: string; label: string; onAendern: (n?: number) => void }) {
  const [text, setText] = useState(zahlText(wert))
  const fokus = useRef(false)
  // Wert von außen geändert (z. B. "Letztes" übernommen)? Dann anzeigen, aber nicht während man tippt.
  useEffect(() => {
    if (!fokus.current) setText(zahlText(wert))
  }, [wert])
  return (
    <input
      value={text}
      inputMode="decimal"
      placeholder={platzhalter}
      aria-label={label}
      onFocus={(e) => {
        fokus.current = true
        e.target.select()
      }}
      onBlur={() => {
        fokus.current = false
        setText(zahlText(wert))
      }}
      onChange={(e) => {
        setText(e.target.value)
        onAendern(leseZahl(e.target.value))
      }}
      className="h-11 w-full min-w-0 rounded-xl bg-mulde text-center font-semibold outline-none placeholder:font-normal placeholder:text-grau"
    />
  )
}

/** Feste Kopfleiste: Name, laufende Uhr, Beenden, darunter die Pause, das Halten oder der Stand. */
function Kopfleiste({ einheit, onBeenden }: { einheit: GymEinheit; onBeenden: () => void }) {
  const jetzt = useJetzt()
  const { id, halten, pauseEnde } = einheit
  const saetze = einheit.uebungen.flatMap((u) => u.saetze)
  const gepiept = useRef('')
  const haltRest = halten ? (halten.start + halten.sek * 1000 - jetzt) / 1000 : 0
  const pauseRest = pauseEnde ? (Date.parse(pauseEnde) - jetzt) / 1000 : 0

  useEffect(() => {
    if (halten && haltRest <= 0) {
      void beendeHalten(id)
      if (gepiept.current !== halten.satzId + halten.start) piep()
      gepiept.current = halten.satzId + halten.start
    } else if (pauseEnde && pauseRest <= 0) {
      // Nur piepen, wenn die Pause gerade erst um ist (nicht beim Öffnen Stunden später)
      if (gepiept.current !== pauseEnde && pauseRest > -5) {
        piep()
        vibriere()
      }
      gepiept.current = pauseEnde
      if (pauseRest < -4) void aendere(id, (e) => void (e.pauseEnde = undefined))
    }
  }, [halten, haltRest, pauseEnde, pauseRest, id])

  const knopf = 'tippbar relative min-h-11 rounded-xl bg-mulde px-3 text-[14px] font-semibold'
  const balken = halten
    ? { farbe: AUSDAUER, rest: haltRest, gesamt: halten.sek, titel: 'Halten' }
    : pauseEnde
      ? { farbe: pauseRest > 0 ? MITTEL : GUT, rest: pauseRest, gesamt: einheit.pauseGesamt ?? 120, titel: pauseRest > 0 ? 'Pause' : 'Weiter geht’s' }
      : null

  return (
    <header className="sticky top-2 z-20 mb-3 overflow-hidden rounded-3xl" style={{ background: 'var(--color-hinweis)', boxShadow: 'var(--schatten-glas)' }}>
      <div className="flex items-center gap-3 p-4">
        <Link to="/fitness" className="tippbar -ml-2 flex h-11 w-8 items-center justify-center" aria-label="Zurück zu Fitness">
          <ChevronLeft size={24} />
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-[19px] font-bold">{einheit.name}</h1>
          <p className="text-[13px] tabular-nums text-grau">{uhrText(Math.floor((jetzt - Date.parse(einheit.start)) / 1000))}</p>
        </div>
        <button onClick={onBeenden} className="tippbar min-h-11 rounded-xl px-4 text-[15px] font-semibold text-black" style={{ background: FARBE }}>
          Beenden
        </button>
      </div>
      {/* Immer gleich hoch, damit die Sätze darunter nicht verrutschen, wenn eine Pause anfängt oder endet */}
      {balken ? (
        <div className="relative flex h-14 items-center gap-2 px-4 py-1.5" style={{ background: `color-mix(in srgb, ${balken.farbe} 22%, transparent)` }}>
          <div className="absolute inset-0 origin-left" style={{ background: `color-mix(in srgb, ${balken.farbe} 30%, transparent)`, transform: `scaleX(${Math.min(1, Math.max(0, 1 - balken.rest / balken.gesamt))})` }} />
          <span className="relative text-[14px]">{balken.titel}</span>
          <span role="timer" className="relative flex-1 text-[22px] font-bold tabular-nums">
            {balken.rest > 0 && uhrText(Math.ceil(balken.rest))}
          </span>
          {halten ? (
            <>
              <button className={knopf} onClick={() => beendeHalten(id, false)}>
                Abbrechen
              </button>
              <button className={knopf} onClick={() => beendeHalten(id)}>
                Fertig
              </button>
            </>
          ) : (
            <>
              {pauseRest > 0 && (
                <button
                  className={knopf}
                  onClick={() =>
                    aendere(id, (e) => {
                      if (!e.pauseEnde) return
                      e.pauseEnde = new Date(Date.parse(e.pauseEnde) + 15000).toISOString()
                      e.pauseGesamt = (e.pauseGesamt ?? 120) + 15
                    })
                  }
                >
                  +15 s
                </button>
              )}
              <button className={knopf} onClick={() => aendere(id, (e) => void (e.pauseEnde = undefined))}>
                {pauseRest > 0 ? 'Überspringen' : 'OK'}
              </button>
            </>
          )}
        </div>
      ) : (
        <div className="flex h-14 items-center border-t border-linie px-4 text-[14px] tabular-nums text-grau">
          {saetze.filter((x) => x.erledigt).length} von {saetze.length} Sätzen
        </div>
      )}
    </header>
  )
}

function SatzZeile({ einheit, u, s, nr, vorher }: { einheit: GymEinheit; u: EinheitUebung; s: Satz; nr: string; vorher?: Satz }) {
  const satz = (fn: (s: Satz, u: EinheitUebung, e: GymEinheit) => void) => aendereSatz(einheit.id, u.id, s.id, fn)
  const countdown = u.messung === 'zeit' && !s.erledigt && !einheit.ende
  const zielVon = u.ziel?.match(/\d+/)?.[0]

  /** Leere Felder mit "Letztes" bzw. dem Ziel füllen. Ohne Gewicht = Körpergewicht. */
  const fuelle = (x: Satz) => {
    x.kg ??= vorher?.kg ?? 0
    x.wdh ??= vorher?.wdh ?? (Number(zielVon) || undefined)
  }
  /** Ohne Wiederholungen zählt der Satz nirgends mit: dann erst das Feld ausfüllen lassen. */
  const ohneWdh = s.wdh === undefined && vorher?.wdh === undefined && !Number(zielVon)
  function abhaken(e: MouseEvent<HTMLButtonElement>) {
    erlaubeTon()
    if (!s.erledigt && ohneWdh) return e.currentTarget.parentElement?.querySelectorAll('input')[1]?.focus()
    void satz((x, ux, e) => {
      x.erledigt = !x.erledigt
      if (!x.erledigt) {
        if (x.typ === 'versagen') x.typ = 'normal'
        return
      }
      fuelle(x)
      startePause(e, ux, x)
    })
  }
  function halte() {
    erlaubeTon()
    void satz((x, _u, e) => {
      e.pauseEnde = undefined
      x.wdh ??= vorher?.wdh ?? (Number(zielVon) || 30)
      e.halten = { satzId: x.id, start: Date.now(), sek: Math.max(1, x.wdh) }
    })
  }

  return (
    <WischZeile
      rechtsText="Versagen"
      onRechts={() =>
        satz((x, ux, e) => {
          if (x.typ === 'versagen') {
            x.typ = 'normal'
            return
          }
          x.typ = 'versagen'
          if (x.erledigt) return
          fuelle(x)
          x.erledigt = true
          startePause(e, ux, x)
        })
      }
      onLoeschen={() =>
        aendereUebung(einheit.id, u.id, (x, e) => {
          x.saetze = x.saetze.filter((y) => y.id !== s.id)
          if (e.halten?.satzId === s.id) e.halten = undefined
        })
      }
    >
      <div className="grid min-h-[52px] grid-cols-[40px_1fr_64px_60px_44px] items-center gap-2 text-center">
        <button
          onClick={() => satz((x) => void (x.typ = NAECHSTER_TYP[x.typ]))}
          aria-label={`Satz ${nr}, ${TYP_NAME[s.typ]}. Antippen ändert die Art.`}
          className="tippbar h-11 rounded-xl bg-karte2 text-[15px] font-bold"
          style={{ color: TYP_FARBE[s.typ] }}
        >
          {TYP_KUERZEL[s.typ] || nr}
        </button>
        {/* Antippen übernimmt die Werte vom letzten Mal */}
        <button onClick={() => vorher && satz((x) => void Object.assign(x, { kg: vorher.kg, wdh: vorher.wdh }))} className="tippbar h-11 truncate text-[13px] tabular-nums text-grau">
          {satzText(vorher, u.messung).replace(' kg', '')}
        </button>
        <ZahlFeld label="Kilogramm" wert={s.kg} platzhalter={zahlText(vorher?.kg)} onAendern={(kg) => satz((x) => void (x.kg = kg))} />
        <ZahlFeld
          label={messungKurz(u.messung)}
          wert={s.wdh}
          platzhalter={vorher?.wdh?.toString() ?? zielVon}
          onAendern={(n) => satz((x) => void (x.wdh = n === undefined ? undefined : Math.round(n)))}
        />
        <button
          onClick={countdown ? halte : abhaken}
          aria-label={countdown ? 'Countdown starten' : s.erledigt ? 'Satz als offen markieren' : 'Satz abhaken'}
          className="tippbar flex h-11 w-11 items-center justify-center rounded-xl"
          style={{ background: s.erledigt ? GUT : countdown ? AUSDAUER : 'var(--color-leer)', color: s.erledigt ? '#000' : countdown ? '#fff' : 'var(--color-grau)' }}
        >
          {countdown ? <Play size={18} /> : <Check size={20} strokeWidth={3} />}
        </button>
      </div>
    </WischZeile>
  )
}

function UebungKarte({ einheit, u, index, name, alle, onTauschen }: { einheit: GymEinheit; u: EinheitUebung; index: number; name: string; alle: GymEinheit[]; onTauschen: () => void }) {
  const [menue, setMenue] = useState(false)
  const id = einheit.id
  const letzte = letzteEinheitMit(alle, u.uebungId, einheit.start)?.uebung
  const arbeit = letzte?.saetze.filter(zaehlt) ?? []
  const warm = letzte?.saetze.filter((s) => s.typ === 'aufwaermen' && s.erledigt) ?? []
  let nr = 0
  let warmNr = 0

  const verschiebe = (um: number) =>
    aendere(id, (e) => {
      const i = e.uebungen.findIndex((x) => x.id === u.id)
      if (i >= 0 && e.uebungen[i + um]) e.uebungen.splice(i + um, 0, e.uebungen.splice(i, 1)[0])
    })
  const neuerSatz = (typ: 'normal' | 'aufwaermen') =>
    aendereUebung(id, u.id, (x) => {
      const gleiche = x.saetze.filter((s) => (s.typ === 'aufwaermen') === (typ === 'aufwaermen'))
      const vorbild = gleiche[gleiche.length - 1] ?? (typ === 'aufwaermen' ? warm[0] : arbeit[0])
      const satz: Satz = { id: neueId(), kg: vorbild?.kg, wdh: vorbild?.wdh, typ, erledigt: false }
      const erster = x.saetze.findIndex((s) => s.typ !== 'aufwaermen')
      if (typ === 'aufwaermen' && erster >= 0) x.saetze.splice(erster, 0, satz) // Aufwärmsätze stehen vorn
      else x.saetze.push(satz)
    })
  const knopf = 'tippbar min-h-11 rounded-xl bg-karte2 text-[14px] font-semibold disabled:opacity-30'

  return (
    <Karte>
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <h2 className="text-[17px] font-semibold">{name}</h2>
          <p className="text-[13px] text-grau">
            {u.ziel && `Ziel ${u.ziel}${u.messung ? ` ${messungKurz(u.messung)}` : ''} · `}Pause {uhrText(u.pauseSek)}
          </p>
          {u.notiz && !menue && <p className="text-[13px] text-grau">{u.notiz}</p>}
        </div>
        {zielStand(u) === 'geschafft' && <span className="mt-1 shrink-0 rounded-full bg-[#30d158] px-2.5 py-1 text-[12px] font-semibold text-black">Ziel geschafft</span>}
        <button onClick={() => setMenue(!menue)} aria-expanded={menue} aria-label={`Optionen für ${name}`} className="tippbar -mr-2 -mt-1 flex h-11 w-11 shrink-0 items-center justify-center">
          <MoreHorizontal size={20} />
        </button>
      </div>

      {menue && (
        <div className="my-2 grid grid-cols-2 gap-2">
          <button className={knopf} disabled={index === 0} onClick={() => verschiebe(-1)}>
            Nach oben
          </button>
          <button className={knopf} disabled={index === einheit.uebungen.length - 1} onClick={() => verschiebe(1)}>
            Nach unten
          </button>
          <button className={knopf} onClick={() => aendereUebung(id, u.id, (x) => void (x.pauseSek = PAUSEN[(PAUSEN.indexOf(x.pauseSek) + 1) % PAUSEN.length]))}>
            Pause {uhrText(u.pauseSek)}
          </button>
          {!einheit.ende && (
            <button
              className={knopf}
              onClick={() => {
                setMenue(false)
                onTauschen()
              }}
            >
              Tauschen
            </button>
          )}
          <button
            className={`${knopf} text-[#ff453a]`}
            onClick={() => confirm(`${name} aus dem Training entfernen?`) && aendere(id, (e) => {
              if (u.saetze.some((s) => s.id === e.halten?.satzId)) e.halten = undefined
              e.uebungen = e.uebungen.filter((x) => x.id !== u.id)
            })}
          >
            Entfernen
          </button>
          <input
            defaultValue={u.notiz ?? ''}
            onBlur={(e) => aendereUebung(id, u.id, (x) => void (x.notiz = e.target.value.trim() || undefined))}
            placeholder="Notiz, z. B. Sitzhöhe 4"
            className="col-span-2 h-11 rounded-xl bg-mulde px-3 outline-none placeholder:text-grau"
          />
        </div>
      )}

      <div className="mt-1 grid grid-cols-[40px_1fr_64px_60px_44px] gap-2 text-center text-[12px] text-grau">
        <span>Satz</span>
        <span>Letztes</span>
        <span>kg</span>
        <span>{messungKurz(u.messung)}</span>
      </div>
      {u.saetze.map((s) => {
        const aufwaermen = s.typ === 'aufwaermen'
        const vorher = aufwaermen ? warm[warmNr++] : arbeit[nr++]
        return <SatzZeile key={s.id} einheit={einheit} u={u} s={s} nr={aufwaermen ? 'W' : String(nr)} vorher={vorher} />
      })}
      <div className="flex justify-between">
        <button onClick={() => neuerSatz('normal')} className="tippbar min-h-11 pr-4 text-[15px] font-semibold" style={{ color: FARBE }}>
          + Satz
        </button>
        <button onClick={() => neuerSatz('aufwaermen')} className="tippbar min-h-11 pl-4 text-[15px] font-semibold text-gelb">
          + Aufwärmsatz
        </button>
      </div>
    </Karte>
  )
}

function BewertungWahl({ wert, onWahl }: { wert?: GymBewertung; onWahl: (b: GymBewertung) => void }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      {([['gut', 'Gut', GUT], ['mittel', 'Nicht so gut', MITTEL]] as const).map(([b, text, farbe]) => (
        <button key={b} onClick={() => onWahl(b)} aria-pressed={wert === b} className="tippbar min-h-12 rounded-2xl bg-karte2 text-[15px] font-semibold" style={wert === b ? { background: farbe, color: '#000' } : undefined}>
          {text}
        </button>
      ))}
    </div>
  )
}

function Bestwerte({ liste, name }: { liste: { uebungId: string; satz: Satz; messung?: Messung }[]; name: (id: string) => string }) {
  if (!liste.length) return null
  return (
    <div>
      <p className="mb-1 text-[13px] text-grau">Neue Bestwerte</p>
      {liste.map((b) => (
        <p key={b.uebungId} className="flex min-h-9 items-center gap-2 text-[15px]">
          <Trophy size={16} color="var(--color-gelb)" />
          <span className="min-w-0 flex-1">{name(b.uebungId)}</span>
          <b className="text-gelb">{satzText(b.satz, b.messung)}</b>
        </p>
      ))}
    </div>
  )
}

export default function TrainingSeite() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  // undefined = lädt noch, null = gibt es nicht
  const einheit = useLiveQuery(async () => (await db.gymEinheiten.get(id)) ?? null, [id])
  const alle = useLiveQuery(() => db.gymEinheiten.toArray(), []) ?? []
  const uebungen = useLiveQuery(() => db.uebungen.toArray(), []) ?? []
  const [wahl, setWahl] = useState<{ tausche?: string } | null>(null)
  const [ende, setEnde] = useState<{ dauer: number; bewertung?: GymBewertung } | null>(null)
  useAkzent(FARBE)

  if (einheit === undefined) return null
  if (einheit === null) {
    return (
      <div className="p-6 text-center text-grau">
        Training nicht gefunden. <Link to="/fitness" className="text-[#ff375f]">Zurück</Link>
      </div>
    )
  }

  const laeuft = !einheit.ende
  const name = (uebungId: string) => uebungen.find((u) => u.id === uebungId)?.name ?? 'Übung'
  const bestwerte = neueBestwerte(einheit, alle)
  const saetze = arbeitssaetze(einheit)
  const kennzahlen = (minuten: number) => (
    <Kennzahlen
      werte={[
        { wert: `${minuten} Min`, label: 'Dauer' },
        { wert: String(saetze), label: 'Sätze' },
        { wert: `${zahl(volumen(einheit), 0)} kg`, label: 'Volumen' },
      ]}
    />
  )
  const offen = einheit.uebungen.reduce((n, u) => n + u.saetze.filter((s) => !s.erledigt).length, 0)
  const irgendwas = einheit.uebungen.some((u) => u.saetze.some((s) => s.erledigt))

  return (
    <div className="mx-auto w-full max-w-3xl px-4 pb-8 pt-2">
      {laeuft ? (
        <Kopfleiste einheit={einheit} onBeenden={() => setEnde({ dauer: Math.round((Date.now() - Date.parse(einheit.start)) / 60000), bewertung: schlageBewertungVor(einheit) })} />
      ) : (
        <>
          <Link to="/fitness" className="tippbar mb-2 inline-flex min-h-10 items-center text-[17px]" style={{ color: FARBE }}>
            <ChevronLeft size={22} /> Fitness
          </Link>
          <input
            defaultValue={einheit.name}
            aria-label="Name"
            onBlur={(e) => aendere(id, (x) => void (x.name = e.target.value.trim() || x.name))}
            className="w-full bg-transparent font-bold outline-none"
            style={{ fontSize: 28 }}
          />
          <p className="mb-3 text-[15px] text-grau">{new Date(einheit.start).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
          <Karte className="mb-3">
            <div className="flex flex-col gap-4">
              {kennzahlen(Math.round((Date.parse(einheit.ende!) - Date.parse(einheit.start)) / 60000))}
              <BewertungWahl wert={einheit.bewertung} onWahl={(b) => aendere(id, (e) => void (e.bewertung = b))} />
              <Bestwerte liste={bestwerte} name={name} />
            </div>
          </Karte>
        </>
      )}

      <div className="flex flex-col gap-3">
        {einheit.uebungen.map((u, i) => (
          <UebungKarte key={u.id} einheit={einheit} u={u} index={i} name={name(u.uebungId)} alle={alle} onTauschen={() => setWahl({ tausche: u.id })} />
        ))}
        <button onClick={() => setWahl({})} className="tippbar min-h-12 rounded-2xl bg-karte text-[16px] font-semibold" style={{ color: FARBE }}>
          + Übung hinzufügen
        </button>
        <textarea
          defaultValue={einheit.notiz ?? ''}
          onBlur={(e) => aendere(id, (x) => void (x.notiz = e.target.value.trim() || undefined))}
          placeholder="Notiz zum Training"
          rows={2}
          className="w-full resize-none rounded-2xl bg-karte p-3 outline-none placeholder:text-grau"
        />
        {!laeuft && (
          <button
            onClick={async () => {
              if (!confirm('Dieses Training endgültig löschen?')) return
              await loescheTraining(id)
              navigate('/fitness', { replace: true })
            }}
            className="tippbar min-h-12 rounded-2xl bg-karte text-[15px] text-[#ff453a]"
          >
            Training löschen
          </button>
        )}
      </div>

      <UebungWahl offen={!!wahl} onZu={() => setWahl(null)} onWahl={(uebungId) => (wahl?.tausche ? uebungTauschen(id, wahl.tausche, uebungId) : uebungHinzufuegen(id, uebungId))} />

      <Sheet titel="Training beenden" offen={!!ende && laeuft} onZu={() => setEnde(null)}>
        <div className="flex flex-col gap-4">
          {kennzahlen(ende?.dauer ?? 0)}
          {irgendwas ? (
            <>
              <div>
                <p className="mb-2 text-[13px] text-grau">Wie war’s?</p>
                <BewertungWahl wert={ende?.bewertung} onWahl={(bewertung) => setEnde((e) => e && { ...e, bewertung })} />
              </div>
              <Bestwerte liste={bestwerte} name={name} />
              {offen > 0 && <p className="text-[13px] text-grau">{offen === 1 ? '1 offener Satz fällt weg.' : `${offen} offene Sätze fallen weg.`}</p>}
              <button
                onClick={async () => {
                  merkeTab('verlauf')
                  await beendeTraining(id, ende?.bewertung)
                  navigate('/fitness', { replace: true })
                }}
                className="tippbar min-h-14 rounded-2xl text-[17px] font-semibold text-black"
                style={{ background: FARBE }}
              >
                Training speichern
              </button>
            </>
          ) : (
            <p className="text-center text-[15px] text-grau">Noch kein Satz abgehakt.</p>
          )}
          <button
            onClick={async () => {
              if (irgendwas && !confirm('Training verwerfen? Alle Sätze gehen verloren.')) return
              await loescheTraining(id)
              navigate('/fitness', { replace: true })
            }}
            className="tippbar min-h-12 rounded-2xl bg-karte2 text-[15px] text-[#ff453a]"
          >
            Training verwerfen
          </button>
        </div>
      </Sheet>
    </div>
  )
}
