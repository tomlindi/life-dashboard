// Die Datenbank. Dexie ist ein Helfer für IndexedDB, den Speicher deines Browsers.
// Alles bleibt auf deinem Gerät, es gibt keinen Server.
//
// Jede "Tabelle" ist wie ein Excel-Blatt. Hinter dem Namen steht, nach welchen
// Spalten wir schnell suchen wollen (der erste Eintrag ist der eindeutige Schlüssel).
// Weitere Bereiche (Schule, Geld, ...) fügen wir später als neue "version" hinzu.
import Dexie, { type Table } from 'dexie'
import type { SchlafPhase } from './health'

// ---------- Typen: so sieht ein Eintrag in jeder Tabelle aus ----------

/** Wo kommt ein Eintrag her? "garmin" = direkt von Garmin über deinen Worker. "strava" ist für später reserviert. */
export type Quelle = 'health' | 'kalender' | 'erinnerungen' | 'manuell' | 'strava' | 'garmin'

export interface Workout {
  id: string // bei Importen: stabile externe ID -> erkennt Duplikate
  quelle: Quelle
  art: string // z. B. "Laufen", "Gym", "Rad"
  start: string // ISO-Zeitstempel
  dauerMin: number
  distanzKm?: number
  typ?: string // Art der Einheit, z. B. "Long Run", "Intervall", "Spiel"
  anstrengung?: number // 1 (sehr leicht) bis 10 (maximal)
  tore?: number // Handball
  notiz?: string
  garminId?: string // Garmin-Aktivität, die zu diesem Workout gehört (erkennt Duplikate beim Abgleich)
  pulsSchnitt?: number // Ø Puls der Einheit (von Garmin)
  pulsMax?: number // höchster Puls der Einheit (von Garmin)
  zonenMin?: number[] // Minuten in Pulszone 1 bis 5 (von Garmin)
  trainingseffekt?: number // aerober Trainingseffekt 0 bis 5 (von Garmin)
  garminLast?: number // Trainingslast laut Garmin (EPOC)
  name?: string // Name des Ausdauer-Plans
  dauerSek?: number // genaue Dauer aus der Stoppuhr (für die Pace)
  programm?: ProgrammBezug
}

export interface Schritte {
  datum: string // "JJJJ-MM-TT" (eindeutig pro Tag)
  anzahl: number
  demo?: boolean // true = Beispieldaten (lassen sich per Knopfdruck löschen)
}

export interface Termin {
  id: string
  quelle: Quelle
  titel: string
  start: string
  ende?: string
  ort?: string
  kalender?: string // Name des Apple-Kalenders, z. B. "Schule"
  ganztaegig?: boolean
  notiz?: string
  zielId?: string // optional: gehört zu einem Ziel (kommt im Bereich "Ziele")
  projektId?: string
  sync?: 'ausstehend' // in Life geändert, aber noch nicht an Apple gesendet/bestätigt
  icloud?: { pfad: string; vorkommen?: string } // direkt aus iCloud (core/icloud.ts): Datei und bei Serien das Vorkommen
}

export interface Aufgabe {
  id: string
  quelle: Quelle
  titel: string
  faellig?: string // "JJJJ-MM-TT"
  erledigt: boolean
  liste?: string // Name der Erinnerungen-Liste
  notiz?: string
  prioritaet?: number // 0 = keine, 1 = niedrig, 2 = mittel, 3 = hoch
  markiert?: boolean // in Erinnerungen mit Fähnchen markiert
  projektId?: string // Zuordnung zu einem Projekt (Ziele & Projekte), bleibt beim Import erhalten
  abschnittId?: string // Abschnitt innerhalb der Liste (nur in Life), bleibt beim Import erhalten
  sync?: 'ausstehend'
}

export interface Habit {
  id: string
  name: string
  emoji: string
  sortierung: number
}

/** Ein Haken für ein Habit an einem Tag. */
export interface HabitEintrag {
  habitId: string
  datum: string
}

export interface Stimmung {
  datum: string // eindeutig pro Tag
  wert: number // 1 (schlecht) bis 5 (super)
  text?: string // kurzer Tagebuch-Eintrag
  demo?: boolean
}

export interface Wasser {
  datum: string
  glaeser: number
  demo?: boolean
}

export interface Notiz {
  id: string
  datum: string
  text: string // erste Zeile = Titel. Checklisten-Zeilen: "- [ ] …" bzw. "- [x] …"
  erstellt: string
  geaendert?: string // ISO-Zeitpunkt der letzten Änderung (ältere Notizen: "erstellt")
  ordnerId?: string // ohne Angabe: Standardordner "Notizen"
  angepinnt?: boolean
}

export interface NotizOrdner {
  id: string
  name: string
  sortierung: number
}

/** Ein Abschnitt in einer To-do-Liste (wie in Apple Erinnerungen). */
export interface Abschnitt {
  id: string
  ort: string // "projekt:<Projekt-ID>" oder "liste:<Name der Erinnerungen-Liste>"
  titel: string
  sortierung: number
}

/** Einfache Einstellungen als Schlüssel/Wert (z. B. Name, Wochenziel). */
export interface Einstellung {
  key: string
  value: unknown
}

// ---------- Schule ----------

export type NotenArt = 'Klausur' | 'Mündlich' | 'Praktisch' | 'Prüfung' | 'Test' | 'Sonstiges'

export interface Fach {
  id: string
  name: string
  farbe: string
  /** Leistungsfach: zählt im Gesamtschnitt doppelt (wie "(2x)" in Notan). */
  doppelt?: boolean
  /**
   * Anteile der Notenarten in Prozent, z. B. { Klausur: 70, Mündlich: 30 }.
   * Ohne Anteile zählt einfach jede Note nach ihrer Gewichtung.
   */
  anteile?: Partial<Record<NotenArt, number>>
  /** Reihenfolge in der Liste (kleinere Zahl = weiter oben). */
  sortierung?: number
  /** Offizielle Zeugnisnote pro Halbjahr ("1" bis "4"), falls sie vom gerundeten Schnitt abweicht. */
  zeugnis?: Record<string, number>
  /** Freie Notizen auf der Fachseite (Lehrkraft, Bewertung, Lernstoff …). */
  notiz?: string
}

export interface Note {
  id: string
  fachId: string
  punkte: number // 0 bis 15 (auch halbe Punkte wie 8,5 sind möglich)
  art: NotenArt
  gewicht: number // innerhalb der Notenart, z. B. 2 = zählt doppelt
  datum: string
  halbjahr?: number // 1 bis 4 (Kursstufe). Ohne Angabe: das aktuelle Halbjahr.
}

export interface Klausur {
  id: string
  fachId?: string
  titel: string
  datum: string
  uhrzeit?: string // "08:00" (optional)
  raum?: string
  stoff?: string // Themen / Lernstoff
}

export interface Hausaufgabe {
  id: string
  fachId?: string
  titel: string
  faellig: string
  erledigt: boolean
}

// ---------- Ziele & Projekte ----------

export interface Ziel {
  id: string
  titel: string
  emoji: string
  /** Nur benutzt, wenn das Ziel keine Unterziele hat: Fortschritt von Hand (0–100). */
  manuellProzent?: number
}

export interface Unterziel {
  id: string
  zielId: string
  titel: string
  erledigt: boolean
}

export type ProjektStatus = 'Idee' | 'Aktiv' | 'Pausiert' | 'Fertig'

export interface Projekt {
  id: string
  titel: string
  status: ProjektStatus
  deadline?: string
  farbe?: string // eine der 12 Apple-Farben (ohne Angabe: Blau)
  zielId?: string // gehört zu diesem Ziel
  notiz?: string // freies Notizfeld auf der Projektseite
  sortierung?: number // "Eigene Reihenfolge" in der Liste (kleiner = weiter oben)
  geaendert?: string // ISO-Zeitpunkt der letzten Änderung (für "Zuletzt bearbeitet")
}

export interface ProjektAufgabe {
  id: string
  projektId: string
  titel: string
  erledigt: boolean
  elternId?: string // gesetzt = Unteraufgabe dieser Aufgabe (eine Ebene, wie in Apple Erinnerungen)
  erstellt?: string // ISO-Zeitpunkt, bestimmt die Reihenfolge in der Liste
  abschnittId?: string // Abschnitt im Projekt (Unteraufgaben folgen ihrer Elternaufgabe)
}

// ---------- Geld ----------

export interface Buchung {
  id: string
  datum: string
  art: 'einnahme' | 'ausgabe'
  betrag: number // immer positiv, die "art" sagt, ob rein oder raus
  kategorie: string
  notiz?: string
}

export interface Sparziel {
  id: string
  name: string
  ziel: number
  gespart: number
}

// ---------- Schlaf, Ernährung, Gewicht ----------

export interface Schlaf {
  datum: string // der Tag, an dem du aufgewacht bist
  stunden: number
  qualitaet?: number // 1 bis 5
  garminScore?: number // Garmin Sleep Score 0 bis 100 (von Hand oder von Garmin direkt)
  // Von Garmin direkt (über den Worker): Phasen in Minuten, Einschlaf-/Aufwachzeit (ISO), Nickerchen am Tag
  tiefMin?: number
  remMin?: number
  leichtMin?: number
  wachMin?: number
  einschlafen?: string
  aufwachen?: string
  nickerchenMin?: number
  quelle: Quelle
  demo?: boolean
}

export type Bewertung = 'gesund' | 'okay' | 'ungesund'

export interface Mahlzeit {
  id: string
  datum: string
  name: string
  bewertung: Bewertung
  // Nährwerte sind freiwillig (ältere oder schnelle Einträge haben keine). Gramm, außer kcal.
  kcal?: number
  protein?: number
  kohlenhydrate?: number
  fett?: number
  bild?: string // kleines Vorschaubild als JPEG-"data:"-Text (ca. 160 px)
  tipp?: string // kurzer Tipp der KI (oder selbst geschrieben)
  quelle?: 'ki' | 'manuell' // Nährwerte von der KI geschätzt oder von Hand eingetragen
}

export interface Gewicht {
  datum: string
  kg: number
  demo?: boolean
  quelle?: Quelle // "health" = aus Apple Health
}

// ---------- Freunde & Hobbys ----------

export interface Plan {
  id: string
  text: string
  datum?: string
}

export interface Freund {
  id: string
  name: string
  geburtstag?: string // "JJJJ-MM-TT" (das Jahr darf auch geschätzt sein)
  zuletzt?: string // wann zuletzt getroffen
  plaene: Plan[] // gemeinsame Pläne
}

export interface Hobby {
  id: string
  name: string
  emoji: string
  zielMinWoche?: number // Ziel: so viele Minuten pro Woche
  ziel?: string // ein freies Ziel, z. B. "Song X auf Gitarre spielen"
}

export interface HobbyZeit {
  id: string
  hobbyId: string
  datum: string
  minuten: number
  start?: string // ISO, nur bei Einträgen mit Timer oder "Zeit nachtragen"
  ende?: string // ISO
}

// ---------- Gym (Krafttraining) ----------

/** Zeit- und Strecken-Übungen: Im Feld "wdh" eines Satzes stehen dann Sekunden bzw. Meter. */
export type Messung = 'zeit' | 'strecke'

/** Eine Übung aus deiner Übungsliste, z. B. "Bankdrücken". */
export interface Uebung {
  id: string
  name: string
  gruppe: string // Muskelgruppe, z. B. "Brust"
  messung?: Messung // fehlt = Wiederholungen
  notiz?: string
}

/** normal = Arbeitssatz, aufwaermen = zählt nicht für Bestleistungen */
export type SatzTyp = 'normal' | 'aufwaermen' | 'drop' | 'versagen'

export interface Satz {
  id: string
  kg?: number
  wdh?: number
  typ: SatzTyp
  erledigt: boolean
}

/** Eine Übung innerhalb eines Trainings, mit ihren Sätzen. */
export interface EinheitUebung {
  id: string
  uebungId: string
  pauseSek: number
  ziel?: string // Zielwiederholungen aus dem Plan, z. B. "8–10"
  notiz?: string
  saetze: Satz[]
  messung?: Messung // beim Hinzufügen festgehalten, damit der Verlauf eindeutig bleibt
}

/** Ein Gym-Training (eine "Einheit"). */
export interface GymEinheit {
  id: string
  name: string
  planId?: string
  start: string // ISO-Zeitstempel
  ende?: string // leer = Training läuft noch
  notiz?: string
  uebungen: EinheitUebung[]
  pauseEnde?: string // Ende der laufenden Pause (für den Countdown)
  pauseGesamt?: number // Länge der laufenden Pause in Sekunden (für den Balken)
  halten?: { satzId: string; start: number; sek: number } // laufender Countdown einer Zeit-Übung
  bewertung?: GymBewertung
  programm?: ProgrammBezug
}

/** Eine Übung in einem Trainingsplan (Vorlage). */
export interface PlanUebung {
  id: string
  uebungId: string
  saetze: number
  wdh: string // z. B. "8-10"
  kg?: number
  pauseSek: number
  notiz?: string
  aufwaermSaetze?: number // Aufwärmsätze vor den Arbeitssätzen
}

export interface GymPlan {
  id: string
  name: string
  notiz?: string
  uebungen: PlanUebung[]
  sortierung: number
  ausgeblendet?: boolean
}


// ---------- Apple Health (über Life Sync) ----------

/**
 * Ein Rohwert aus Apple Health, genau wie er vom Kurzbefehl kam (eine Zeile mit "typ":"health").
 * Gleiche Art + gleicher Start = derselbe Wert (wird beim nächsten Import ersetzt, nicht verdoppelt).
 */
export interface HealthWert {
  id: string // "art|Start (ISO, auf die Sekunde)", bei Schlaf zusätzlich "|phase"
  art: string // "schritte", "schlaf", … oder eine unbekannte Art (wird trotzdem gespeichert)
  start: string // ISO-Zeitstempel
  ende?: string
  tag: string // lokaler Tag des Starts "JJJJ-MM-TT" (zum schnellen Suchen pro Tag)
  wert?: number // Zahl in der Standardeinheit (kg, cm, %, ml, kcal, g, Anzahl); fehlt bei Schlaf
  text: string // "wert" so, wie er im Import stand (z. B. "72,4 kg" oder "Kern")
  einheit?: string
  phase?: SchlafPhase // nur bei Schlaf
  bekannt: boolean // false = Art kennt die App (noch) nicht
  quelle?: 'garmin' // direkt von Garmin (ein Tageswert); fehlt = aus Apple Health
}


// ---------- Fokus-Timer ----------

/** Eine abgeschlossene Fokuszeit (Pomodoro-Runde oder Stoppuhr). Pausen werden nicht gespeichert. */
export interface FokusEinheit {
  id: string
  datum: string // "JJJJ-MM-TT" (Tag des Beginns)
  start: string // ISO
  ende: string // ISO
  minuten: number
  art: 'pomodoro' | 'stoppuhr'
  fachId?: string // gelernt für dieses Schulfach (Fokus-Seite: "Wofür?")
}

// ---------- Knie-Reha ----------

/** Eine Übung vom Physio. "aktiv" = steht gerade im Tagesplan. */
export interface RehaUebung {
  id: string
  name: string
  vorgabe?: string // z. B. "3 × 15" oder "2 × 30 s"
  aktiv: boolean
  sortierung: number
}

/** Ein Tag in der Reha: abgehakte Übungen und Werte (alles optional). */
export interface RehaTag {
  datum: string // "JJJJ-MM-TT", eindeutig pro Tag
  erledigt: string[] // IDs der Übungen, die an diesem Tag gemacht wurden
  schmerz?: number // 0 (kein) bis 10 (stärkster)
  schwellung?: number // 0 keine, 1 leicht, 2 mittel, 3 stark
  beugung?: number // Grad
  streckung?: number // Grad (0 = volle Streckung, Streckdefizit als positive Zahl)
  notiz?: string
}

/** Ein Schritt im Comeback, z. B. "Joggen freigegeben". */
export interface RehaMeilenstein {
  id: string
  titel: string
  erreicht?: string // Tag, an dem er erreicht wurde
  sortierung: number
}

// ---------- Studium ----------

export type StudiumStatus = 'Idee' | 'Recherche' | 'Angefragt' | 'Beworben' | 'Gespräch' | 'Zusage' | 'Absage'

/** Eine Hochschule oder eine Firma (für das Praxisstudium). */
export interface StudiumOption {
  id: string
  art: 'hochschule' | 'firma'
  name: string
  ort?: string
  status: StudiumStatus
  favorit?: boolean
  link?: string
  notiz?: string
  sortierung: number
}

/** Aufgabe oder Frist rund ums Studium. Mit Datum = Frist. */
export interface StudiumAufgabe {
  id: string
  titel: string
  datum?: string
  erledigt: boolean
}

// ---------- Die Datenbank selbst ----------

// ---------- Ausdauer-Pläne, Programme, Pausentage ----------

export type GymBewertung = 'gut' | 'mittel'

/** Einheit aus einem Programm: welches, welche Woche (1 = erste), welcher Wochentag (0 = Montag). */
export interface ProgrammBezug {
  id: string
  woche: number
  tag: number
}

/** Zeit in Sekunden oder Strecke in Metern */
export interface Menge {
  einheit: 'zeit' | 'strecke'
  wert: number
}

/** Abschnitt eines Ausdauer-Plans, z. B. "Aufwärmen 10:00" oder "6 × 400 m, 1:30 Gehpause". */
export interface AusdauerAbschnitt {
  id: string
  name: string
  menge: Menge
  wdh?: number // mehr als 1 = Belastung und Pause im Wechsel
  pause?: Menge
  pauseName?: string
}

export interface AusdauerPlan {
  id: string
  name: string
  art: string // Sportart, z. B. "Laufen"
  abschnitte: AusdauerAbschnitt[]
  sortierung: number
  ausgeblendet?: boolean
}

/** Mehrwochen-Programm: Pläne auf feste Wochentage verteilt, mit automatischer Steigerung. */
export interface Programm {
  id: string
  name: string
  startDatum: string // Montag der ersten Woche
  wochen: number
  tage: { tag: number; planId: string }[] // tag 0 = Montag; Gym- oder Ausdauer-Plan
  gymExtraSatz: boolean // alle 2 Wochen +1 Satz pro Übung, höchstens +2
  ausdauerSteigern: boolean // pro Woche +1 Intervall bzw. +10 % Umfang
  leichter: number[] // Wochen, die auf Wunsch leichter sind
}

export interface Pausentag {
  datum: string
}

class LifeDB extends Dexie {
  faecher!: Table<Fach, string>
  noten!: Table<Note, string>
  klausuren!: Table<Klausur, string>
  hausaufgaben!: Table<Hausaufgabe, string>
  ziele!: Table<Ziel, string>
  unterziele!: Table<Unterziel, string>
  projekte!: Table<Projekt, string>
  projektAufgaben!: Table<ProjektAufgabe, string>
  buchungen!: Table<Buchung, string>
  sparziele!: Table<Sparziel, string>
  schlaf!: Table<Schlaf, string>
  mahlzeiten!: Table<Mahlzeit, string>
  gewicht!: Table<Gewicht, string>
  freunde!: Table<Freund, string>
  hobbys!: Table<Hobby, string>
  hobbyZeiten!: Table<HobbyZeit, string>
  uebungen!: Table<Uebung, string>
  gymPlaene!: Table<GymPlan, string>
  gymEinheiten!: Table<GymEinheit, string>
  workouts!: Table<Workout, string>
  schritte!: Table<Schritte, string>
  termine!: Table<Termin, string>
  aufgaben!: Table<Aufgabe, string>
  habits!: Table<Habit, string>
  habitEintraege!: Table<HabitEintrag, [string, string]>
  stimmung!: Table<Stimmung, string>
  wasser!: Table<Wasser, string>
  notizen!: Table<Notiz, string>
  einstellungen!: Table<Einstellung, string>
  health!: Table<HealthWert, string>
  fokus!: Table<FokusEinheit, string>
  notizOrdner!: Table<NotizOrdner, string>
  abschnitte!: Table<Abschnitt, string>
  rehaUebungen!: Table<RehaUebung, string>
  rehaTage!: Table<RehaTag, string>
  rehaMeilensteine!: Table<RehaMeilenstein, string>
  studiumOptionen!: Table<StudiumOption, string>
  studiumAufgaben!: Table<StudiumAufgabe, string>
  ausdauerPlaene!: Table<AusdauerPlan, string>
  programme!: Table<Programm, string>
  pausentage!: Table<Pausentag, string>

  constructor() {
    super('life-dashboard')
    this.version(1).stores({
      workouts: 'id, start, art',
      schritte: 'datum',
      termine: 'id, start',
      aufgaben: 'id, faellig, erledigt',
      habits: 'id, sortierung',
      habitEintraege: '[habitId+datum], datum', // zusammengesetzter Schlüssel: pro Habit und Tag nur ein Haken
      stimmung: 'datum',
      wasser: 'datum',
      notizen: 'id, datum',
      einstellungen: 'key',
    })
    // Version 2: alle weiteren Bereiche. Dexie übernimmt die Tabellen aus Version 1
    // automatisch, vorhandene Daten bleiben erhalten.
    this.version(2).stores({
      faecher: 'id',
      noten: 'id, fachId, datum',
      klausuren: 'id, datum',
      hausaufgaben: 'id, faellig',
      ziele: 'id',
      unterziele: 'id, zielId',
      projekte: 'id',
      projektAufgaben: 'id, projektId',
      buchungen: 'id, datum',
      sparziele: 'id',
      schlaf: 'datum',
      mahlzeiten: 'id, datum',
      gewicht: 'datum',
      freunde: 'id',
      hobbys: 'id',
      hobbyZeiten: 'id, hobbyId, datum',
    })
    // Version 3: Gym-Training (Übungen, Pläne, Trainingseinheiten)
    this.version(3).stores({
      uebungen: 'id, name',
      gymPlaene: 'id, sortierung',
      gymEinheiten: 'id, start',
    })
    // Version 4: Rohwerte aus Apple Health. "[art+tag]" = schnell alle Werte einer Art für einen Zeitraum finden
    this.version(4).stores({
      health: 'id, art, tag, [art+tag]',
    })
    // Version 5: Unteraufgaben in Projekten ("elternId"). Neue Projekt-Felder (Farbe, Ziel, Notiz …)
    // brauchen keinen Eintrag hier, weil nicht nach ihnen gesucht wird.
    this.version(5).stores({
      projektAufgaben: 'id, projektId, elternId',
    })
    // Version 6: Fokus-Timer
    this.version(6).stores({
      fokus: 'id, datum',
    })
    // Version 7: Notizen mit Ordnern, Abschnitte in To-do-Listen (Projekte und Erinnerungen-Listen)
    this.version(7).stores({
      notizen: 'id, datum, geaendert, ordnerId',
      notizOrdner: 'id, sortierung',
      abschnitte: 'id, ort',
    })
    // Version 8: Knie-Reha und Studium
    this.version(8).stores({
      rehaUebungen: 'id, sortierung',
      rehaTage: 'datum',
      rehaMeilensteine: 'id, sortierung',
      studiumOptionen: 'id, art',
      studiumAufgaben: 'id, datum',
    })
    // Version 9: Ausdauer-Pläne, Trainingsprogramme und Pausentage
    this.version(9).stores({
      ausdauerPlaene: 'id, sortierung',
      programme: 'id',
      pausentage: 'datum',
    })
  }
}

export const db = new LifeDB()

// ---------- Einstellungen lesen/schreiben ----------

export async function holeEinstellung<T>(key: string, standard: T): Promise<T> {
  const e = await db.einstellungen.get(key)
  return e ? (e.value as T) : standard
}
export const setzeEinstellung = (key: string, value: unknown) => db.einstellungen.put({ key, value })

