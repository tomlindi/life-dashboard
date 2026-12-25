// iCalendar (ICS) lesen und schreiben: Termine aus dem iCloud-Kalender, mit Serien, Ausnahmen und Zeitzonen.
// Rechnet nur (ohne Datenbank und Netz), siehe scripts/test-import. Die Bibliothek ical.js wird erst bei Bedarf geladen.
import ICAL from 'ical.js'

/** Ein Termin (bei Serien: ein einzelnes Vorkommen) */
export interface IcsTermin {
  titel: string
  start: string // ISO
  ende?: string
  ganztaegig?: boolean // Ende dann = 00:00 des Tages danach (wie Apple)
  ort?: string
  notiz?: string
  vorkommen?: string // nur bei Serien: welches Vorkommen (Original-Beginn im ICS-Format)
}
export type NeuerTermin = Omit<IcsTermin, 'vorkommen'>

/** Notbremse bei endlosen Serien, die weit in der Vergangenheit beginnen */
const MAX_VORKOMMEN = 20_000

function lade(ics: string) {
  const kal = new ICAL.Component(ICAL.parse(ics) as unknown[])
  for (const z of kal.getAllSubcomponents('vtimezone')) ICAL.TimezoneService.register(z)
  return kal
}

const iso = (t: ICAL.Time) => t.toJSDate().toISOString()

function termin(e: ICAL.Event, start: ICAL.Time, ende: ICAL.Time | null, vorkommen?: string): IcsTermin {
  return {
    titel: e.summary?.trim() || 'Ohne Titel',
    start: iso(start),
    ende: ende && ende.compare(start) > 0 ? iso(ende) : undefined,
    ganztaegig: start.isDate || undefined,
    ort: e.location?.trim() || undefined,
    notiz: e.description?.trim() || undefined,
    vorkommen,
  }
}
const abgesagt = (e: ICAL.Event) => String(e.component.getFirstPropertyValue('status') ?? '').toUpperCase() === 'CANCELLED'

/** Alle Termine einer ICS-Datei, die den Zeitraum von … bis (ISO) berühren. Serien werden aufgelöst. */
export function liesIcs(ics: string, von: string, bis: string): IcsTermin[] {
  const kal = lade(ics)
  const events = kal.getAllSubcomponents('vevent').map((c) => new ICAL.Event(c))
  const imZeitraum = (t: IcsTermin) => t.start < bis && (t.ende ?? t.start) >= von
  const ergebnis: IcsTermin[] = []

  for (const e of events.filter((x) => !x.isRecurrenceException())) {
    if (!e.startDate) continue
    if (!e.isRecurring()) {
      if (!abgesagt(e)) ergebnis.push(termin(e, e.startDate, e.endDate))
      continue
    }
    const ausnahmen = events.filter((x) => x.isRecurrenceException() && x.uid === e.uid)
    for (const a of ausnahmen) e.relateException(a)
    const lauf = e.iterator()
    let naechster: ICAL.Time | null
    for (let i = 0; i < MAX_VORKOMMEN && (naechster = lauf.next()); i++) {
      if (iso(naechster) >= bis) break
      const d = e.getOccurrenceDetails(naechster)
      if (!abgesagt(d.item)) ergebnis.push(termin(d.item, d.startDate, d.endDate, d.recurrenceId.toICALString()))
    }
    // Ausnahmen, deren ursprünglicher Tag hinter dem Zeitraum liegt, die aber in ihn hinein verschoben wurden
    for (const a of ausnahmen) {
      const id = a.recurrenceId.toICALString()
      if (iso(a.recurrenceId) >= bis && !abgesagt(a)) ergebnis.push(termin(a, a.startDate, a.endDate, id))
    }
  }
  // Einzelne Vorkommen ohne ihre Serie (z. B. Einladung zu nur einem Termin)
  for (const a of events.filter((x) => x.isRecurrenceException() && !events.some((y) => !y.isRecurrenceException() && y.uid === x.uid)))
    if (!abgesagt(a)) ergebnis.push(termin(a, a.startDate, a.endDate, a.recurrenceId.toICALString()))
  return ergebnis.filter(imZeitraum)
}

// ---------- Schreiben ----------

/** Zeitpunkt für ICS: ganztägig nur das Datum (lokal), sonst UTC. */
function zeit(isoText: string, ganztaegig?: boolean): ICAL.Time {
  const d = new Date(isoText)
  if (!ganztaegig) return ICAL.Time.fromJSDate(d, true)
  return new ICAL.Time({ year: d.getFullYear(), month: d.getMonth() + 1, day: d.getDate(), isDate: true }, ICAL.Timezone.localTimezone)
}

function setzeZeit(c: ICAL.Component, name: 'dtstart' | 'dtend', isoText: string, ganztaegig?: boolean) {
  const alt = c.getFirstPropertyValue(name) as ICAL.Time | null
  // Unverändert? Dann bleibt die ursprüngliche Zeitzone stehen
  if (alt && alt.isDate === !!ganztaegig && iso(alt) === new Date(isoText).toISOString()) return
  c.removeAllProperties(name)
  const p = new ICAL.Property(name)
  if (ganztaegig) p.resetType('date')
  p.setValue(zeit(isoText, ganztaegig))
  c.addProperty(p)
}

function fuelle(c: ICAL.Component, t: NeuerTermin) {
  c.updatePropertyWithValue('summary', t.titel)
  for (const [name, wert] of [['location', t.ort], ['description', t.notiz]] as const) {
    if (wert) c.updatePropertyWithValue(name, wert)
    else c.removeAllProperties(name)
  }
  if ((c.getFirstPropertyValue('location') as string | null)?.trim() !== t.ort) c.removeAllProperties('x-apple-structured-location')
  setzeZeit(c, 'dtstart', t.start, t.ganztaegig)
  c.removeAllProperties('duration')
  setzeZeit(c, 'dtend', t.ende ?? t.start, t.ganztaegig)
  stempel(c)
}
function stempel(c: ICAL.Component) {
  const jetzt = ICAL.Time.fromJSDate(new Date(), true)
  c.updatePropertyWithValue('dtstamp', jetzt)
  c.updatePropertyWithValue('last-modified', jetzt)
  c.updatePropertyWithValue('sequence', Number(c.getFirstPropertyValue('sequence') ?? 0) + 1)
}

/** Neuer Termin als ICS-Datei. */
export function neuesIcs(uid: string, t: NeuerTermin): string {
  const kal = new ICAL.Component('vcalendar')
  kal.updatePropertyWithValue('version', '2.0')
  kal.updatePropertyWithValue('prodid', '-//Life Dashboard//DE')
  const c = new ICAL.Component('vevent')
  c.updatePropertyWithValue('uid', uid)
  fuelle(c, t)
  kal.addSubcomponent(c)
  return kal.toString()
}

/** Einzelnen Termin ändern. Alles, was Life nicht kennt (Wecker, Teilnehmer …), bleibt erhalten. */
export function aendereIcs(ics: string, t: NeuerTermin): string {
  const kal = lade(ics)
  const c = kal.getFirstSubcomponent('vevent')
  if (!c) throw new Error('kein Termin')
  fuelle(c, t)
  return kal.toString()
}

/** Ein Vorkommen aus einer Serie streichen, der Rest der Serie bleibt. Bleibt nichts übrig: null (Datei löschen). */
export function ohneVorkommen(ics: string, vorkommen: string): string | null {
  const kal = lade(ics)
  for (const c of kal.getAllSubcomponents('vevent')) {
    const id = c.getFirstPropertyValue('recurrence-id') as ICAL.Time | null
    if (id?.toICALString() === vorkommen) kal.removeSubcomponent(c)
  }
  const serie = kal.getAllSubcomponents('vevent').find((c) => !c.hasProperty('recurrence-id'))
  if (!serie) return kal.getAllSubcomponents('vevent').length ? kal.toString() : null
  const start = serie.getFirstProperty('dtstart')!
  const p = new ICAL.Property('exdate')
  // Gleiche Art und Zeitzone wie der Beginn der Serie, sonst erkennt Apple die Ausnahme nicht
  if ((start.getFirstValue() as ICAL.Time).isDate) p.resetType('date')
  const tz = start.getFirstParameter('tzid')
  if (tz) p.setParameter('tzid', tz)
  p.setValue(ICAL.Time.fromString(vorkommen.replace(/^(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)(\d\d)(Z?))?$/, (_, j, m, d, h, mi, s, z) => (h ? `${j}-${m}-${d}T${h}:${mi}:${s}${z}` : `${j}-${m}-${d}`)), start))
  serie.addProperty(p)
  stempel(serie)
  return kal.toString()
}
