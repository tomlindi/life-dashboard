// TEST FÜR DEN LIFE-SYNC-IMPORT (Termine, Aufgaben, Apple Health) mit Beispieldaten,
// dazu Filter, Sortierung und Unteraufgaben bei Projekten.
// Läuft in Node mit einer nachgebauten Datenbank (fake-indexeddb), deine echten Daten bleiben unberührt.
// Start: npm run test:import
import 'fake-indexeddb/auto' // muss als Erstes kommen: stellt "indexedDB" in Node bereit
import { db, holeEinstellung } from '../../src/core/db'
import { importiere, leseImportText, zusammenfassung } from '../../src/core/import'
import { groessterVerlust, healthArt, inStandardEinheit, leseZahl, nachtAusGarmin, naechte, schlafIndex } from '../../src/core/health'
import { erholung, warnung } from '../../src/core/erholung'
import { schlafenszeit, schnittUhrzeit, uhrAus } from '../../src/core/schlafenszeit'
import { istFeiertag, istSchultag, ostern } from '../../src/core/schlafenszeit'
import { ladeBeispieldaten, loescheBeispieldaten } from '../../src/core/beispieldaten'
import { sammleDaten, stelleBackupWiederHer } from '../../src/core/backup'
import { aendereIcs, liesIcs, neuesIcs, ohneVorkommen } from '../../src/core/ics'
import { uebernimm, type ICloudTermin } from '../../src/core/icloud'
import { leseBetrag } from '../../src/modules/geld/betrag'
import { belastung, tagesBelastung, wochenBewertung } from '../../src/core/belastung'
import { ladeNaechte } from '../../src/core/healthDaten'
import { bloecke, monatPlus, spuren, amTag, detailWoche, kalenderWoche, wocheMit, wochenImMonat } from '../../src/modules/kalender/raster'
import { einfluesse, ruhepulsLage, wochenSchnitte, zonenSumme } from '../../src/core/koerper'
import { liesePuls, lieseVo2, abgleichZeitraum, lieseAktivitaeten, lieseTage, passendesWorkout, pruefeWorkerUrl, speichereGarmin } from '../../src/core/garmin'
import { ladeHealth, tageswerte } from '../../src/core/healthDaten'
import { heute, tagPlus } from '../../src/core/datum'
import type { Projekt } from '../../src/core/db'
import { STANDARD_ZEITEN, anhalten, beenden, naechstePhase, phaseFertig, restMs, startePomodoro, starteStoppuhr, uhrText, weiter } from '../../src/modules/fokus/timer'
import { istKlausurTermin, passtZuFach } from '../../src/modules/schule/klausuren'
import { ganztaegigAm, liegtAm, tageDesTermins, tagNummer, zeitAm } from '../../src/modules/kalender/mehrtaegig'
import { gruppiere, listenOrt, loescheAbschnitt, neuerAbschnitt } from '../../src/core/abschnitte'
import { raeumeEinmalAuf } from '../../src/core/aufraeumen'
import { HEUTE_KARTEN, vervollstaendige } from '../../src/modules/heute/karten'
import { kommendeKlausuren, lernMinuten } from '../../src/modules/schule/lernzeit'
import { backupDateiName, importierteTerminId } from '../../src/core/apple'
import { checkStand, titelVon as notizTitel, vorschauVon, zuText, zuZeilen } from '../../src/modules/notizen/notizen'
import { fortschritt, loescheAufgabe, neueAufgabe, passt, schalteAufgabe, sortiere, speichereReihenfolge, zielPasst } from '../../src/modules/ziele/projekte'

import { importiereAthlete, istAthleteBackup } from '../../src/modules/fitness/athleteImport'
import { geschaffteMeter, laufMs, neuerAusdauerPlan, pausiere, phasenAus, planText, schalteWeiter, speichereLauf, starteLauf, weiter as laufWeiter } from '../../src/modules/fitness/ausdauer'
import { gymWoche, kraftIndex, neueBestwerte, sitzungen, verlaufPunkte } from '../../src/modules/fitness/fortschritt'
import { ausdauerPlanFuerWoche, gymPlanFuerWoche, neuesProgramm, programmWoche, wochenTage } from '../../src/modules/fitness/programme'
import { ausdauerPaket, schalteHeute } from '../../src/modules/fitness/ausdauerUhr'
import { einheitVonUhr, speichereVonUhr, uhrPaket } from '../../src/modules/fitness/gym/uhr'
import { beendeTraining, satzText, schlageBewertungVor, standardUebungenAnlegen, starteTraining, uebungNachName, uebungTauschen, volumen, zielStand } from '../../src/modules/fitness/gym/daten'
// ---------- Mini-Testwerkzeug ----------
let fehler = 0
function pruefe(name: string, ist: unknown, soll: unknown) {
  const ok = JSON.stringify(ist) === JSON.stringify(soll)
  if (!ok) fehler++
  console.log(`${ok ? '  ✓' : '  ✗'} ${name}${ok ? '' : `  → ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`}`)
}
const ungefaehr = (x: number, stellen = 2) => Math.round(x * 10 ** stellen) / 10 ** stellen

/** Zeitpunkt mit Zeitzone wie vom Kurzbefehl, z. B. "2026-10-12T23:00:00+02:00" (lokale Zeit). */
function zeit(tag: string, uhr: string) {
  const d = new Date(`${tag}T${uhr}:00`)
  const min = -d.getTimezoneOffset()
  const vz = min >= 0 ? '+' : '-'
  const z = (n: number) => String(Math.floor(Math.abs(n))).padStart(2, '0')
  return `${tag}T${uhr}:00${vz}${z(min / 60)}:${z(min % 60)}`
}
const H = heute()
const GESTERN = tagPlus(H, -1)
const zeile = (o: object) => JSON.stringify(o)
const termin = (titel: string, tag: string, uhr: string, kalender: string) => zeile({ typ: 'termin', titel, start: zeit(tag, uhr), kalender })
const health = (art: string, start: string, ende: string, wert: string, einheit?: string) => zeile({ typ: 'health', art, start, ende, wert, einheit })

// ---------- 1. Zahlen lesen ----------
console.log('\n1. Zahlen und Einheiten')
pruefe('"72,4 kg"', leseZahl('72,4 kg'), 72.4)
pruefe('"8.432"', leseZahl('8.432'), 8432)
pruefe('"1.234,5 kcal"', leseZahl('1.234,5 kcal'), 1234.5)
pruefe('"1,234.5"', leseZahl('1,234.5'), 1234.5)
pruefe('"0,18"', leseZahl('0,18'), 0.18)
pruefe('"18 %"', leseZahl('18 %'), 18)
pruefe('"abc" = keine Zahl', Number.isNaN(leseZahl('abc')), true)
pruefe('Größe "1,82 m" -> cm', inStandardEinheit('groesse', 1.82, 'm 1,82 m'), 182)
pruefe('Größe "182 cm"', inStandardEinheit('groesse', 182, 'cm'), 182)
pruefe('KFA 0,18 -> 18 %', inStandardEinheit('kfa', 0.18, ''), 18)
pruefe('KFA 18 %', inStandardEinheit('kfa', 18, '%'), 18)
pruefe('Wasser 1,5 l -> ml', inStandardEinheit('wasser', 1.5, 'l'), 1500)
pruefe('Wasser 500 mL', inStandardEinheit('wasser', 500, 'mL'), 500)
pruefe('Gewicht 72400 g -> kg', inStandardEinheit('gewicht', 72400, 'g'), 72.4)

// ---------- 2. Schlaf: Phasen und Index ----------
console.log('\n2. Schlaf')
const phasen = [
  { start: zeit(GESTERN, '22:30'), ende: zeit(H, '07:00'), phase: 'bett' as const },
  { start: zeit(GESTERN, '23:00'), ende: zeit(H, '06:45'), phase: 'schlafend' as const }, // iPhone, doppelt zur Uhr
  { start: zeit(GESTERN, '23:00'), ende: zeit(H, '01:00'), phase: 'kern' as const },
  { start: zeit(H, '01:00'), ende: zeit(H, '02:00'), phase: 'tief' as const },
  { start: zeit(H, '02:00'), ende: zeit(H, '03:00'), phase: 'rem' as const },
  { start: zeit(H, '03:00'), ende: zeit(H, '03:15'), phase: 'wach' as const },
  { start: zeit(H, '03:15'), ende: zeit(H, '06:45'), phase: 'kern' as const },
]
const [nacht] = naechte(phasen)
pruefe('Nacht gehört zu heute', nacht.datum, H)
pruefe('Schlaf 7,5 h ("Schlafend" vom iPhone ignoriert, Wach/Im Bett zählen nicht)', nacht.schlafMin / 60, 7.5)
pruefe('Wachzeit 15 min', nacht.minuten.wach, 15)
const idx = schlafIndex(nacht, 8, [])
pruefe('Schlafindex (37,5 + 16,7 + 11,25 + 20 ≈ 85)', idx.wert, 85)
const nurSchlafend = naechte([{ start: zeit(GESTERN, '23:00'), ende: zeit(H, '07:00'), phase: 'schlafend' }])[0]
pruefe('Ohne Phasen: nur Dauer + Regelmäßigkeit (8 h von 8 h = 100)', schlafIndex(nurSchlafend, 8, []).wert, 100)

// ---------- 3. Erster Import: alles in Ordnung ----------
console.log('\n3. Erster Import (Termine, Aufgaben, Health)')
// Vorher: ein Termin aus einem Import VOR dem Update (alte ID ohne Kalender, mit Ziel verknüpft),
// ein in Life angelegter Termin, ein vergangener Termin und ein selbst eingetragener Schlaf mit Sternen.
const morgen = tagPlus(H, 1)
await db.termine.put({ id: `kal:Mathe|${new Date(zeit(morgen, '08:00')).toISOString().slice(0, 16)}`, quelle: 'kalender', titel: 'Mathe', start: new Date(zeit(morgen, '08:00')).toISOString(), zielId: 'abi' })
await db.termine.put({ id: 'kal:Selbst angelegt|x', quelle: 'manuell', titel: 'Selbst angelegt', start: new Date(zeit(tagPlus(H, 2), '10:00')).toISOString(), sync: 'ausstehend' })
await db.termine.put({ id: 'apple:Schule|Alt|x', quelle: 'kalender', titel: 'Vergangen', start: new Date(zeit(tagPlus(H, -3), '10:00')).toISOString(), kalender: 'Schule' })
await db.schlaf.put({ datum: H, stunden: 6, qualitaet: 4, quelle: 'manuell' })

const import1 = [
  termin('Mathe', morgen, '08:00', 'Schule'),
  termin('Training', tagPlus(H, 3), '17:30', 'Sport'),
  termin('Kino', tagPlus(H, 5), '20:00', 'Privat'),
  zeile({ typ: 'aufgabe', titel: 'Referat üben', faellig: tagPlus(H, 4) }),
  zeile({ typ: 'aufgabe', titel: 'Vokabeln' }),
  health('schritte', zeit(GESTERN, '00:00'), zeit(H, '00:00'), '8.432', 'count'),
  health('schritte', zeit(H, '00:00'), zeit(morgen, '00:00'), '3120 count'),
  ...phasen.map((p) => health('schlaf', p.start, p.ende, { bett: 'Im Bett', schlafend: 'Schlafend', kern: 'Kern', tief: 'Tief', rem: 'REM', wach: 'Wach' }[p.phase])),
  health('gewicht', zeit(H, '07:30'), zeit(H, '07:30'), '72,4 kg', 'kg'),
  health('groesse', zeit(H, '07:30'), zeit(H, '07:30'), '1,82', 'm'),
  health('kfa', zeit(H, '07:30'), zeit(H, '07:30'), '0,18'),
  health('wasser', zeit(H, '00:00'), zeit(morgen, '00:00'), '1,5 l'),
  health('alkohol', zeit(GESTERN, '00:00'), zeit(H, '00:00'), '2'),
  health('kalorien', zeit(H, '00:00'), zeit(morgen, '00:00'), '2.150 kcal'),
  health('protein', zeit(H, '00:00'), zeit(morgen, '00:00'), '120,5 g'),
  health('kohlenhydrate', zeit(H, '00:00'), zeit(morgen, '00:00'), '260'),
  health('fett', zeit(H, '00:00'), zeit(morgen, '00:00'), '70,2'),
  health('puls', zeit(H, '08:00'), zeit(H, '08:00'), '62', 'count/min'),
  health('Herzfrequenz', zeit(H, '09:00'), zeit(H, '09:00'), '1,2', 'count/s'), // 72 pro Minute
  health('ruhepuls', zeit(H, '06:00'), zeit(H, '06:00'), '52 count/min'),
  health('blutdruck', zeit(H, '08:00'), zeit(H, '08:00'), '120'), // unbekannte Art
].join('\n')

const erg1 = await importiere(leseImportText(import1))
console.log('   Meldung: ' + zusammenfassung(erg1).join(' | '))
pruefe('Termine: 2 neu, 1 aktualisiert (alter Mathe-Eintrag übernommen), 0 gelöscht', [erg1.termine.neu, erg1.termine.aktualisiert, erg1.termine.geloescht], [2, 1, 0])
const mathe = (await db.termine.toArray()).filter((t) => t.titel === 'Mathe')
pruefe('Mathe nur einmal, neue ID mit Kalender, Ziel bleibt', mathe.map((t) => [t.id.startsWith('apple:Schule|'), t.zielId]), [[true, 'abi']])
pruefe('Selbst angelegter Termin bleibt', !!(await db.termine.get('kal:Selbst angelegt|x')), true)
pruefe('Aufgaben: 2 neu', erg1.aufgaben.neu, 2)
pruefe('Health: 22 Werte neu (auch zwei Schlafphasen mit gleichem Start)', erg1.health.neu, 22)
pruefe('Unbekannte Art "blutdruck" gespeichert und gemeldet', [(await db.health.where('art').equals('blutdruck').count()), erg1.hinweise.some((h) => h.includes('blutdruck'))], [1, true])
pruefe('Puls: Tagesdurchschnitt 67 aus 62 und 72, Ruhepuls 52', [tageswerte(await ladeHealth('puls', H, H), 'puls').get(H), tageswerte(await ladeHealth('ruhepuls', H, H), 'ruhepuls').get(H)], [67, 52])
await importiere(leseImportText([health('ruhepuls', zeit(GESTERN, '00:00'), zeit(GESTERN, '00:00'), '0', 'count/min'), health('puls', zeit(H, '10:00'), zeit(H, '10:00'), '0', 'count/min')].join('\n')))
pruefe('Puls 0 (Tag ohne Messung) wird ignoriert', [tageswerte(await ladeHealth('ruhepuls', GESTERN, H), 'ruhepuls').size, tageswerte(await ladeHealth('puls', H, H), 'puls').get(H)], [1, 67])
pruefe('Schritte gestern 8432', (await db.schritte.get(GESTERN))?.anzahl, 8432)
pruefe('Schlaf heute 7,5 h aus Health, Sterne bleiben', await db.schlaf.get(H), { datum: H, stunden: 7.5, qualitaet: 4, quelle: 'health' })
pruefe('Gewicht 72,4 kg (aus Health)', await db.gewicht.get(H), { datum: H, kg: 72.4, quelle: 'health' })
const werte = Object.fromEntries((await db.health.where('tag').equals(H).toArray()).filter((w) => w.wert !== undefined).map((w) => [w.art, w.wert]))
pruefe('Größe 182 cm, KFA 18 %, Wasser 1500 ml, Kalorien 2150, Protein 120,5', [werte.groesse, werte.kfa, werte.wasser, werte.kalorien, werte.protein], [182, 18, 1500, 2150, 120.5])
const farben = await holeEinstellung<Record<string, string>>('kalenderFarben', {})
pruefe('Kalender bekommen verschiedene Farben', new Set([farben.Schule, farben.Sport, farben.Privat]).size, 3)

// ---------- 4. Zweiter Import: Termin gelöscht und einer verschoben ----------
console.log('\n4. Zweiter Import: "Training" gelöscht, "Kino" verschoben, Schritte aktualisiert')
const import2 = [
  termin('Mathe', morgen, '08:00', 'Schule'),
  termin('Kino', tagPlus(H, 6), '20:00', 'Privat'), // verschoben
  health('schritte', zeit(H, '00:00'), zeit(morgen, '00:00'), '5.020'), // gleicher Start -> ersetzen
].join('\n')
const erg2 = await importiere(leseImportText(import2))
console.log('   Meldung: ' + zusammenfassung(erg2).join(' | '))
pruefe('Termine: 1 neu, 1 aktualisiert, 2 gelöscht', [erg2.termine.neu, erg2.termine.aktualisiert, erg2.termine.geloescht], [1, 1, 2])
pruefe('Vergangener Termin bleibt', (await db.termine.toArray()).some((t) => t.titel === 'Vergangen'), true)
pruefe('Selbst angelegter Termin bleibt', !!(await db.termine.get('kal:Selbst angelegt|x')), true)
pruefe('Schritte heute ersetzt statt verdoppelt (5020)', [(await db.schritte.get(H))?.anzahl, await db.health.where('[art+tag]').equals(['schritte', H]).count()], [5020, 1])
pruefe('Health: 1 aktualisiert', [erg2.health.neu, erg2.health.aktualisiert], [0, 1])

// ---------- 5. Kaputte Zeilen ----------
console.log('\n5. Import mit kaputten Zeilen')
const import3 = [
  termin('Mathe', morgen, '08:00', 'Schule'), // "Kino" fehlt -> würde gelöscht, aber Schutz greift
  '{"typ":"termin","titel":"Kaputt","start":"2026-10-20T10:00:00+02:00"', // Klammer fehlt
  '{"typ":"health","art":"gewicht","wert":72,4}', // Komma-Zahl ohne Anführungszeichen
  'hallo welt',
  zeile({ typ: 'health', art: 'gewicht', wert: '71,9 kg' }), // ohne Start
  zeile({ typ: 'health', art: 'wasser', start: zeit(GESTERN, '00:00'), wert: 'viel' }), // keine Zahl
  health('wasser', zeit(GESTERN, '00:00'), zeit(H, '00:00'), '2.000 ml'),
].join('\n')
const erg3 = await importiere(leseImportText(import3))
console.log('   Meldung:\n     ' + zusammenfassung(erg3).join('\n     '))
pruefe('Kein Termin gelöscht (Schutz wegen unlesbarer Zeilen)', [erg3.termine.geloescht, (await db.termine.toArray()).some((t) => t.titel === 'Kino')], [0, true])
pruefe('3 unlesbare Zeilen gemeldet', erg3.hinweise.some((h) => h.startsWith('3 Zeilen nicht lesbar')), true)
pruefe('2 Health-Zeilen übersprungen (ohne Start, ohne Zahl)', erg3.hinweise.some((h) => h.startsWith('2 Health-Zeilen')), true)
pruefe('Gültige Zeile trotzdem importiert (Wasser 2000 ml)', (await db.health.get(`wasser|${new Date(zeit(GESTERN, '00:00')).toISOString().slice(0, 19)}`))?.wert, 2000)

// ---------- 6. Import ganz ohne Termine ----------
console.log('\n6. Import ohne Termine (nur Health)')
const erg4 = await importiere(leseImportText(health('schritte', zeit(H, '00:00'), zeit(morgen, '00:00'), '6000')))
pruefe('Nichts gelöscht + Hinweis', [erg4.termine.geloescht, (await db.termine.count()) > 0, erg4.hinweise.some((h) => h.startsWith('Keine Termine im Import'))], [0, true, true])

// ---------- 7. Gar nichts lesbar ----------
console.log('\n7. Völlig kaputter Text')
try {
  leseImportText('das ist kein JSON')
  pruefe('Fehler erwartet', 'kein Fehler', 'ImportFehler')
} catch (e) {
  pruefe('ImportFehler mit Zeilennummer', [(e as Error).name, (e as { zeile?: number }).zeile], ['ImportFehler', 1])
}

// ---------- 8. Projekte: Filter, Sortierung, eigene Reihenfolge, Unteraufgaben ----------
console.log('\n8. Projekte')
const projekt = (id: string, titel: string, status: Projekt['status'], extra: Partial<Projekt> = {}): Projekt => ({ id, titel, status, ...extra })
const pA = projekt('a', 'Website', 'Aktiv', { deadline: tagPlus(H, 20), geaendert: '2026-10-01T10:00:00Z', zielId: 'z1' })
const pB = projekt('b', 'Bewerbung', 'Aktiv', { deadline: H, geaendert: '2026-10-05T10:00:00Z' })
const pC = projekt('c', 'Gitarre', 'Pausiert')
const pD = projekt('d', 'Alte Idee', 'Idee')
const pE = projekt('e', 'Umzug', 'Fertig', { deadline: H })
const alleP = [pA, pB, pC, pD, pE]
const titelVon = (l: Projekt[]) => l.map((p) => p.titel)
pruefe('Filter Aktiv', titelVon(alleP.filter((p) => passt(p, 'Aktiv', ''))), ['Website', 'Bewerbung'])
pruefe('Filter Erledigt = Status Fertig', titelVon(alleP.filter((p) => passt(p, 'Erledigt', ''))), ['Umzug'])
pruefe('Deadline diese Woche (ohne Erledigte)', titelVon(alleP.filter((p) => passt(p, 'Deadline diese Woche', ''))), ['Bewerbung'])
pruefe('Filter nach Ziel', titelVon(alleP.filter((p) => passt(p, 'Alle', 'z1'))), ['Website'])
pruefe('Sortierung Deadline (ohne Deadline ans Ende)', titelVon(sortiere(alleP, 'deadline', () => 0)), ['Bewerbung', 'Umzug', 'Website', 'Alte Idee', 'Gitarre'])
pruefe('Sortierung Zuletzt bearbeitet', titelVon(sortiere(alleP, 'zuletzt', () => 0)).slice(0, 2), ['Bewerbung', 'Website'])
await db.projekte.bulkPut(alleP)
// Eigene Reihenfolge (anfangs nach Name), während nur "Aktiv" sichtbar ist: Website vor Bewerbung ziehen
await speichereReihenfolge(alleP, [pA, pB])
const geordnet = sortiere(await db.projekte.toArray(), 'eigene', () => 0)
pruefe('Eigene Reihenfolge: nur die sichtbaren tauschen ihre Plätze', titelVon(geordnet), ['Alte Idee', 'Website', 'Gitarre', 'Umzug', 'Bewerbung'])
// Unteraufgaben: Löschen einer Aufgabe löscht ihre Unteraufgaben mit, Fortschritt zählt alle
await neueAufgabe('a', 'Design')
const design = (await db.projektAufgaben.where('projektId').equals('a').toArray())[0]
await neueAufgabe('a', 'Farben wählen', design.id)
await neueAufgabe('a', 'Logo', design.id)
const unter = await db.projektAufgaben.where('elternId').equals(design.id).toArray()
await schalteAufgabe(unter[0])
const fA = fortschritt(pA, await db.projektAufgaben.toArray(), [])
pruefe('Fortschritt zählt Aufgaben + Unteraufgaben (1 von 3)', [fA.erledigt, fA.alle], [1, 3])
pruefe('Bearbeiten setzt "Zuletzt bearbeitet"', ((await db.projekte.get('a'))?.geaendert ?? '') > '2026-10-01T10:00:00Z', true)
await loescheAufgabe(design)
pruefe('Aufgabe löschen löscht Unteraufgaben mit', await db.projektAufgaben.where('projektId').equals('a').count(), 0)
pruefe('Ziel-Filter: 100 % = Erreicht, 80 % = Offen', [zielPasst(100, 'Erreicht'), zielPasst(80, 'Erreicht'), zielPasst(80, 'Offen'), zielPasst(100, 'Offen'), zielPasst(50, 'Alle')], [true, false, true, false, true])

// ---------- 9. Mehrtägige Termine ----------
console.log('\n9. Mehrtägige Termine')
const iso = (tag: string, uhr: string) => new Date(zeit(tag, uhr)).toISOString()
const T1 = tagPlus(H, 10)
const urlaub = { start: iso(T1, '00:00'), ende: iso(tagPlus(T1, 2), '23:59'), ganztaegig: true } // 3 Tage ganztägig
const urlaubMitternacht = { start: iso(T1, '00:00'), ende: iso(tagPlus(T1, 3), '00:00'), ganztaegig: true } // Ende 00:00 = Vortag
const fahrt = { start: iso(T1, '20:00'), ende: iso(tagPlus(T1, 2), '10:00') } // Fr 20:00 bis So 10:00
const normal = { start: iso(T1, '08:00'), ende: iso(T1, '09:30') }
pruefe('Ganztägig 3 Tage -> 3 Tage', tageDesTermins(urlaub).length, 3)
pruefe('Ende genau 00:00 zählt nicht mit', tageDesTermins(urlaubMitternacht).length, 3)
pruefe('Normaler Termin -> 1 Tag', tageDesTermins(normal), [T1])
pruefe('Fahrt liegt auch am mittleren Tag', liegtAm(fahrt, tagPlus(T1, 1)), true)
pruefe('Fahrt: Mitte ganztägig, Anfang nicht', [ganztaegigAm(fahrt, tagPlus(T1, 1)), ganztaegigAm(fahrt, T1)], [true, false])
pruefe('Fahrt: Uhrzeiten pro Tag', [zeitAm(fahrt, T1).von, zeitAm(fahrt, tagPlus(T1, 2)).von], ['ab 20:00', 'bis 10:00'])
pruefe('Normaler Termin: von–bis', zeitAm(normal, T1), { von: '08:00', bis: '09:30' })
pruefe('Tag 2 von 3', tagNummer(urlaub, tagPlus(T1, 1)), 'Tag 2 von 3')

// ---------- 10. Fokus-Timer ----------
console.log('\n10. Fokus-Timer')
const Z = STANDARD_ZEITEN // 25 / 5 / 15 min, lange Pause nach 4 Runden
const t0 = Date.parse('2026-10-13T10:00:00Z')
const minute = 60_000
pruefe('Phasen: Fokus -> Pause, Runde 4 -> lange Pause, danach Runde 1', [naechstePhase('fokus', 1, Z), naechstePhase('fokus', 4, Z), naechstePhase('pause', 1, Z), naechstePhase('langePause', 4, Z)], [
  { phase: 'pause', runde: 1 },
  { phase: 'langePause', runde: 4 },
  { phase: 'fokus', runde: 2 },
  { phase: 'fokus', runde: 1 },
])
const p = startePomodoro(Z, t0)
pruefe('Restzeit nach 10 min = 15 min', restMs(p, t0 + 10 * minute), 15 * minute)
// App war zu: Ende ist schon 40 min her -> gespeichert werden die geplanten 25 min, mit geplantem Ende
const fertig = phaseFertig(p, Z)
pruefe('Abgelaufene Fokusrunde zählt mit geplanter Länge', [fertig.ergebnis?.minuten, fertig.ergebnis?.ende], [25, new Date(t0 + 25 * minute).toISOString()])
pruefe('Danach ist die Pause vorbereitet (5 min, wartet auf Start)', [fertig.neu.phase, fertig.neu.bereit, fertig.neu.restMs], ['pause', true, 5 * minute])
const angehalten = anhalten(p, t0 + 10 * minute)
pruefe('Anhalten merkt sich die Restzeit', angehalten.restMs, 15 * minute)
pruefe('Weiter nach 1 h Pause: Ende = jetzt + Rest', weiter(angehalten, t0 + 70 * minute).ende, new Date(t0 + 85 * minute).toISOString())
pruefe('Pomodoro früh beenden speichert die geschaffte Zeit (10 min)', beenden(p, Z, t0 + 10 * minute)?.minuten, 10)
pruefe('Unter 1 min wird nichts gespeichert', beenden(p, Z, t0 + 30_000), undefined)
let s = starteStoppuhr(t0)
s = anhalten(s, t0 + 12 * minute)
s = weiter(s, t0 + 60 * minute)
pruefe('Stoppuhr zählt nur laufende Zeit (12 + 8 = 20 min)', beenden(s, Z, t0 + 68 * minute)?.minuten, 20)
pruefe('Uhr-Text', [uhrText(25 * minute), uhrText(3_723_000)], ['25:00', '1:02:03'])

// ---------- 11. Klausuren pro Fach ----------
console.log('\n11. Klausuren pro Fach')
const fachMathe = { id: 'm', name: 'Mathematik', farbe: '#0A84FF' }
const fachBio = { id: 'b', name: 'Biologie', farbe: '#30D158' }
pruefe('"Mathe-Klausur" gehört zu Mathematik', [istKlausurTermin('Mathe-Klausur'), passtZuFach(fachMathe, 'Mathe-Klausur')], [true, true])
pruefe('"Bio Test" gehört zu Biologie, nicht zu Mathe', [passtZuFach(fachBio, 'Bio Test'), passtZuFach(fachMathe, 'Bio Test')], [true, false])
pruefe('"Training" ist keine Klausur', istKlausurTermin('Training'), false)
const JA = ['Chemie LK Klausur', 'Vokabeltest', 'Bio Test', 'Mathe-Arbeit', 'Arbeit Chemie', 'Klassenarbeit', 'LK-Arbeit', 'Abi Mathe', 'Abitur', 'Mündliche Prüfung']
const NEIN = ['Testspiel gegen Lörrach', 'Abiball', 'Abi-Party', 'Gartenarbeit', 'Kabine putzen', 'Arbeit', 'Attest abgeben', 'Corona-Test', 'Protest']
pruefe('Klausuren erkannt', JA.filter((t) => !istKlausurTermin(t)), [])
pruefe('Keine Klausuren', NEIN.filter(istKlausurTermin), [])

// ---------- 12. Abschnitte und Notizen ----------
console.log('\n12. Abschnitte und Notizen')
await importiere(leseImportText(zeile({ typ: 'aufgabe', titel: 'Hefte kaufen', liste: 'Schule' })))
const hefte = (await db.aufgaben.toArray()).find((a) => a.titel === 'Hefte kaufen')!
await neuerAbschnitt(listenOrt('Schule'), 'Material')
const material = (await db.abschnitte.where('ort').equals(listenOrt('Schule')).toArray())[0]
await db.aufgaben.update(hefte.id, { abschnittId: material.id })
await importiere(leseImportText(zeile({ typ: 'aufgabe', titel: 'Hefte kaufen', liste: 'Schule' })))
pruefe('Abschnitt einer Erinnerung bleibt beim nächsten Import', (await db.aufgaben.get(hefte.id))?.abschnittId, material.id)
const gruppen = gruppiere([{ abschnittId: material.id }, {}, { abschnittId: 'gibt-es-nicht' }], [material])
pruefe('Gruppieren: ohne Abschnitt (auch unbekannte) zuerst, dann je Abschnitt', gruppen.map((g) => [g.abschnitt?.titel ?? '-', g.eintraege.length]), [['-', 2], ['Material', 1]])
await loescheAbschnitt(material)
pruefe('Abschnitt löschen: Erinnerung bleibt, nur ohne Abschnitt', [!!(await db.aufgaben.get(hefte.id)), (await db.aufgaben.get(hefte.id))?.abschnittId], [true, undefined])
const notizText = 'Einkauf\n- [ ] Milch\n- [x] Brot\nRest'
pruefe('Notiz: Text -> Zeilen -> Text bleibt gleich', zuText(zuZeilen(notizText)), notizText)
const notiz = { id: 'n', datum: H, text: notizText, erstellt: new Date().toISOString() }
pruefe('Notiz: Titel, Vorschau, Checkliste 1 von 2', [notizTitel(notiz), vorschauVon(notiz), checkStand(notiz)], ['Einkauf', 'Milch Brot Rest', { erledigt: 1, gesamt: 2 }])

// ---------- 13. Heute anpassen, Lernzeit, Backup-Name ----------
console.log('\n13. Heute anpassen, Lernzeit, Backup-Name')
const wahl = vervollstaendige([{ id: 'schnell', an: false }, { id: 'gibt-es-nicht' as never, an: true }, { id: 'widgets', an: true }])
pruefe('Heute: gespeicherte Reihenfolge zuerst, Unbekanntes weg, Rest hinten', [wahl.slice(0, 3), wahl.length], [[{ id: 'schnell', an: false }, { id: 'widgets', an: true }, { id: 'timer', an: true }], HEUTE_KARTEN.length])
await db.einstellungen.bulkPut([{ key: 'heuteKarten', value: [{ id: 'puls', an: true }] }, { key: 'ausgeblendeteBereiche', value: ['geld', 'hobbys'] }])
await raeumeEinmalAuf()
const nachUmbau = [(await db.einstellungen.get('ausgeblendeteBereiche'))?.value, await db.einstellungen.get('heuteKarten')]
await db.einstellungen.put({ key: 'ausgeblendeteBereiche', value: ['geld'] })
await raeumeEinmalAuf()
pruefe('Aufräumen: läuft genau einmal, eigene Wahl bleibt danach', [nachUmbau, (await db.einstellungen.get('ausgeblendeteBereiche'))?.value], [[['geld', 'hobbys', 'freunde', 'stimmung'], undefined], ['geld']])
const mathe2 = { id: 'm2', name: 'Mathematik', farbe: '#0A84FF' }
const wiwi = { id: 'w', name: 'Wirtschaft', farbe: '#30D158' }
const kommend = kommendeKlausuren(
  [mathe2, wiwi],
  [
    { id: 'k1', fachId: 'w', titel: 'Klausur 1', datum: tagPlus(H, 5) },
    { id: 'k0', fachId: 'w', titel: 'Alt', datum: tagPlus(H, -2) },
  ],
  [{ id: 't1', quelle: 'kalender', titel: 'Mathe-Klausur', start: new Date(zeit(tagPlus(H, 2), '08:00')).toISOString() }],
)
pruefe('Kommende Klausuren: nach Datum, Kalender-Klausur bekommt Fach, alte fällt weg', kommend.map((k) => [k.id, k.fach?.name]), [['t1', 'Mathematik'], ['k1', 'Wirtschaft']])
const lern = [
  { id: 'f1', datum: tagPlus(H, -1), start: '', ende: '', minuten: 25, art: 'pomodoro' as const, fachId: 'w' },
  { id: 'f2', datum: tagPlus(H, -20), start: '', ende: '', minuten: 50, art: 'pomodoro' as const, fachId: 'w' },
  { id: 'f3', datum: H, start: '', ende: '', minuten: 30, art: 'stoppuhr' as const, fachId: 'm2' },
]
pruefe('Lernzeit Wirtschaft letzte 14 Tage: 25 min (ältere zählt nicht)', lernMinuten(lern, 'w', tagPlus(H, -14)), 25)
pruefe('Backup-Datei pro Wochentag', [backupDateiName(new Date(2026, 9, 14)), backupDateiName(new Date(2026, 9, 18))], ['Life Backup Mi.json', 'Life Backup So.json'])

// ---------- 14. Schlafindex-Tipp, Erholung, Garmin-Score ----------
console.log('\n14. Schlafindex-Tipp, Erholung, Garmin-Score')
pruefe('Größter Verlust: Wachzeit (15 von 15 weg, sonst fast voll)', groessterVerlust({ wert: 60, teile: [{ name: 'Dauer', punkte: 38, max: 40 }, { name: 'Tief + REM', punkte: 20, max: 25 }, { name: 'Wachzeit', punkte: 0, max: 15 }, { name: 'Regelmäßigkeit', punkte: 20, max: 20 }] })?.name, 'Wachzeit')
pruefe('Größter Verlust unter 3 Punkten: kein Tipp nötig', groessterVerlust({ wert: 97, teile: [{ name: 'Dauer', punkte: 39, max: 40 }, { name: 'Wachzeit', punkte: 14, max: 15 }] }), null)
pruefe('Größter Verlust der Beispielnacht: Tief + REM (8,3 Punkte)', groessterVerlust(idx)?.name, 'Tief + REM')
const mitPuls = (heuteWert: number, tage: number) => {
  const m = new Map<string, number>([[H, heuteWert]])
  for (let i = 1; i <= tage; i++) m.set(tagPlus(H, -i), 52)
  return m
}
const mitTraining = (last: number) => {
  const m = new Map<string, number>()
  for (let i = 1; i <= 28; i++) m.set(tagPlus(H, -i), 100) // übliches Zwei-Tage-Pensum: 200
  m.set(tagPlus(H, -1), last / 2)
  m.set(tagPlus(H, -2), last / 2)
  return m
}
pruefe('Erholung: alles normal bei Schlaf 100 = 100', erholung(H, 100, mitPuls(52, 28), mitTraining(200)).wert, 100)
pruefe('Erholung: Ruhepuls 4 Schläge über dem Schnitt senkt (50 + 15 + 20 = 85)', erholung(H, 100, mitPuls(56, 28), mitTraining(200)).wert, 85)
pruefe('Erholung: nur 6 Pulstage werden ignoriert (nur Schlaf + Training)', erholung(H, 100, mitPuls(70, 6), mitTraining(200)).teile.map((t) => t.name), ['Schlaf', 'Training'])
pruefe('Erholung: dreifache Trainingslast = 0 von 20 Punkten', erholung(H, 100, mitPuls(52, 28), mitTraining(600)).wert, 80)
pruefe('Erholung: erst seit 10 Tagen Training, zählt noch nicht', erholung(H, 100, new Map(), new Map([[tagPlus(H, -10), 300], [tagPlus(H, -1), 500]])).teile.map((t) => t.name), ['Schlaf'])
pruefe('Erholung: ohne Puls und Training zählt nur der Schlaf', erholung(H, 70, new Map(), new Map()), { wert: 70, teile: [{ name: 'Schlaf', info: '70 von 100' }] })
await db.schlaf.put({ datum: H, stunden: 7.5, garminScore: 81, quelle: 'health' })
await importiere(leseImportText(import1))
pruefe('Garmin-Score übersteht erneuten Import (Health-Phasen)', (await db.schlaf.get(H))?.garminScore, 81)
await importiere({ schlaf: [{ datum: H, stunden: 7 }] })
pruefe('Garmin-Score übersteht erneuten Import (Tageswert)', (await db.schlaf.get(H))?.garminScore, 81)

// ---------- 15. Weitere Werte von der Uhr (Garmin über Apple Health) ----------
console.log('\n15. Weitere Werte von der Uhr')
pruefe('Namen werden erkannt (deutsch/englisch)', ['Aktive Energie', 'Ruheenergie', 'Gehen + Laufen Distanz', 'Stockwerke', 'Herzfrequenzvariabilität', 'Blutsauerstoff', 'Atemfrequenz', 'Blutdruck systolisch', 'Blutdruck diastolisch', 'Achtsamkeitsminuten', 'VO2max', 'Resting Energy', 'Flights Climbed', 'Oxygen Saturation'].map(healthArt), ['aktivEnergie', 'ruheEnergie', 'distanz', 'stockwerke', 'hrv', 'sauerstoff', 'atemfrequenz', 'blutdruckSys', 'blutdruckDia', 'achtsamkeit', 'vo2max', 'ruheEnergie', 'stockwerke', 'sauerstoff'])
pruefe('Einheiten: 8.432 m = 8,43 km · 0,97 = 97 % · 2.100 kJ = 502 kcal', [ungefaehr(inStandardEinheit('distanz', 8432, 'm')), inStandardEinheit('sauerstoff', 0.97, ''), Math.round(inStandardEinheit('aktivEnergie', 2100, 'kJ'))], [8.43, 97, 502])
await importiere(leseImportText([
  health('aktivEnergie', zeit(H, '00:00'), zeit(H, '23:59'), '612 kcal'),
  health('distanz', zeit(H, '00:00'), zeit(H, '23:59'), '6,4 km'),
  health('hrv', zeit(H, '03:00'), zeit(H, '03:00'), '48 ms'),
  health('hrv', zeit(H, '04:00'), zeit(H, '04:00'), '56 ms'),
  health('sauerstoff', zeit(H, '04:00'), zeit(H, '04:00'), '0,96'),
  health('achtsamkeit', zeit(H, '20:00'), zeit(H, '20:12'), ''),
].join('\n')))
const tw = async (art: Parameters<typeof tageswerte>[1]) => tageswerte(await ladeHealth(art, H, H), art).get(H)
pruefe('Aktive Energie 612, Distanz 6,4 km, HRV Ø 52, SpO2 96 %, Achtsamkeit 12 min', [await tw('aktivEnergie'), await tw('distanz'), await tw('hrv'), await tw('sauerstoff'), await tw('achtsamkeit')], [612, 6.4, 52, 96, 12])

// ---------- 16. Garmin direkt (über den Worker) ----------
console.log('\n16. Garmin direkt')
{
  const G = tagPlus(H, -1)
  const ROH = {
    tage: [{ calendarDate: G, movement: { steps: { value: 8000 }, floorsAscended: { value: 9 }, distance: { value: 6400 } }, calories: { burnedActive: 300 }, heartRate: { restingValue: 55 }, stress: { avgLevel: 25 }, bodyBattery: { minValue: 20, maxValue: 88, latestValue: 40 } }],
    schlaf: { liste: [{ calendarDate: G, sleepTimeSeconds: 27000, sleepScores: { overall: { value: 81 } } }] },
    hrv: [{ calendarDate: G, lastNightAvg: 50 }, { calendarDate: tagPlus(H, -2), lastNightAvg: null }],
    aktivitaeten: [
      { activityId: 1, activityType: { typeKey: 'running' }, startTimeGMT: `${G} 08:00:00`, duration: 1800.4, distance: 5012.3, averageHR: 150, activityName: 'Morgenlauf' },
      { activityId: 2, activityType: { typeKey: 'strength_training' }, startTimeGMT: `${G} 16:00:00`, duration: 3600 },
      { activityId: 3, activityType: { typeKey: 'motorcycling' }, startTimeGMT: `${G} 18:00:00`, duration: 3600 },
    ],
  }
  const tage = lieseTage(ROH)
  pruefe('Tageswerte gelesen (Ruhepuls, Schritte, Energie, Stockwerke, Distanz, Body Battery, Stress, HRV)', tage, [{ tag: G, werte: { ruhepuls: 55, schritte: 8000, aktivEnergie: 300, stockwerke: 9, distanz: 6.4, bodyBattery: 88, bodyBatteryMin: 20, bodyBatteryJetzt: 40, stress: 25, hrv: 50 }, schlafMin: 450, schlafScore: 81 }])
  pruefe('Leere Antwort ergibt keine Tage', lieseTage({ tage: null, schlaf: [], hrv: undefined }), [])
  const akt = lieseAktivitaeten(ROH.aktivitaeten)
  pruefe('Aktivitäten: Laufen 30 min 5,01 km Puls 150, Kraft = Gym, Motorrad übersprungen', akt.map((a) => [a.art, a.dauerMin, a.distanzKm ?? null, a.pulsSchnitt ?? null]), [['Laufen', 30, 5.01, 150], ['Gym', 60, null, null]])
  pruefe('Worker-Adresse: ohne https wird ergänzt, http abgelehnt', [pruefeWorkerUrl(' garmin.x.workers.dev/ '), (() => { try { pruefeWorkerUrl('http://garmin.x.workers.dev'); return 'ok' } catch { return 'abgelehnt' } })()], ['https://garmin.x.workers.dev', 'abgelehnt'])
  const jetzt = new Date(2026, 0, 30, 12).getTime()
  pruefe('Zeitraum: erstes Mal 4 Wochen, danach ab 3 Tage vorher', [abgleichZeitraum(undefined, jetzt), abgleichZeitraum(jetzt - 3_600_000, jetzt).von], [{ von: '2026-01-03', bis: '2026-01-30' }, '2026-01-26'])

  // Selbst eingetragener Lauf 10 Minuten später -> wird ergänzt statt doppelt
  const eigenerStart = new Date(Date.parse(`${G}T08:00:00Z`) + 10 * 60_000).toISOString()
  await db.workouts.put({ id: 'eigen-lauf', quelle: 'manuell', art: 'Laufen', start: eigenerStart, dauerMin: 28, anstrengung: 7 })
  pruefe('Passendes eigenes Workout wird gefunden', passendesWorkout(akt[0], await db.workouts.toArray())?.id, 'eigen-lauf')
  // Health-Schritte desselben Tages (Garmin schreibt auch nach Health) dürfen nicht doppelt zählen
  await importiere(leseImportText(health('schritte', zeit(G, '00:00'), zeit(G, '23:59'), '7990')))
  const e1 = await speichereGarmin(ROH)
  pruefe('Abgleich: 1 Tag, 1 neues Workout, 1 ergänzt', [e1.tage, e1.neueWorkouts, e1.ergaenzteWorkouts], [1, 1, 1])
  const lauf = await db.workouts.get('eigen-lauf')
  pruefe('Eigener Lauf: Garmin-Dauer und Puls, eigene Anstrengung bleibt', [lauf?.garminId, lauf?.dauerMin, lauf?.pulsSchnitt, lauf?.anstrengung], ['1', 30, 150, 7])
  pruefe('Schritte: Garmin-Wert zählt, Health-Wert nicht zusätzlich', [tageswerte(await ladeHealth('schritte', G, G), 'schritte').get(G), (await db.schritte.get(G))?.anzahl], [8000, 8000])
  pruefe('Schlaf 7,5 h mit Garmin-Score 81', [(await db.schlaf.get(G))?.stunden, (await db.schlaf.get(G))?.garminScore, (await db.schlaf.get(G))?.quelle], [7.5, 81, 'garmin'])
  const e2 = await speichereGarmin(ROH)
  pruefe('Zweiter Abgleich: nichts doppelt', [e2.neueWorkouts, e2.ergaenzteWorkouts, (await db.workouts.filter((w) => !!w.garminId).count())], [0, 0, 2])
}

// ---------- 16b. Körper: Pulskurve, VO2max, Ruhepuls, Einflüsse ----------
console.log('\n16b. Körper')
{
  const t0 = Date.parse('2026-12-20T00:00:00Z')
  const M = 60_000
  const p = liesePuls({ minHeartRate: 48, maxHeartRate: 150, heartRateValueDescriptors: [{ key: 'timestamp', index: 0 }, { key: 'heartrate', index: 1 }], heartRateValues: [[t0, 50], [t0 + 2 * M, 54], [t0 + 8 * M, null], [t0 + 13 * M, 60]] })
  pruefe('Pulskurve: 6-Minuten-Schnitt, Lücke bleibt Lücke', [p?.punkte.map((x) => x.puls), p?.min, p?.max], [[52, null, 60], 48, 150])
  pruefe('Pulskurve: ohne Messung null', [liesePuls({ heartRateValues: null }), liesePuls(null), liesePuls({ heartRateValues: [[t0, null]] })], [null, null, null])
  pruefe('VO2max: genauer Wert, Rad zählt nicht', [...lieseVo2([{ generic: { calendarDate: '2026-12-01', vo2MaxPreciseValue: 53.44, vo2MaxValue: 53 }, cycling: null }, { generic: null, cycling: { calendarDate: '2026-12-02', vo2MaxValue: 60 } }])], [['2026-12-01', 53.4]])
  const rp = new Map(Array.from({ length: 10 }, (_, i) => [tagPlus(H, -i), i === 0 ? 50 : 54] as const))
  pruefe('Ruhepuls gegen Schnitt', [ruhepulsLage(rp, H)?.abweichung, ruhepulsLage(new Map([[H, 50]]), H)?.schnitt, ruhepulsLage(new Map([[tagPlus(H, -9), 50]]), H)], [-4, null, null])
  const tage = Array.from({ length: 30 }, (_, i) => tagPlus(H, -i))
  const hrv = new Map(tage.map((t, i) => [t, i % 3 === 0 ? 70 : 50]))
  const schlaf = new Map(tage.map((t, i) => [t, i % 3 === 0 ? 9 : i % 3 === 1 ? 7.5 : 6]))
  pruefe('Einflüsse: lange gegen kurze Nacht, Training ohne Daten fehlt', einfluesse(hrv, schlaf, new Map()).map((e) => [e.frage, e.gruppen.map((g) => [g.wert, g.tage])]), [['Schlaf', [[70, 10], [50, 10]]]])
  pruefe('Einflüsse: zu wenige Tage = nichts', einfluesse(new Map([...hrv].slice(0, 12)), schlaf, new Map()), [])
  pruefe('Pulszonen summiert', zonenSumme([{ zonenMin: [1, 2, 3, 4, 5] }, {}, { zonenMin: [10, 0, 0, 0, 0.6] }]), [11, 2, 3, 4, 6])
  pruefe('Wochenschnitt', wochenSchnitte([{ datum: 'a1', wert: 1 }, { datum: 'a2', wert: 2 }, { datum: 'b1', wert: 5 }], (t) => t[0]), [{ datum: 'a', wert: 1.5 }, { datum: 'b', wert: 5 }])
}

// ---------- 16c. Kalender-Raster ----------
console.log('\n16c. Kalender-Raster')
{
  const l = (tag: string, uhr: string) => new Date(`${tag}T${uhr}:00`).toISOString()
  const T = (id: string, a: string, au: string, b?: string, bu?: string, ganztaegig?: boolean) => ({ id, start: l(a, au), ende: b ? l(b, bu!) : undefined, ganztaegig })
  pruefe('Monat: Wochen beginnen montags, Februar 2027 hat genau 4', [wochenImMonat({ jahr: 2027, monat: 1 }).length, wochenImMonat({ jahr: 2026, monat: 11 })[0]], [4, [null, '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06']])
  pruefe('Monat blättern über das Jahr', [monatPlus({ jahr: 2026, monat: 11 }, 1), monatPlus({ jahr: 2026, monat: 0 }, -1), monatPlus({ jahr: 2026, monat: 5 }, -18)], [{ jahr: 2027, monat: 0 }, { jahr: 2025, monat: 11 }, { jahr: 2024, monat: 11 }])
  const w = wocheMit('2026-12-26')
  const urlaub = T('u', '2026-12-19', '00:00', '2026-12-24', '00:00', true)
  const s1 = spuren(w, [T('a', '2026-12-22', '10:00', '2026-12-22', '11:00'), urlaub, T('b', '2026-12-22', '08:00', '2026-12-22', '09:00')], 4)
  pruefe('Balken läuft durch, steht oben, dann nach Uhrzeit', s1.teile.map((x) => [x.t.id, x.von, x.breite, x.spur]), [['u', 0, 3, 0], ['b', 1, 1, 1], ['a', 1, 1, 2]])
  const viele = Array.from({ length: 6 }, (_, i) => T(`v${i}`, '2026-12-25', `1${i}:00`, '2026-12-25', `1${i}:30`))
  const s2 = spuren(w, viele, 4)
  pruefe('Zu voll: 3 sichtbar, +3', [s2.teile.length, s2.mehr], [3, [0, 0, 0, 0, 3, 0, 0]])
  pruefe('Genau voll: alle sichtbar', [spuren(w, viele.slice(0, 4), 4).teile.length, spuren(w, viele.slice(0, 4), 4).mehr[4]], [4, 0])
  const nacht = (tag: string) => T(`n${tag.slice(8)}`, tag, '21:30', tagPlus(tag, 1), '06:30')
  const s3 = spuren(wocheMit('2026-12-09'), [nacht('2026-12-06'), nacht('2026-12-07'), nacht('2026-12-08'), nacht('2026-12-13')], 3)
  pruefe('Nächte: volle Breite zuerst, am Rand angeschnitten', s3.teile.map((x) => [x.t.id, x.von, x.breite, x.spur, x.davor, x.danach]), [['n07', 0, 2, 0, false, false], ['n08', 1, 2, 1, false, false], ['n06', 0, 1, 1, true, false], ['n13', 6, 1, 0, false, true]])
  pruefe('Farbstreifen: ganztägig und über Nacht vor Uhrzeit', amTag('2026-12-08', [T('s', '2026-12-08', '07:45', '2026-12-08', '13:00'), nacht('2026-12-08'), T('k', '2026-12-08', '00:00', '2026-12-09', '00:00', true), nacht('2026-12-07')]).map((t) => t.id), ['n07', 'k', 'n08', 's'])
  const d1 = detailWoche(w, [urlaub, ...viele, T('v6', '2026-12-25', '20:00', '2026-12-25', '21:00'), T('v7', '2026-12-25', '21:00', '2026-12-25', '22:00')])
  pruefe('Details: 7 pro Tag, dann +1, Höhe vom vollsten Tag', [d1.kaesten.length, d1.kaesten[1].oben, d1.rest, d1.hoehe], [7, 46, [{ spalte: 4, n: 1, oben: 322 }], 336])
  pruefe('Kalenderwoche nach ISO', ['2026-12-07', '2026-12-28', '2027-01-03', '2027-01-04', '2024-12-30'].map(kalenderWoche), [50, 53, 53, 1, 1])
  const b = bloecke('2026-12-25', [T('x', '2026-12-25', '10:00', '2026-12-25', '12:00'), T('y', '2026-12-25', '11:00', '2026-12-25', '13:00'), T('z', '2026-12-25', '12:00', '2026-12-25', '13:00'), T('q', '2026-12-25', '15:00', '2026-12-25', '15:10'), T('n', '2026-12-24', '22:00', '2026-12-25', '02:00'), T('m', '2026-12-25', '23:00', '2026-12-26', '00:00'), urlaub])
  pruefe('Stundenraster: überschneidende nebeneinander, über Mitternacht, kurze mindestens 25 min', b.map((x) => [x.t.id, x.von, x.bis, x.spalte, x.spalten]), [['n', 0, 120, 0, 1], ['x', 600, 720, 0, 2], ['y', 660, 780, 1, 2], ['z', 720, 780, 0, 2], ['q', 900, 925, 0, 1], ['m', 1380, 1440, 0, 1]])
}

// ---------- 17. Garmin: Schlafphasen, Zeiten, Erholung, Warnung, Schlafenszeit, Belastung ----------
console.log('\n17. Garmin-Schlaf, Erholung, Warnung, Schlafenszeit, Belastung')
{
  const T = tagPlus(H, -3)
  const start = Date.parse(`${tagPlus(T, -1)}T22:30:00Z`)
  const ROH = {
    tage: [{ calendarDate: T, bodyBattery: { minValue: 15, maxValue: 90, latestValue: 33 } }],
    schlaf: [{ calendarDate: T, sleepTimeSeconds: 27000, deepSleepSeconds: 5400, remSleepSeconds: 6000, lightSleepSeconds: 15600, awakeSleepSeconds: 900, napTimeSeconds: 1500, sleepStartTimestampGMT: start, sleepEndTimestampGMT: start + 28_800_000, sleepScores: { overall: { value: 84 } } }],
    hrv: [{ calendarDate: T, lastNightAvg: 52, baseline: { balancedLow: 45, balancedUpper: 62 } }],
    aktivitaeten: [{ activityId: 77, activityType: { typeKey: 'running' }, startTimeGMT: `${T} 17:00:00`, duration: 3000, averageHR: 155, maxHR: 181, hrTimeInZone_1: 300, hrTimeInZone_2: 900, hrTimeInZone_3: 1200, hrTimeInZone_4: 600, hrTimeInZone_5: 0, aerobicTrainingEffect: 3.4, activityTrainingLoad: 112.6, vO2MaxValue: 54 }],
  }
  const [t] = lieseTage(ROH)
  pruefe('Phasen, Nickerchen, Zeiten', [t.tiefMin, t.remMin, t.leichtMin, t.wachMin, t.nickerchenMin, t.einschlafen, t.aufwachen], [90, 100, 260, 15, 25, new Date(start).toISOString(), new Date(start + 28_800_000).toISOString()])
  pruefe('HRV-Normalbereich und Body Battery min/zuletzt', [t.werte.hrvNormUnten, t.werte.hrvNormOben, t.werte.bodyBatteryMin, t.werte.bodyBatteryJetzt], [45, 62, 15, 33])
  const [akt] = lieseAktivitaeten(ROH.aktivitaeten)
  pruefe('Aktivität: Zonen, Max-Puls, Trainingseffekt, Last, VO2max', [akt.zonenMin, akt.pulsMax, akt.trainingseffekt, akt.garminLast, akt.vo2max], [[5, 15, 20, 10, 0], 181, 3.4, 113, 54])
  await speichereGarmin(ROH)
  const s = await db.schlaf.get(T)
  pruefe('Schlaf-Eintrag mit Phasen und Nickerchen gespeichert', [s?.tiefMin, s?.remMin, s?.nickerchenMin, s?.garminScore], [90, 100, 25, 84])
  const nacht = (await ladeNaechte(T, T))[0]
  pruefe('Garmin-Nacht für Schlafindex: Phasen da, Schlafzeit 450 min', [nacht?.datum, nacht?.hatPhasen, nacht?.schlafMin, nacht?.minuten.tief], [T, true, 450, 90])
  const ohneZeit = nachtAusGarmin({ datum: T, stunden: 7.5, tiefMin: 90, remMin: 100, leichtMin: 260, wachMin: 15 })!
  pruefe('Schlafindex ohne Einschlafzeit: Regelmäßigkeit fällt weg', schlafIndex(ohneZeit, 8, []).teile.map((x) => x.name), ['Dauer', 'Tief + REM', 'Wachzeit'])
  pruefe('Ohne Phasen keine Garmin-Nacht', nachtAusGarmin({ datum: T, stunden: 7 }), null)

  // Erholung mit HRV und Body Battery; ohne diese bleibt alles wie vorher
  const puls28 = new Map(Array.from({ length: 29 }, (_, i) => [tagPlus(H, -i), 52] as [string, number]))
  pruefe('Erholung ohne Extras unverändert (Schlaf 100, Puls normal) = 100', erholung(H, 100, puls28, new Map()).wert, 100)
  const norm = new Map([[H, [45, 62] as [number, number]]])
  pruefe('Erholung: HRV im Normalbereich + Battery 90 = 158 von 160 Punkten = 99', erholung(H, 100, puls28, new Map(), { hrv: new Map([[H, 50]]), hrvNorm: norm, bodyBattery: new Map([[H, 90]]) }).wert, 99)
  pruefe('Erholung: HRV 25 % unter Normalbereich = 0 HRV-Punkte (80 von 140 = 57)', erholung(H, 100, puls28, new Map(), { hrv: new Map([[H, 33]]), hrvNorm: norm }).wert, 57)

  // Warnung
  const erhoeht = new Map(puls28)
  erhoeht.set(H, 58)
  erhoeht.set(tagPlus(H, -1), 58)
  pruefe('Warnung: Ruhepuls 2 Tage +6', warnung(H, erhoeht)?.startsWith('Dein Ruhepuls ist seit 2 Tagen'), true)
  pruefe('Keine Warnung bei normalem Puls', warnung(H, puls28), null)
  const leicht = new Map(puls28)
  leicht.set(H, 55)
  pruefe('Warnung: Puls +3 und HRV unter normal', warnung(H, leicht, new Map([[H, 40]]), norm)?.startsWith('Ruhepuls erhöht'), true)

  // Schlafenszeit: Sonntag -> Montag ist Schultag
  const sonntag = '2027-01-10' // letzter Ferientag, Montag ist wieder Schule
  pruefe('Schlafenszeit So: Weckzeit Mo 06:30, Ziel 8 h -> 22:15', schlafenszeit(sonntag, { schule: '06:30', frei: '09:00' }, 8), { uhr: '22:15', weckzeit: '06:30', morgenSchule: true })
  pruefe('Schlafenszeit Fr: Weckzeit Sa 09:00 -> 00:45', schlafenszeit('2026-12-25', { schule: '06:30', frei: '09:00' }, 8).uhr, '00:45')
  pruefe('Ø Uhrzeit über Mitternacht (23:40 und 00:20 -> 00:00)', schnittUhrzeit([new Date(2026, 0, 1, 23, 40).toISOString(), new Date(2026, 0, 2, 0, 20).toISOString()]), '00:00')
  pruefe('uhrAus(-30) = 23:30', uhrAus(-30), '23:30')

  // Belastung
  pruefe('Belastung: Zonen 5/15/20/10/0 = 5+30+60+50 = 145', belastung({ dauerMin: 50, zonenMin: [5, 15, 20, 10, 0] }), 145)
  pruefe('Belastung: Ø Puls 150 (Zone 3) × 40 min = 120', belastung({ dauerMin: 40, pulsSchnitt: 150 }), 120)
  pruefe('Belastung: Anstrengung 6 × 60 min = 180, ohne Angabe 150', [belastung({ dauerMin: 60, anstrengung: 6 }), belastung({ dauerMin: 60 })], [180, 150])
  pruefe('Belastung: Gym mit niedrigem Puls zählt nach Anstrengung, Laufen nicht', ['Gym', 'Laufen'].map((art) => belastung({ art, dauerMin: 60, zonenMin: [50, 10, 0, 0, 0], anstrengung: 8 })), [240, 70])
  pruefe('Belastung: Schwimmen vom 27.12. = 139 Punkte = 50 von 100', [belastung({ art: 'Schwimmen', dauerMin: 57, zonenMin: [12.4, 10.3, 24, 6.8, 0] }), tagesBelastung(139)], [139, 50])
  pruefe('Tagesbelastung: 0, 120, 300 Punkte, nie über 100', [0, 120, 300, 9999].map(tagesBelastung), [0, 45, 78, 100])
  pruefe('Wochenbewertung: 1,5-fach = zu viel, 1,0 = genau richtig, ohne Vergleich = zu wenig Daten', [wochenBewertung(600, [400, 400, 400, 400]).bewertung, wochenBewertung(400, [400, 400, 400, 400]).bewertung, wochenBewertung(400, [0, 0, 0, 300]).bewertung], ['zu viel', 'genau richtig', 'zu wenig Daten'])
}

// ---------- Fitness wie Athlete Reboot ----------
console.log('\nFitness: Training, Ausdauer, Programme, Umzug aus Athlete Reboot')
{
  for (const t of [db.uebungen, db.gymPlaene, db.gymEinheiten, db.workouts, db.ausdauerPlaene, db.programme, db.pausentage]) await t.clear()
  // Alter Bestand: Plank wurde früher als Wiederholungen gespeichert
  await db.uebungen.add({ id: 'plank', name: 'Plank', gruppe: 'Bauch' })
  await db.uebungen.add({ id: 'bank', name: 'Bankdrücken', gruppe: 'Brust' })
  const satz = (kg: number, wdh: number, typ: 'normal' | 'aufwaermen' = 'normal') => ({ id: crypto.randomUUID(), kg, wdh, typ, erledigt: true })
  const alt = Date.now() - 20 * 86_400_000
  const iso = (ms: number) => new Date(ms).toISOString()
  await db.gymEinheiten.add({
    id: 'alt', name: 'Push', start: iso(alt), ende: iso(alt + 3_600_000),
    uebungen: [
      { id: 'a', uebungId: 'bank', pauseSek: 120, saetze: [satz(40, 10, 'aufwaermen'), satz(60, 8), satz(60, 7)] },
      { id: 'b', uebungId: 'plank', pauseSek: 60, saetze: [satz(0, 45)] },
    ],
  })
  await Promise.all([standardUebungenAnlegen(), standardUebungenAnlegen()]) // doppelt gleichzeitig wie in React
  const namen = (await db.uebungen.toArray()).map((u) => u.name.toLowerCase())
  pruefe('Katalog: keine doppelten Namen', namen.length, new Set(namen).size)
  pruefe('Plank wird zur Zeit-Übung, auch im alten Training', [(await db.uebungen.get('plank'))?.messung, (await db.gymEinheiten.get('alt'))?.uebungen[1].messung], ['zeit', 'zeit'])
  pruefe('Alias: Kniebeuge = Kniebeugen', await uebungNachName('Kniebeuge', 'Beine'), await uebungNachName('Kniebeugen'))

  await db.gymPlaene.add({ id: 'p', name: 'Push', sortierung: 1, uebungen: [{ id: 'x', uebungId: 'bank', saetze: 2, wdh: '6-8', pauseSek: 150, aufwaermSaetze: 1 }] })
  const id = await starteTraining((await db.gymPlaene.get('p'))!)
  let e = (await db.gymEinheiten.get(id))!
  pruefe('Start: Aufwärmsatz und Sätze vom letzten Mal vorbefüllt', e.uebungen[0].saetze.map((s) => [s.typ, s.kg, s.wdh]), [['aufwaermen', 40, 10], ['normal', 60, 8], ['normal', 60, 7]])
  pruefe('Ziel offen, Vorschlag "nicht so gut"', [zielStand(e.uebungen[0]), schlageBewertungVor(e)], ['offen', 'mittel'])
  e.uebungen[0].saetze.forEach((s) => Object.assign(s, { erledigt: true, kg: 62.5, wdh: 8 }))
  await db.gymEinheiten.put(e)
  pruefe('Ziel geschafft, Vorschlag "gut"', [zielStand(e.uebungen[0]), schlageBewertungVor(e)], ['geschafft', 'gut'])
  pruefe('Neuer Bestwert Bankdrücken', neueBestwerte(e, await db.gymEinheiten.toArray()).map((b) => satzText(b.satz)), ['62,5 kg × 8'])
  await beendeTraining(id, 'gut')
  e = (await db.gymEinheiten.get(id))!
  pruefe('Beendet: Bewertung, Volumen ohne Aufwärmsatz, Workout-Eintrag', [e.bewertung, volumen(e), !!(await db.workouts.get(`gym:${id}`))], ['gut', 1000, true])
  pruefe('Woche: 2 Arbeitssätze', gymWoche([e], tagPlus(H, -((new Date().getDay() + 6) % 7))).saetze, 2)
  pruefe('Gesamtkraft: 60×8 auf 62,5×8 = +4,2 %', kraftIndex(await db.gymEinheiten.toArray()).map((p) => p.wert), [0, 4.2])
  pruefe('Zeit-Übung zählt nicht ins Volumen', [volumen((await db.gymEinheiten.get('alt'))!), satzText({ kg: 0, wdh: 45 }, 'zeit')], [900, '45 s'])
  const klimm = (kg: number, wdh: number, i: number) => ({ id: `k${i}`, name: 'Pull', start: iso(alt + i), ende: iso(alt + i + 1), uebungen: [{ id: 'k', uebungId: 'klimm', pauseSek: 60, saetze: [satz(kg, wdh)] }] })
  const kl = [klimm(0, 12, 1), klimm(5, 6, 2)]
  pruefe('Klimmzug mit +5 kg schlägt 12 ohne Gewicht, Kurve nur mit Gewicht', [neueBestwerte(kl[1], kl).length, sitzungen(kl, 'klimm').length, verlaufPunkte(sitzungen(kl, 'klimm')).length], [1, 2, 1])
  const frei = await starteTraining((await db.gymPlaene.get('p'))!)
  await uebungTauschen(frei, (await db.gymEinheiten.get(frei))!.uebungen[0].id, 'plank')
  const getauscht = (await db.gymEinheiten.get(frei))!.uebungen[0]
  pruefe('Tauschen gegen Zeit-Übung: gleiche Sätze, Messung neu, Ziel weg', [getauscht.saetze.length, getauscht.messung, getauscht.ziel ?? null], [3, 'zeit', null])
  await db.gymEinheiten.delete(frei)

  // Ausdauer
  const plan = neuerAusdauerPlan(1)
  const phasen = phasenAus(plan.abschnitte)
  pruefe('6 × 400 m = 13 Abschnitte, keine Pause nach dem letzten', [phasen.length, phasen[11].pause, phasen[12].name], [13, false, 'Auslaufen'])
  pruefe('Plan-Text', planText(plan), 'Laufen · 23 min + 2,4 km')
  let l = starteLauf('Laufen', plan, undefined, 0)
  l = schalteWeiter(l, 601_000)
  pruefe('Aufwärmen vorbei, 400 m warten auf Weiter', [l.phase, schalteWeiter(l, 9_000_000).phase], [1, 1])
  l = laufWeiter(pausiere(l, 610_000), 700_000)
  pruefe('Pause zählt nicht zur Laufzeit', laufMs(l, 710_000), 620_000)
  pruefe('Geschaffte Strecke nach 2 Intervallen', geschaffteMeter({ ...l, phase: 4 }), 800)
  await db.workouts.put({ id: 'garmin:7', quelle: 'garmin', art: 'Laufen', start: iso(Date.now() - 1_800_000), dauerMin: 30, distanzKm: 5.1, garminId: '7' })
  await speichereLauf(starteLauf('Laufen', plan, undefined, Date.now() - 1_800_000), { km: 5, anstrengung: 7 })
  pruefe('Garmin war schneller: ergänzt statt doppelt', (await db.workouts.where('art').equals('Laufen').toArray()).map((w) => [w.id, w.name, w.distanzKm, w.anstrengung]), [['garmin:7', 'Neuer Ausdauer-Plan', 5.1, 7]])

  // Programme
  const prog = { ...neuesProgramm(), id: 'prog', startDatum: '2026-10-05', tage: [{ tag: 2, planId: plan.id }, { tag: 0, planId: 'p' }], gymExtraSatz: true, leichter: [4] }
  pruefe('Programmwoche über die Zeitumstellung', programmWoche(prog, '2026-10-26'), 4)
  pruefe('Woche 3: +1 Satz, +2 Intervalle, Auslaufen +20 %', [gymPlanFuerWoche((await db.gymPlaene.get('p'))!, prog, 3).uebungen[0].saetze, ausdauerPlanFuerWoche(plan, prog, 3).abschnitte.map((a) => a.wdh ?? a.menge.wert)], [3, [725, 8, 365]])
  pruefe('Leichtere Woche 4: halb so viele Intervalle', ausdauerPlanFuerWoche(plan, prog, 4).abschnitte[1].wdh, 5)
  pruefe('Wochentage: erledigt und verpasst', wochenTage(prog, 1, [{ ...e, programm: { id: 'prog', woche: 1, tag: 0 } }], [], '2026-10-09').map((t) => [t.tag, t.stand]), [[0, 'erledigt'], [2, 'verpasst']])

  // Ausdauer auf der Uhr
  const technik = { id: 'technik', name: 'Technik × 2', art: 'Schwimmen', sortierung: 5, abschnitte: [{ id: 'a', name: 'Kraul – locker', menge: { einheit: 'strecke' as const, wert: 100 }, wdh: 8, pause: { einheit: 'zeit' as const, wert: 30 } }] }
  const yoga = { ...technik, id: 'yoga', art: 'Yoga' }
  const apD = { plaene: [plan, technik, yoga], programme: [prog], einheiten: [], workouts: [], gewaehlt: { datum: '2026-10-06', ids: ['technik', 'yoga'] } }
  const ap = ausdauerPaket(apD, '2026-10-05', '2026-10-06')
  pruefe('Ausdauer-Uhr: Auswahl zuerst, dann Programmtag, Yoga und Gym fehlen', ap.map((x) => [x.d, x.a, x.t]), [['2026-10-06', 5, 'Technik x 2'], ['2026-10-07', 1, 'Neuer Ausdauer-Plan']])
  pruefe('Ausdauer-Uhr: Abschnitt mit Pause', ap[0].p, [['Kraul - locker', [100, 1], 8, [30, 0], 'Pause']])
  pruefe('Ausdauer-Uhr: Auswahl gilt nur an dem Tag, Vergangenes fällt weg', ausdauerPaket(apD, '2026-10-05', '2026-10-08'), [])
  const h1 = schalteHeute(apD.plaene, 'technik', null, H)
  pruefe('Ausdauer-Uhr: an, zweiter Plan derselben Sportart ersetzt, aus', [h1.ids, schalteHeute([...apD.plaene, { ...technik, id: 't2' }], 't2', h1, H).ids, schalteHeute(apD.plaene, 'technik', h1, H).ids], [['technik'], ['t2'], []])

  // Gym auf der Uhr
  const uhrDaten = async (programme = [{ ...prog, gymExtraSatz: false }]) => ({ uebungen: await db.uebungen.toArray(), plaene: [...(await db.gymPlaene.toArray()), { id: 'weg', name: 'Alt', sortierung: 9, ausgeblendet: true, uebungen: [{ id: 'y', uebungId: 'bank', saetze: 1, wdh: '5', pauseSek: 60 }] }], programme, einheiten: await db.gymEinheiten.toArray(), workouts: await db.workouts.toArray() })
  const paket = uhrPaket(await uhrDaten(), '2026-10-05', '2026-10-05')
  pruefe('Uhr: Programmtag zuerst, dann sichtbare Pläne, Ausdauer fehlt', paket.map((x) => [x.k, x.d ?? null, x.h ?? null]), [['g:prog:1:0', '2026-10-05', 'Mo · Woche 1'], ['p:p', null, null]])
  pruefe('Uhr: Übung mit Werten vom letzten Mal', paket[1].u[0], { i: 'bank', n: 'Bankdrücken', m: 'reps', z: [2, 6, 8, 150], s: [[62.5, 8, 1], [62.5, 8, 0], [62.5, 8, 0]] })
  const jetztSek = Math.floor(Date.now() / 1000) + 7200 // nach allen Trainings von oben
  const vonUhr = { id: 'u1-1', k: 'g:prog:1:0', t: 'Push', s: jetztSek - 3480, e: jetztSek, h: [118, 156], hz: [600, 1200, 900, 90, 0], u: [{ i: 'bank', m: 'reps', z: [2, 6, 8, 150], s: [[40, 10, 1], [65, 8, 0], [65, 8, 0]] }, { i: 'klimm', m: 'reps', z: [1, 5, 5, 60], s: [[-1, 9, 0]] }, { i: 'plank', m: 'time', z: [1, 30, 45, 60], s: [[-1, 40, 0]] }] }
  await db.programme.put(prog)
  pruefe('Uhr: einmal gespeichert, nochmal gesendet übersprungen', [await speichereVonUhr([vonUhr, null, { id: 'x', u: [] }]), await speichereVonUhr([vonUhr])], [1, 0])
  const u = (await db.gymEinheiten.get('uhr-u1-1'))!
  pruefe('Uhr: Plan, Programmtag, Bewertung, Dauer', [u.planId, u.programm, u.bewertung, (await db.workouts.get('gym:uhr-u1-1'))?.dauerMin], ['p', { id: 'prog', woche: 1, tag: 0 }, 'gut', 58])
  const wu = await db.workouts.get('gym:uhr-u1-1')
  pruefe('Uhr: Puls kommt mit', [wu?.pulsSchnitt, wu?.pulsMax, wu?.zonenMin], [118, 156, [10, 20, 15, 1.5, 0]])
  await speichereVonUhr([{ ...vonUhr, id: 'u1-2', h: [-1, -1] }])
  const ohne = await db.workouts.get('gym:uhr-u1-2')
  pruefe('Uhr: ohne Messung kein Puls', [ohne?.pulsSchnitt ?? null, ohne?.pulsMax ?? null], [null, null])
  await db.gymEinheiten.delete('uhr-u1-2')
  await db.workouts.delete('gym:uhr-u1-2')
  pruefe('Uhr: Aufwärmsatz zählt nicht, Körpergewicht und Zeit stimmen', [volumen(u), satzText(u.uebungen[1].saetze[0]), satzText(u.uebungen[2].saetze[0], u.uebungen[2].messung)], [1040, 'KG × 9', '40 s'])
  pruefe('Uhr: danach ist der Programmtag weg und das neue Gewicht drin', uhrPaket(await uhrDaten(), '2026-10-05', '2026-10-05').map((x) => [x.k, x.u[0].s[1]]), [['p:p', [65, 8, 0]]])
  pruefe('Uhr: Unbrauchbares wird verworfen', [einheitVonUhr({ ...vonUhr, e: 5 }, []), einheitVonUhr('x', [])], [null, null])
  await db.programme.clear()
  await db.gymEinheiten.delete('uhr-u1-1')
  await db.workouts.delete('gym:uhr-u1-1')

  // Umzug aus Athlete Reboot
  const s = (kg: number | null, reps: number, extra = {}) => ({ id: 'x', kg, reps, done: true, failure: false, ...extra })
  const lauf = Date.now() - 5 * 86_400_000
  const backup = JSON.stringify({
    app: 'athlete-reboot', version: 1, exercises: [{ id: 'bankdruecken', name: 'Bankdrücken', group: 'Brust' }, { id: 'plank', name: 'Plank', group: 'Bauch', measure: 'time' }, { id: 'eigen', name: 'Zercher', group: 'Beine' }, { id: 'nie', name: 'Nie benutzt', group: 'Beine' }],
    plans: [
      { id: 'ar1', name: 'push', order: 0, exercises: [{ id: '1', exerciseId: 'bankdruecken', sets: 4, repMin: 5, repMax: 7, restSec: 180 }] },
      { id: 'ar2', name: 'Intervalle', order: 1, kind: 'cardio', sport: 'laufen', exercises: [], blocks: [{ id: 'b', label: 'Schnell', amount: { unit: 'distance', value: 400 }, repeat: 6, rest: { unit: 'time', value: 90 }, restLabel: 'Locker' }] },
    ],
    programs: [{ id: 'arp', name: 'Aufbau', startDate: '2026-12-21', weeks: 8, days: [{ weekday: 0, planId: 'ar1' }, { weekday: 1, planId: 'weg' }], rules: { gymExtraSet: false, cardioProgress: true } }],
    workouts: [
      { id: 'w1', type: 'gym', title: 'Push', startedAt: alt, endedAt: alt + 3_600_000, exercises: [{ id: '1', exerciseId: 'bankdruecken', sets: [s(60, 8)] }] }, // kam ursprünglich aus dem Life Dashboard
      { id: 'w2', type: 'gym', title: 'Push', startedAt: lauf, endedAt: lauf + 3_000_000, rating: 'good', planId: 'ar1', program: { programId: 'arp', week: 1, weekday: 0 }, exercises: [
        { id: '1', exerciseId: 'bankdruecken', target: { sets: 2, repMin: 5, repMax: 7, restSec: 180 }, sets: [s(40, 8, { warmup: true }), s(65, 7), s(65, 6, { failure: true }), s(65, 5, { done: false })] },
        { id: '2', exerciseId: 'plank', timed: true, sets: [s(null, 60)] }, { id: '3', exerciseId: 'eigen', sets: [s(50, 5)] } ] },
      { id: 'w3', type: 'cardio', title: 'Intervalle', startedAt: lauf + 8_000_000, endedAt: lauf + 9_710_000, exercises: [], cardio: { sport: 'laufen', distanceM: 5200, rpe: 8 } },
      { id: 'w4', type: 'cardio', title: 'Laufen', startedAt: Date.now() - 1_700_000, endedAt: Date.now(), exercises: [], garminId: '7', cardio: { sport: 'laufen' } },
      { id: 'w5', type: 'gym', title: 'läuft noch', startedAt: Date.now(), exercises: [] },
    ],
    restDays: [{ date: GESTERN }], settings: {},
  })
  pruefe('Backup erkannt', [istAthleteBackup(backup), istAthleteBackup('{"plaene":[]}'), istAthleteBackup('kein json')], [true, false, false])
  pruefe('Umzug: 1 neues Training, 1 Lauf, 2 Pläne, 2 schon da', await importiereAthlete(backup), { trainings: 1, einheiten: 1, plaene: 2, uebersprungen: 2 })
  const neu = (await db.gymEinheiten.get('athlete:w2'))!
  pruefe('Sätze übernommen (ohne offene), Bestwert-tauglich', neu.uebungen.map((u) => u.saetze.map((x) => [x.typ, satzText(x, u.messung)])), [[['aufwaermen', '40 kg × 8'], ['normal', '65 kg × 7'], ['versagen', '65 kg × 6']], [['normal', '60 s']], [['normal', '50 kg × 5']]])
  pruefe('Bewertung, Plan-Zuordnung, gleiche Übung wie hier', [neu.bewertung, neu.planId, neu.uebungen[0].uebungId], ['gut', 'p', 'bank'])
  pruefe('Plan gleichen Namens aktualisiert statt verdoppelt', (await db.gymPlaene.toArray()).map((p) => [p.id, p.uebungen[0].saetze, p.uebungen[0].wdh]), [['p', 4, '5-7']])
  pruefe('Programm: gelöschter Plan fällt weg', (await db.programme.get('arp'))?.tage, [{ tag: 0, planId: 'p' }])
  pruefe('Lauf sekundengenau, Pausentag da, ungenutzte Übung nicht angelegt', [(await db.workouts.get('athlete:w3'))?.dauerSek, await db.pausentage.count(), await db.uebungen.filter((u) => u.name === 'Nie benutzt').count()], [1710, 1, 0])
  await db.gymPlaene.update('p', { name: 'Push neu' })
  pruefe('Zweiter Umzug: nichts doppelt, eigene Änderungen bleiben', [await importiereAthlete(backup), await db.gymPlaene.count(), (await db.gymPlaene.get('p'))?.name], [{ trainings: 0, einheiten: 0, plaene: 0, uebersprungen: 4 }, 1, 'Push neu'])
}

// ---------- 18. Ferien, Geldbeträge, Beispieldaten, Backup ----------
{
  console.log('\n18. Ferien, Geldbeträge, Beispieldaten, Backup')
  pruefe('Ostern 2026, 2027, 2028', [2026, 2027, 2028].map(ostern), ['2026-04-05', '2027-03-28', '2028-04-16'])
  pruefe('Feiertage BW: Hl. Drei Könige, Himmelfahrt, Fronleichnam; Reformationstag nicht', ['2027-01-06', '2027-05-06', '2027-05-27', '2026-10-31'].map(istFeiertag), [true, true, true, false])
  pruefe('Ferien sind keine Schultage, danach schon', ['2026-12-28', '2027-01-11', '2027-02-08'].map((t) => istSchultag(t)), [false, true, true])
  pruefe('Eigene freie Tage (Fasnacht)', istSchultag('2027-02-08', [{ von: '2027-02-08', bis: '2027-02-12' }]), false)
  pruefe('Beträge', ['12,50', '12.5', '1.234,50', '1.000', '12,5 €', '1.234.567', '0,99'].map(leseBetrag), [12.5, 12.5, 1234.5, 1000, 12.5, 1234567, 0.99])
  pruefe('Kein Betrag', ['', 'abc', '12,5,0', '5 Euro'].map((x) => Number.isNaN(leseBetrag(x))), [true, true, true, true])

  for (const t of db.tables) await t.clear()
  await db.schlaf.put({ datum: GESTERN, stunden: 9.99, quelle: 'garmin' })
  await db.stimmung.put({ datum: GESTERN, wert: 5, text: 'echt' })
  await db.gewicht.put({ datum: GESTERN, kg: 80 })
  await db.schritte.put({ datum: GESTERN, anzahl: 11111 })
  await db.wasser.put({ datum: GESTERN, glaeser: 1 })
  const echte = async () => [await db.schlaf.toArray(), await db.stimmung.toArray(), await db.gewicht.toArray(), await db.schritte.toArray(), await db.wasser.toArray()]
  const vorher = await echte()
  await ladeBeispieldaten()
  pruefe('Beispieldaten füllen nur leere Tage', [await db.schlaf.count(), (await db.schlaf.get(GESTERN))?.stunden], [14, 9.99])
  await loescheBeispieldaten()
  pruefe('Beispieldaten laden und löschen lässt echte Werte stehen', await echte(), vorher)

  const sicherung = JSON.stringify(await sammleDaten())
  const versuch = async (text: string) => stelleBackupWiederHer(text).then(() => 'ok', () => 'abgelehnt')
  pruefe('Leeres Backup wird abgelehnt, Daten bleiben', [await versuch('{"app":"life-dashboard","tabellen":{}}'), await echte()], ['abgelehnt', vorher])
  pruefe('Echtes Backup klappt', [await versuch(sicherung), await echte()], ['ok', vorher])
}

// ---------- 19. iCloud-Kalender (ICS) ----------
{
  console.log('\n19. iCloud-Kalender (ICS)')
  const BERLIN = ['BEGIN:VTIMEZONE', 'TZID:Europe/Berlin', 'BEGIN:DAYLIGHT', 'TZOFFSETFROM:+0100', 'TZOFFSETTO:+0200', 'TZNAME:CEST', 'DTSTART:19810329T020000', 'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU', 'END:DAYLIGHT', 'BEGIN:STANDARD', 'TZOFFSETFROM:+0200', 'TZOFFSETTO:+0100', 'TZNAME:CET', 'DTSTART:19961027T030000', 'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU', 'END:STANDARD', 'END:VTIMEZONE']
  const datei = (...z: string[]) => ['BEGIN:VCALENDAR', 'VERSION:2.0', ...BERLIN, ...z, 'END:VCALENDAR'].join('\r\n')
  const [von, bis] = ['2027-03-01T00:00:00.000Z', '2027-04-30T00:00:00.000Z']
  const training = datei(
    'BEGIN:VEVENT', 'UID:t', 'SUMMARY:Training', 'DTSTART;TZID=Europe/Berlin:20260901T190000', 'DTEND;TZID=Europe/Berlin:20260901T203000', 'RRULE:FREQ=WEEKLY', 'EXDATE;TZID=Europe/Berlin:20270309T190000', 'END:VEVENT',
    'BEGIN:VEVENT', 'UID:t', 'SUMMARY:Training (Halle 2)', 'RECURRENCE-ID;TZID=Europe/Berlin:20270316T190000', 'DTSTART;TZID=Europe/Berlin:20270317T180000', 'DTEND;TZID=Europe/Berlin:20270317T193000', 'END:VEVENT',
  )
  const serie = liesIcs(training, von, bis)
  pruefe('Serie: Winter- und Sommerzeit, gestrichen und verschoben', serie.map((t) => t.start).slice(0, 5), ['2027-03-02T18:00:00.000Z', '2027-03-17T17:00:00.000Z', '2027-03-23T18:00:00.000Z', '2027-03-30T17:00:00.000Z', '2027-04-06T17:00:00.000Z'])
  pruefe('Verschobenes Vorkommen hat eigenen Titel und merkt sich das Original', [serie[1].titel, serie[1].vorkommen], ['Training (Halle 2)', '20270316T190000'])
  const ohne = ohneVorkommen(training, serie[2].vorkommen!)!
  pruefe('Ein Vorkommen streichen, Rest bleibt', [liesIcs(ohne, von, bis).length, liesIcs(ohne, von, bis).some((t) => t.start === serie[2].start), /EXDATE;TZID=Europe\/Berlin:20270323T190000/.test(ohne)], [serie.length - 1, false, true])
  pruefe('Verschobenes Vorkommen streichen', liesIcs(ohneVorkommen(training, serie[1].vorkommen!)!, von, bis).some((t) => t.titel.includes('Halle')), false)

  const urlaub = { titel: 'Lappland; mit Komma, Umlaut ä', start: new Date(2027, 1, 8).toISOString(), ende: new Date(2027, 1, 13).toISOString(), ganztaegig: true, ort: 'Finnland', notiz: 'Zeile 1\nZeile 2' }
  const jahr = ['2027-01-01T00:00:00.000Z', '2028-01-01T00:00:00.000Z'] as const
  const ics = neuesIcs('U', urlaub)
  pruefe('Ganztägig schreiben und wieder lesen', [liesIcs(ics, ...jahr)[0], /DTSTART;VALUE=DATE:20270208/.test(ics)], [urlaub, true])
  const geburtstag = datei('BEGIN:VEVENT', 'UID:g', 'SUMMARY:Geburtstag', 'DTSTART;VALUE=DATE:20101024', 'DTEND;VALUE=DATE:20101025', 'RRULE:FREQ=YEARLY', 'END:VEVENT')
  const g = liesIcs(geburtstag, ...jahr)
  pruefe('Jährlich ganztägig', g.map((t) => [t.start, t.ganztaegig]), [[new Date(2027, 9, 24).toISOString(), true]])
  pruefe('Ganztägiges Vorkommen streichen', liesIcs(ohneVorkommen(geburtstag, g[0].vorkommen!)!, ...jahr), [])

  const mitWecker = datei('BEGIN:VEVENT', 'UID:w', 'SUMMARY:Arzt', 'DTSTART;TZID=Europe/Berlin:20270310T100000', 'DURATION:PT45M', 'X-APPLE-TRAVEL-ADVISORY-BEHAVIOR:AUTOMATIC', 'BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:-PT30M', 'END:VALARM', 'END:VEVENT')
  const arzt = liesIcs(mitWecker, von, bis)[0]
  pruefe('Dauer statt Ende', [arzt.start, arzt.ende], ['2027-03-10T09:00:00.000Z', '2027-03-10T09:45:00.000Z'])
  const neu = aendereIcs(mitWecker, { ...arzt, titel: 'Arzt Dr. X' })
  pruefe('Titel ändern: Wecker und Zeitzone bleiben', [liesIcs(neu, von, bis)[0].titel, neu.includes('TRIGGER:-PT30M'), neu.includes('DTSTART;TZID=Europe/Berlin:20270310T100000'), neu.includes('DURATION:PT45M')], ['Arzt Dr. X', true, true, false])
  const spaeter = liesIcs(aendereIcs(mitWecker, { ...arzt, start: '2027-03-10T12:00:00.000Z', ende: '2027-03-10T13:00:00.000Z' }), von, bis)[0]
  pruefe('Zeit ändern', [spaeter.start, spaeter.ende], ['2027-03-10T12:00:00.000Z', '2027-03-10T13:00:00.000Z'])

  // Übernehmen in die Datenbank
  await db.termine.clear()
  const S = '2027-03-10T09:00:00.000Z'
  const k = [{ pfad: '/k/privat/', name: 'Privat', schreibbar: true }]
  const t = (titel: string, pfad: string): ICloudTermin => ({ titel, start: S, pfad, kalender: 'Privat' })
  await db.termine.bulkPut([
    { id: importierteTerminId('Arzt', S, 'Privat'), quelle: 'kalender', titel: 'Arzt', start: S, kalender: 'Privat', projektId: 'p1' },
    { id: importierteTerminId('Weg', S, 'Privat'), quelle: 'kalender', titel: 'Weg', start: S, kalender: 'Privat' },
    { id: importierteTerminId('Stundenplan', S, 'Google'), quelle: 'kalender', titel: 'Stundenplan', start: S, kalender: 'Google' },
    { id: importierteTerminId('Alt', '2025-01-01T09:00:00.000Z', 'Privat'), quelle: 'kalender', titel: 'Alt', start: '2025-01-01T09:00:00.000Z', kalender: 'Privat' },
  ])
  await uebernimm(k, [t('Arzt', '/k/privat/a.ics'), t('Neu', '/k/privat/n.ics')], von, bis)
  const titel = async () => (await db.termine.toArray()).map((x) => x.titel).sort()
  pruefe('Umstieg vom Kurzbefehl: gelöschte weg, andere Kalender und alte Termine bleiben', await titel(), ['Alt', 'Arzt', 'Neu', 'Stundenplan'])
  await uebernimm(k, [t('Arzt neu', '/k/privat/a.ics')], von, bis)
  pruefe('Umbenannt in Apple: Projekt bleibt zugeordnet', [await titel(), (await db.termine.toArray()).find((x) => x.titel === 'Arzt neu')?.projektId], [['Alt', 'Arzt neu', 'Stundenplan'], 'p1'])
  await uebernimm(k, [], von, bis, new Set(['/k/privat/a.ics']))
  pruefe('Unlesbare Datei löscht nichts', (await titel()).includes('Arzt neu'), true)
}

console.log(fehler ? `\n✗ ${fehler} Prüfung(en) fehlgeschlagen` : '\n✓ Alle Prüfungen bestanden')
process.exit(fehler ? 1 : 0)
