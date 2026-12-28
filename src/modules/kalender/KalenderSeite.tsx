// Kalender in drei Ebenen wie in der Kalender-App vom iPhone: Jahr → Monat → Tag. Oben links geht es eine Ebene zurück.
//   • Monat: Kompakt, Gestapelt, Details (zum Durchscrollen) oder Liste (Monat oben, Tag darunter)
//   • Tag: ein Tag, mehrere Tage (Handy 2, PC 7) oder Liste
// Die Adresse /kalender?tag=JJJJ-MM-TT öffnet direkt einen Tag (Suche, Karte auf Heute).
import { useEffect, useLayoutEffect, useMemo, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { CalendarDays, ChevronLeft, ChevronRight, Plus, Search, X } from 'lucide-react'
import { useAkzent } from '../../core/darstellung'
import { heute, langesDatum, tagPlus } from '../../core/datum'
import { db, type Termin } from '../../core/db'
import { useEinstellung } from '../../core/einstellungen'
import { ruhig, uebergang } from '../../core/ui/bewegung'
import Blaettern from '../../core/ui/Blaettern'
import AnsichtWahl, { ZEICHEN, type MonatsWahl, type TagesWahl } from './AnsichtWahl'
import { ROT, useKalenderFarben } from './farben'
import JahresAnsicht from './JahresAnsicht'
import KalenderAuswahl from './KalenderAuswahl'
import ListenAnsicht, { TerminZeile } from './ListenAnsicht'
import { ganztaegigAm, tageDesTermins } from './mehrtaegig'
import MonatsAnsicht, { Streifen, WochenLinie, Wochentage } from './MonatsAnsicht'
import { amTag, monatPlus, monatVon, monatsId, wocheMit, wochenImMonat, type Monat } from './raster'
import TagesAnsicht, { Ganztags, Spaltenkopf } from './TagesAnsicht'
import TerminDetail from './TerminDetail'
import TerminSheet from './TerminSheet'

type Ebene = 'jahr' | 'monat' | 'tag'
const monatsName = (m: Monat) => new Date(m.jahr, m.monat, 1).toLocaleDateString('de-DE', { month: 'long' })

// ---------- Übergänge zwischen den Ebenen ----------

const im = (auswahl: string) => document.querySelector<HTMLElement>(`main ${auswahl}`)
const FEST: () => [Element | null, string][] = () => [
  [document.querySelector('main'), 'inhalt'],
  [im('[data-kopf]'), 'kopf'],
  [document.querySelector('[data-pillen]'), 'pillen'],
  [document.querySelector('#root nav.fixed'), 'leiste'],
]

/** Jahr <-> Monat: der kleine Monat wächst genau auf den großen (oder umgekehrt), beide Bilder liegen dabei immer deckungsgleich. */
function zoom(id: string, rein: boolean, wechsel: () => void) {
  const rahmen = document.querySelector('main')!.getBoundingClientRect()
  const suche = () => (im(`[data-klein="${id}"]`) ?? im(`[data-monat="${id}"]`))?.getBoundingClientRect()
  const vorher = suche()
  uebergang(wechsel, FEST, (bild) => {
    const nachher = suche()
    const [klein, gross] = rein ? [vorher, nachher] : [nachher, vorher]
    if (!klein || !gross) return
    const s = gross.width / klein.width
    const x = gross.left - rahmen.left - s * (klein.left - rahmen.left)
    const y = gross.top - rahmen.top - s * (klein.top - rahmen.top)
    const jahr = ['none', `translate(${x}px, ${y}px) scale(${s})`].map((transform) => ({ transform: transform === 'none' ? 'translate(0px, 0px) scale(1)' : transform }))
    const monat = [{ transform: `translate(${-x / s}px, ${-y / s}px) scale(${1 / s})` }, { transform: 'translate(0px, 0px) scale(1)' }]
    const [alt, neu] = rein ? [jahr, monat] : [monat.reverse(), jahr.reverse()]
    bild('old', 'inhalt', alt)
    bild('new', 'inhalt', neu)
    bild('old', 'inhalt', [{ opacity: 1 }, { opacity: 0 }], { duration: 120, easing: 'ease-out' })
    bild('new', 'inhalt', [{ opacity: 0 }, { opacity: 1 }], { duration: 170, delay: 60, easing: 'ease-out' })
  })
}

/** Monat <-> Tag: die Zahlen der Woche wandern in die Wochenleiste, der Rest kommt von unten bzw. geht dorthin. */
function zahlenWandern(tag: string, rein: boolean, wechsel: () => void) {
  const woche = wocheMit(tag)
  uebergang(
    wechsel,
    () => [...FEST(), ...woche.map((t, i): [Element | null, string] => [im(`[data-zahl="${t}"]`), `zahl${i}`])],
    (bild) => {
      const [unten, da] = [{ transform: 'translateY(90px)' }, { transform: 'translateY(0)' }]
      if (rein) bild('new', 'inhalt', [unten, da])
      else bild('old', 'inhalt', [da, unten])
      bild('old', 'inhalt', [{ opacity: 1 }, { opacity: 0 }], { duration: 160, easing: 'ease-out' })
      bild('new', 'inhalt', [{ opacity: 0 }, { opacity: 1 }], { duration: 300, easing: 'ease-out' })
    },
  )
}

/** Breit genug für eine ganze Woche? (wie Tailwinds "md") */
function useBreit() {
  const frage = '(min-width: 768px)'
  const [breit, setBreit] = useState(() => matchMedia(frage).matches)
  useEffect(() => {
    const m = matchMedia(frage)
    const neu = () => setBreit(m.matches)
    m.addEventListener('change', neu)
    return () => m.removeEventListener('change', neu)
  }, [])
  return breit
}

export default function KalenderSeite() {
  useAkzent(ROT)
  // Schlichter Grund ohne Schein, solange der Kalender offen ist (index.css)
  useLayoutEffect(() => {
    document.documentElement.toggleAttribute('data-flach', true)
    return () => void document.documentElement.toggleAttribute('data-flach', false)
  }, [])
  const [parameter, setParameter] = useSearchParams()
  const vonAussen = parameter.get('tag')
  const startTag = vonAussen && /^\d{4}-\d{2}-\d{2}$/.test(vonAussen) ? vonAussen : null
  const [ebene, setEbene] = useState<Ebene>(startTag ? 'tag' : 'monat')
  const [tag, setTag] = useState(startTag ?? heute())
  const [monat, setMonat] = useState<Monat>(() => monatVon(startTag ?? heute())) // gerade sichtbar
  const [ziel, setZiel] = useState<{ tag: string; nr: number; weich?: boolean }>({ tag: startTag ?? heute(), nr: 0 }) // dorthin scrollt die Monatsansicht
  const [monatsWahl, setMonatsWahl] = useEinstellung<MonatsWahl>('kalenderMonat', 'details')
  const [tagesWahl, setTagesWahl] = useEinstellung<TagesWahl>('kalenderTag', 'tag')
  const [detail, setDetail] = useState<Termin | null>(null)
  const [sheet, setSheet] = useState<{ termin?: Termin; tag: string; minute?: number } | null>(null)
  const [wahlOffen, setWahlOffen] = useState(false)
  const [kalenderOffen, setKalenderOffen] = useState(false)
  const [suche, setSuche] = useState<string | null>(null)
  const breit = useBreit()

  // Neue Adresse, während die Seite schon offen ist (Suche)
  useEffect(() => {
    if (!startTag) return
    setTag(startTag)
    setMonat(monatVon(startTag))
    setEbene('tag')
    setSuche(null)
    setParameter({}, { replace: true })
  }, [startTag]) // eslint-disable-line react-hooks/exhaustive-deps

  const alle = useLiveQuery(() => db.termine.orderBy('start').toArray(), [])
  const { farbe, farben, sichtbar, ausgeblendet } = useKalenderFarben()
  // Gleiche Liste behalten, solange sich nichts ändert: sonst zeichnet jeder Scrollschritt alle Monate neu
  const termine = useMemo(() => (alle ?? []).filter((t) => sichtbar(t.kalender)), [alle, ausgeblendet.join('|')]) // eslint-disable-line react-hooks/exhaustive-deps
  const stabileFarbe = useMemo(() => farbe, [JSON.stringify(farben)]) // eslint-disable-line react-hooks/exhaustive-deps
  const oeffneTag = useMemo(
    () => (t: string) =>
      zahlenWandern(t, true, () => {
        setTag(t)
        setMonat(monatVon(t))
        setEbene('tag')
      }),
    [],
  )
  const belegt = useMemo(() => new Set(ebene === 'jahr' ? termine.flatMap(tageDesTermins) : []), [termine, ebene])

  const zeigeMonat = (t: string, weich = false) => {
    setMonat(monatVon(t))
    setTag(t)
    setZiel((z) => ({ tag: t, nr: z.nr + 1, weich }))
    setEbene('monat')
  }
  function zuHeute() {
    if (ebene === 'tag') return waehleTag(heute())
    if (ebene === 'jahr') return ausJahr(monatVon(heute()))
    // In der Nähe hingleiten, von weit weg springen
    const weit = Math.abs((monat.jahr - monatVon(heute()).jahr) * 12 + monat.monat - monatVon(heute()).monat)
    zeigeMonat(heute(), weit < 7 && !ruhig())
  }
  /** Aus der Jahresansicht in einen Monat hineinzoomen */
  function ausJahr(m: Monat) {
    const h = heute()
    zoom(monatsId(m), true, () => zeigeMonat(h.startsWith(monatsId(m)) ? h : `${monatsId(m)}-01`))
  }
  const waehleTag = (t: string) => {
    setTag(t)
    setMonat(monatVon(t))
  }
  function hoch() {
    if (ebene === 'tag') zahlenWandern(tag, false, () => zeigeMonat(tag))
    else zoom(monatsId(monat), false, () => setEbene('jahr'))
  }

  // Listen und Jahr fangen oben an (Monat und Stundenraster scrollen selbst an die richtige Stelle)
  const vonOben = suche !== null || ebene === 'jahr' || (ebene === 'monat' ? monatsWahl : tagesWahl) === 'liste'
  useLayoutEffect(() => {
    if (vonOben) document.querySelector('main')?.scrollTo(0, 0)
  }, [vonOben, ebene, suche === null])

  const anzahl = tagesWahl === 'mehrere' ? (breit ? 7 : 2) : 1
  const spaltenTage = anzahl === 7 ? wocheMit(tag) : Array.from({ length: anzahl }, (_, i) => tagPlus(tag, i))
  const blaettern = (r: 1 | -1) => waehleTag(tagPlus(tag, r * anzahl))

  const treffer = useMemo(() => {
    const worte = (suche ?? '').toLowerCase().split(/\s+/).filter(Boolean)
    return worte.length ? termine.filter((t) => worte.every((w) => `${t.titel} ${t.ort ?? ''} ${t.notiz ?? ''} ${t.kalender ?? ''}`.toLowerCase().includes(w))) : []
  }, [suche, termine])

  const rund = 'tippbar flex h-10 w-10 items-center justify-center rounded-full'
  const pille = 'glaspille inline-flex h-11 items-center rounded-full'
  const wochentageOben = suche === null && (ebene === 'monat' || (ebene === 'tag' && tagesWahl === 'tag'))

  return (
    <div className="px-4 pb-16">
      {/* Bleibt beim Scrollen stehen. Deckend, weil Termine darunter durchlaufen */}
      <header data-kopf className="sticky top-0 z-20 -mx-4 border-b border-linie px-4 pt-2" style={{ background: 'var(--color-grund)' }}>
        {suche !== null ? (
          <div className="flex items-center gap-2 pb-2">
            <div className="flex h-11 min-w-0 flex-1 items-center gap-2 rounded-2xl bg-karte2 px-3">
              <Search size={18} className="shrink-0 text-grau" />
              <input
                autoFocus
                value={suche}
                onChange={(e) => setSuche(e.target.value)}
                placeholder="Termine suchen"
                aria-label="Termine suchen"
                className="h-full min-w-0 flex-1 bg-transparent outline-none placeholder:text-grau"
              />
            </div>
            <button onClick={() => setSuche(null)} className={rund} aria-label="Suche schließen">
              <X size={22} />
            </button>
          </div>
        ) : (
          <>
            <div className="mb-2.5 flex items-center justify-between">
              {ebene === 'jahr' ? (
                <div className={pille}>
                  <button onClick={() => setMonat(monatPlus(monat, -12))} className={rund} aria-label="Voriges Jahr">
                    <ChevronLeft size={25} strokeWidth={2.6} />
                  </button>
                  <button onClick={() => setMonat(monatPlus(monat, 12))} className={rund} aria-label="Nächstes Jahr">
                    <ChevronRight size={25} strokeWidth={2.6} />
                  </button>
                </div>
              ) : (
                <button onClick={hoch} className={`${pille} tippbar pl-2 pr-4 text-[17px] font-semibold`}>
                  <ChevronLeft size={26} strokeWidth={2.6} className="mr-1" /> {ebene === 'tag' ? monatsName(monat) : monat.jahr}
                </button>
              )}
              <div className={`${pille} gap-1.5 px-2`}>
                {ebene !== 'jahr' && (
                  <button onClick={() => setWahlOffen(true)} className={rund} aria-label="Ansicht wählen">
                    {ZEICHEN[ebene === 'tag' ? tagesWahl : monatsWahl]}
                  </button>
                )}
                <button onClick={() => setSuche('')} className={rund} aria-label="Termine suchen">
                  <Search size={23} strokeWidth={2.6} />
                </button>
                <button onClick={() => setSheet({ tag: ebene === 'tag' || monatsWahl === 'liste' ? tag : heute() })} className={rund} aria-label="Neuer Termin">
                  <Plus size={26} strokeWidth={2.6} />
                </button>
              </div>
            </div>
            {ebene !== 'tag' && (
              <h1 key={ebene === 'jahr' ? monat.jahr : monatsId(monat)} className="einblenden px-1 pb-2 text-[34px] font-extrabold leading-tight tracking-tight">
                {ebene === 'jahr' ? <span style={{ color: monat.jahr === new Date().getFullYear() ? ROT : undefined }}>{monat.jahr}</span> : monatsName(monat)}
              </h1>
            )}
            {wochentageOben && <Wochentage />}
            {ebene === 'tag' && tagesWahl === 'tag' && (
              <div className="-mx-4">
                <Blaettern
                  schluessel={(v) => wocheMit(tagPlus(tag, v * 7))[0]}
                  onWechsel={(r) => waehleTag(tagPlus(tag, r * 7))}
                  seite={(v) => (
                    <div className="grid grid-cols-7 pt-0.5">
                      {wocheMit(tagPlus(tag, v * 7)).map((t, i) => {
                        const [da, h] = [t === tagPlus(tag, v * 7), t === heute()]
                        return (
                          <button key={t} onClick={() => waehleTag(t)} aria-label={langesDatum(new Date(t + 'T12:00:00'))} aria-pressed={da} className="tippbar flex flex-col items-center pb-1">
                            <span
                              key={String(da)}
                              data-zahl={v === 0 ? t : undefined}
                              className={`flex h-9 w-9 items-center justify-center rounded-full text-[18px] ${da ? 'huepf' : ''}`}
                              style={{
                                background: da ? (h ? ROT : 'var(--color-text)') : undefined,
                                color: da ? (h ? '#fff' : 'var(--color-grund)') : h ? ROT : i >= 5 ? 'var(--color-grau)' : undefined,
                                fontWeight: da || h ? 600 : 400,
                              }}
                            >
                              {Number(t.slice(8))}
                            </span>
                          </button>
                        )
                      })}
                    </div>
                  )}
                />
                <h1 key={tag} className="einblenden pb-2 text-center text-[15px] font-semibold">
                  {langesDatum(new Date(tag + 'T12:00:00'))}
                </h1>
              </div>
            )}
            {ebene === 'tag' && tagesWahl === 'mehrere' && (
              <Spaltenkopf
                tage={spaltenTage}
                onTag={(t) => {
                  waehleTag(t)
                  setTagesWahl('tag')
                }}
              />
            )}
            {ebene === 'tag' && tagesWahl === 'liste' && <h1 className="pb-2 text-[22px] font-bold">Ab {tag === heute() ? 'heute' : langesDatum(new Date(tag + 'T12:00:00'))}</h1>}
            {ebene === 'tag' && tagesWahl !== 'liste' && <Ganztags tage={spaltenTage} termine={termine} farbe={farbe} onTermin={setDetail} />}
          </>
        )}
      </header>

      {suche !== null ? (
        <ListenAnsicht
          termine={treffer}
          nurErsterTag
          farbe={farbe}
          onTermin={setDetail}
          onTag={(t) => (setSuche(null), oeffneTag(t))}
          leer={suche.trim() ? 'Nichts gefunden.' : 'Such nach Titel, Ort, Notiz oder Kalender.'}
        />
      ) : ebene === 'jahr' ? (
        <Blaettern
          schluessel={(v) => String(monat.jahr + v)}
          onWechsel={(r) => setMonat(monatPlus(monat, r * 12))}
          seite={(v) => <JahresAnsicht jahr={monat.jahr + v} belegt={belegt} onMonat={ausJahr} />}
        />
      ) : ebene === 'monat' ? (
        monatsWahl === 'liste' ? (
          <MonatMitListe monat={monat} tag={tag} termine={termine} farbe={farbe} onMonat={setMonat} onTag={setTag} onTermin={setDetail} />
        ) : !alle ? null : (
          <MonatsAnsicht termine={termine} farbe={stabileFarbe} stufe={monatsWahl} ziel={ziel} onTag={oeffneTag} onSichtbar={setMonat} />
        )
      ) : tagesWahl === 'liste' ? (
        <ListenAnsicht termine={termine} ab={tag} farbe={farbe} onTermin={setDetail} onTag={waehleTag} leer="Keine Termine ab hier." />
      ) : (
        <TagesAnsicht
          tage={spaltenTage}
          schritt={anzahl}
          neu={sheet && !sheet.termin && sheet.minute !== undefined ? { tag: sheet.tag, minute: sheet.minute } : null}
          termine={termine}
          farbe={farbe}
          onTermin={setDetail}
          onNeu={(t, minute) => setSheet({ tag: t, minute })}
          onBlaettern={blaettern}
        />
      )}

      {/* Schweben über der Leiste, wie bei Apple: zurück zu heute, Kalender ein- und ausblenden */}
      {suche === null &&
        createPortal(
          <div data-pillen className="pointer-events-none fixed inset-x-4 bottom-[calc(env(safe-area-inset-bottom)+88px)] z-30 flex justify-between md:bottom-6 md:left-[256px] xl:left-[272px] md:right-6">
            <button onClick={zuHeute} className={`${pille} tippbar pointer-events-auto px-5 text-[17px] font-semibold`}>
              Heute
            </button>
            <button onClick={() => setKalenderOffen(true)} className={`${pille} tippbar pointer-events-auto relative w-14 justify-center`} aria-label={`Kalender ein- und ausblenden${ausgeblendet.length ? `, ${ausgeblendet.length} ausgeblendet` : ''}`}>
              <CalendarDays size={23} strokeWidth={2.4} />
              {ausgeblendet.length > 0 && <span className="absolute right-3 top-2 h-2 w-2 rounded-full" style={{ background: ROT }} />}
            </button>
          </div>,
          document.body, // außerhalb der Seite, weil deren Einblenden feste Elemente verschieben würde
        )}

      <AnsichtWahl
        offen={wahlOffen}
        onZu={() => setWahlOffen(false)}
        ebene={ebene === 'tag' ? 'tag' : 'monat'}
        monat={monatsWahl}
        tag={tagesWahl}
        onMonat={(w) => {
          setMonatsWahl(w)
          setZiel((z) => ({ tag: `${monatsId(monat)}-01`, nr: z.nr + 1 }))
        }}
        onTag={setTagesWahl}
      />
      <KalenderAuswahl offen={kalenderOffen} onZu={() => setKalenderOffen(false)} />
      <TerminDetail
        termin={detail}
        farbe={farbe}
        onZu={() => setDetail(null)}
        onBearbeiten={(t) => {
          setDetail(null)
          setSheet({ termin: t, tag })
        }}
      />
      <TerminSheet offen={!!sheet} termin={sheet?.termin} tag={sheet?.tag ?? tag} minute={sheet?.minute} onZu={() => setSheet(null)} />
    </div>
  )
}

/** Monatsansicht "Liste": ein Monat oben (wischen blättert), darunter die Termine des gewählten Tages. */
function MonatMitListe({
  monat,
  tag,
  termine,
  farbe,
  onMonat,
  onTag,
  onTermin,
}: {
  monat: Monat
  tag: string
  termine: Termin[]
  farbe: (k?: string) => string
  onMonat: (m: Monat) => void
  onTag: (t: string) => void
  onTermin: (t: Termin) => void
}): ReactNode {
  const h = heute()
  const liste = amTag(tag, termine).sort((a, b) => Number(ganztaegigAm(b, tag)) - Number(ganztaegigAm(a, tag)) || a.start.localeCompare(b.start))
  return (
    <>
      <div className="relative -mx-4 border-b border-linie">
        {/* Am PC gibt es kein Wischen */}
        <div className="absolute -top-[76px] right-4 z-30 hidden md:flex">
          <button onClick={() => onMonat(monatPlus(monat, -1))} className="tippbar flex h-9 w-10 items-center justify-center" aria-label="Voriger Monat">
            <ChevronLeft size={22} />
          </button>
          <button onClick={() => onMonat(monatPlus(monat, 1))} className="tippbar flex h-9 w-10 items-center justify-center" aria-label="Nächster Monat">
            <ChevronRight size={22} />
          </button>
        </div>
        <Blaettern
          schluessel={(v) => monatsId(monatPlus(monat, v))}
          onWechsel={(r) => onMonat(monatPlus(monat, r))}
          seite={(v) => (
            <div data-monat={v === 0 ? monatsId(monat) : undefined}>
              {wochenImMonat(monatPlus(monat, v)).map((woche, w) => (
                <div key={w} className="relative grid grid-cols-7">
                  {w > 0 && <WochenLinie woche={woche} />}
                  {woche.map((t, i) => {
                    if (!t) return <span key={i} />
                    const da = t === tag
                    return (
                      <button key={t} onClick={() => onTag(t)} aria-label={langesDatum(new Date(t + 'T12:00:00'))} aria-pressed={da} className="tippbar flex h-[51px] flex-col items-center pt-1">
                        <span
                          key={String(da)}
                          data-zahl={v === 0 ? t : undefined}
                          className={`flex h-[30px] w-[30px] items-center justify-center rounded-full text-[18px] font-bold ${da ? 'huepf' : ''}`}
                          style={{
                            background: da ? (t === h ? ROT : 'var(--color-text)') : undefined,
                            color: da ? (t === h ? '#fff' : 'var(--color-grund)') : t === h ? ROT : i >= 5 ? 'var(--color-grau)' : undefined,
                          }}
                        >
                          {Number(t.slice(8))}
                        </span>
                        <span className="mt-[4px]">
                          <Streifen termine={amTag(t, termine)} farbe={farbe} />
                        </span>
                      </button>
                    )
                  })}
                </div>
              ))}
            </div>
          )}
        />
      </div>
      <div key={tag} className="einblenden -mx-1" aria-label={langesDatum(new Date(tag + 'T12:00:00'))}>
        {liste.length ? (
          liste.map((t, i) => <TerminZeile key={t.id} t={t} tag={tag} farbe={farbe} onTermin={onTermin} linie={i > 0} />)
        ) : (
          <p className="py-10 text-center text-[15px] text-grau">Keine Termine</p>
        )}
      </div>
    </>
  )
}
