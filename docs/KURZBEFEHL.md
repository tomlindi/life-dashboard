# Kurzbefehl „Life Dashboard Export“

Eine Web-App darf nicht direkt auf Apple Health, Kalender oder Erinnerungen zugreifen. Die **Kurzbefehle-App** darf das aber. Der Kurzbefehl sammelt die Daten, baut daraus einen Text im JSON-Format und kopiert ihn in die Zwischenablage. Die App liest ihn dort aus.

**Täglicher Ablauf:** Kurzbefehl antippen → Life Dashboard öffnen → **„Aus Zwischenablage importieren“** → in der kleinen Blase **„Einfügen“** antippen. Fertig.

> ⚠️ Die Namen der Aktionen können je nach iOS-Version leicht abweichen. Teste jeden Block zuerst einzeln mit der Aktion **„Schnellansicht“**, bevor du weitermachst. Wenn etwas nicht passt, schick mir einen Screenshot. Dann passen wir den Import in der App an. Er ist absichtlich großzügig gebaut.

---

## 1. Das JSON-Format (Version 1)

So muss der Text aussehen, den der Kurzbefehl erzeugt. **Alle Blöcke sind optional**: Du kannst mit einem Block anfangen und die anderen später ergänzen.

> **Auch einfacher geht's:** Die App akzeptiert außerdem **ein JSON-Objekt pro Zeile** (leere Zeilen sind egal), ein **Array** `[{…},{…}]` oder **Objekte direkt hintereinander**. Einzelne Einträge ordnet sie selbst zu: mit `titel` und `start` → Termin, nur `titel` → Erinnerung, `art` und `start` → Workout, `anzahl` → Schritte, `kg` → Gewicht, `stunden`/`stadium` → Schlaf. Eindeutig wird es mit einem Feld `"typ"`, z. B. `{"typ":"termin","titel":"Mathe","start":"…"}`.
> Passt etwas nicht, zeigt die App die kaputte Zeile und die ersten 200 Zeichen der Zwischenablage an. Typografische Anführungszeichen („ “ ”), die iOS beim Tippen setzt, werden automatisch repariert.

> ⚠️ **Wichtig: Vor „In Zwischenablage kopieren“ immer „Text kombinieren“ (Trennzeichen: Neue Zeile).** Kopierst du direkt die *Wiederholungsergebnisse* (eine Liste), legt iOS jeden Termin als eigenen Zwischenablage-Eintrag ab. Life liest inzwischen alle Einträge zusammen, aber nicht jede iOS-Version gibt sie heraus. Mit „Text kombinieren“ ist es immer genau ein Text, und es kommen garantiert alle Termine an.

Beispiel „ein Objekt pro Zeile“ (z. B. direkt aus „Kalenderereignisse suchen“ → „Wiederholen mit jedem“ → „Text“ → „Text kombinieren“ mit **Neue Zeile**):
```
{"titel":"Mathe","start":"2026-10-06T08:00:00+02:00","ende":"2026-10-06T09:30:00+02:00","kalender":"Schule"}
{"titel":"Gym","start":"2026-10-06T17:30:00+02:00","kalender":"Sport"}
```

```json
{
  "version": 1,
  "schritte": [{ "datum": "2026-10-02T00:00:00+02:00", "anzahl": "8421" }],
  "workouts": [{ "art": "Laufen", "start": "2026-10-02T17:30:00+02:00", "ende": "2026-10-02T18:12:00+02:00" }],
  "schlaf":   [{ "start": "2026-10-01T23:10:00+02:00", "ende": "2026-10-02T03:00:00+02:00", "stadium": "Kern" }],
  "gewicht":  [{ "datum": "2026-10-01T07:30:00+02:00", "kg": "68,2" }],
  "termine":  [{ "titel": "Mathe-Klausur", "start": "2026-10-08T08:00:00+02:00", "ende": "2026-10-08T09:30:00+02:00", "ort": "Raum 204" }],
  "aufgaben": [{ "titel": "Referat vorbereiten", "faellig": "2026-10-10T00:00:00+02:00" }]
}
```

Was die App dabei automatisch erledigt:

| Thema | Was die App macht |
|---|---|
| **Zahlen** | Werte mit Komma (`"68,2"`) und als Text in Anführungszeichen werden verstanden. Wir schreiben alle Zahlen in Anführungszeichen, weil iOS auf Deutsch ein Komma statt Punkt benutzt. |
| **Schritte** | Mehrere Werte pro Tag werden addiert. |
| **Schlaf** | Einzelne Phasen werden pro Nacht zusammengerechnet. Überlappungen (Uhr + iPhone) zählen nur einmal, „Im Bett“ und „Wach“ zählen nicht. Die Nacht zählt für den Tag, an dem du aufwachst. Alternativ geht auch `{ "datum": "...", "stunden": "7,5" }`. |
| **Workouts** | Englische und deutsche Namen werden übersetzt (z. B. „Traditional Strength Training“ wird „Gym“, „Running“ wird „Laufen“). Die Dauer wird aus Start und Ende berechnet. Strava-Aktivitäten, die Strava an Health schickt, sind automatisch dabei. |
| **Duplikate** | Jeder Eintrag bekommt eine feste ID (Workout: Startzeit, Termin: Titel + Startzeit, Aufgabe: Titel, Schritte/Schlaf/Gewicht: Datum). Beim erneuten Import wird **aktualisiert statt doppelt angelegt**. |
| **Abgleich** | Jeder Import gilt als **vollständiger Stand** für heute 00:00 bis heute + N Tage (N stellst du unter **Mehr → Einstellungen → Apple Kalender & Erinnerungen** ein, Standard 14). Importierte Termine in diesem Zeitraum, die fehlen, werden gelöscht (auch verschobene: Erkennung = Titel + Start + Kalender). Selbst angelegte und vergangene Termine bleiben. Enthält der Import keinen Termin oder eine unlesbare Zeile, wird zur Sicherheit nichts gelöscht. Aufgaben, die in Erinnerungen nicht mehr offen sind, werden in der App abgehakt. |

---

## 2. Den Kurzbefehl bauen

Öffne die App **Kurzbefehle** → **+** (oben rechts) → Name: **Life Dashboard Export**.

Das Prinzip ist für jeden Block gleich:
1. Daten **suchen**.
2. **„Wiederholen mit jedem“**: Für jeden Eintrag eine Textzeile im JSON-Format bauen.
3. Die Zeilen mit **„Text kombinieren“** durch Kommas verbinden.

Am Ende setzt du alles zu einem großen Text zusammen.

### So fügst du eine Eigenschaft ein (wichtig!)
Im Textfeld innerhalb der Wiederholung tippst du auf **„Variable auswählen“** → **„Wiederholungsobjekt“**. Dann tippst du **auf die eingefügte Variable** und wählst die Eigenschaft (z. B. *Startdatum*). Bei Datumsangaben stellst du dort zusätzlich ein:
**Datumsformat: ISO 8601** und **„Zeit einschließen“: an**.

---

### Block A: Schritte (letzte 7 Tage)

1. Aktion **„Gesundheitsproben suchen“**
   - Filter: **Typ** *ist* **Schritte**
   - Filter hinzufügen: **Startdatum** *ist in den letzten* **7 Tagen**
   - **Gruppieren nach: Tag** (falls vorhanden; sonst weglassen, die App addiert selbst)
2. Aktion **„Wiederholen mit jedem“** (Eingabe: Gesundheitsproben)
   - Darin Aktion **„Text“** mit genau diesem Inhalt (die Teile in [ ] sind Variablen, siehe oben):
     ```
     {"datum":"[Wiederholungsobjekt › Startdatum, ISO 8601]","anzahl":"[Wiederholungsobjekt › Wert]"}
     ```
3. Nach „Ende der Wiederholung“: Aktion **„Text kombinieren“**
   - Eingabe: **Wiederholungsergebnisse**, Trennzeichen: **Eigenes** → `,` (nur ein Komma)
4. Tippe die Ausgabe lange an → **„Umbenennen“** → `Schritte`

### Block B: Workouts (letzte 7 Tage, inkl. Gym und Strava)

1. **„Gesundheitsproben suchen“**: Typ *ist* **Workouts**, Startdatum *ist in den letzten* **7 Tagen**
2. **„Wiederholen mit jedem“** → **„Text“**:
   ```
   {"art":"[Wiederholungsobjekt › Name]","start":"[… › Startdatum, ISO 8601]","ende":"[… › Enddatum, ISO 8601]"}
   ```
   Für „art“ nimm die Eigenschaft, die die Sportart zeigt. Je nach iOS heißt sie **Name**, **Typ** oder **Workout-Typ**. In der Schnellansicht siehst du, welche passt.
3. **„Text kombinieren“** mit `,` → umbenennen in `Workouts`

### Block C: Schlaf (letzte 7 Tage)

1. **„Gesundheitsproben suchen“**: Typ *ist* **Schlafanalyse**, Startdatum *ist in den letzten* **8 Tagen**
2. **„Wiederholen mit jedem“** → **„Text“**:
   ```
   {"start":"[… › Startdatum, ISO 8601]","ende":"[… › Enddatum, ISO 8601]","stadium":"[… › Wert]"}
   ```
3. **„Text kombinieren“** mit `,` → umbenennen in `Schlaf`

### Block D: Gewicht (letzte 7 Tage)

1. **„Gesundheitsproben suchen“**: Typ *ist* **Gewicht**, Startdatum *ist in den letzten* **7 Tagen**
2. **„Wiederholen mit jedem“** → **„Text“**:
   ```
   {"datum":"[… › Startdatum, ISO 8601]","kg":"[… › Wert]"}
   ```
3. **„Text kombinieren“** mit `,` → umbenennen in `Gewicht`

### Block E: Termine (ab heute 00:00, so viele Tage wie in der App eingestellt)

1. **„Kalenderereignisse suchen“**
   - Wichtig: Der Zeitraum muss **um 00:00 heute** beginnen, nicht „ab jetzt“. Sonst fehlen Termine, die heute schon angefangen haben, und die App würde sie löschen. So geht es: Vorher **„Datum anpassen“** → **„Anfang von Tag“** auf **Aktuelles Datum** anwenden, und hier filtern: **Startdatum** *ist nach* [angepasstes Datum] und **Startdatum** *ist vor* [angepasstes Datum + 14 Tage].
   - Die Anzahl Tage muss zur Einstellung in der App passen (**Mehr → Einstellungen → Apple Kalender & Erinnerungen**).
   - Keinen Kalender-Filter setzen, dann werden **alle Kalender** genommen
   - Sortieren nach: Startdatum
2. **„Wiederholen mit jedem“** → zuerst Aktion **„Text ersetzen“**: in **Wiederholungsobjekt › Titel** ersetze `"` durch `'`. Damit gehen Anführungszeichen im Titel nicht kaputt. Dann **„Text“**:
   ```
   {"titel":"[Geänderter Text]","start":"[… › Startdatum, ISO 8601]","ende":"[… › Enddatum, ISO 8601]","ort":"[… › Ort]","kalender":"[… › Kalender]","ganztaegig":"[… › Ist ganztägig]"}
   ```
3. **„Text kombinieren“** mit `,` → umbenennen in `Termine`

### Block F: Offene Erinnerungen

1. **„Erinnerungen suchen“**: Filter **Ist erledigt** *ist* **falsch** (also: nicht erledigt)
2. **„Wiederholen mit jedem“** → **„Text ersetzen“** (`"` → `'` im Titel) → **„Text“**:
   ```
   {"titel":"[Geänderter Text]","faellig":"[… › Fälligkeitsdatum, ISO 8601]","liste":"[… › Liste]","prioritaet":"[… › Priorität]"}
   ```
   Falls es „Liste“ oder „Priorität“ bei dir nicht gibt, lass den Teil einfach weg.
3. **„Text kombinieren“** mit `,` → umbenennen in `Aufgaben`

### Block G: Apple Health als Zeilen mit `"typ":"health"` (empfohlen)

Alle Health-Werte haben **dasselbe Format**. Du baust den Text also nur einmal und kopierst den Block für jede Art:
```
{"typ":"health","art":"schritte","start":"[… › Startdatum, ISO 8601]","ende":"[… › Enddatum, ISO 8601]","wert":"[… › Wert]","einheit":"[… › Einheit]"}
```

| `art` | Health-Typ in „Gesundheitsproben suchen“ | Tipp |
|---|---|---|
| `schritte` | Schritte | **Gruppieren nach: Tag** (Tagessumme) |
| `schlaf` | Schlafanalyse | ein Eintrag pro Phase, `wert` = Phase („Kern“, „Tief“, „REM“, „Wach“, „Im Bett“, „Schlafend“; Englisch geht auch) |
| `gewicht` | Gewicht | kg |
| `groesse` | Größe | cm oder m, beides wird erkannt |
| `kfa` | Körperfettanteil | „0,18“ oder „18 %“, beides wird erkannt |
| `wasser` | Wasser | Gruppieren nach Tag; ml oder l |
| `alkohol` | Alkoholische Getränke | Gruppieren nach Tag |
| `kalorien` | Nahrungsenergie | Gruppieren nach Tag; kcal |
| `protein`, `kohlenhydrate`, `fett` | Protein, Kohlenhydrate, Fett gesamt | Gruppieren nach Tag; g |
| `ruhepuls` | Ruheherzfrequenz | ein Wert pro Tag |
| `puls` | Herzfrequenz | **Gruppieren nach: Tag**, sonst kommen sehr viele Einzelwerte. Die App zeigt den Durchschnitt pro Tag |
| `aktivEnergie` | Aktive Energie | Gruppieren nach Tag; kcal (kJ wird umgerechnet) |
| `ruheEnergie` | Ruheenergie | Gruppieren nach Tag; kcal |
| `distanz` | Distanz (Gehen + Laufen) | Gruppieren nach Tag; km, m oder mi |
| `stockwerke` | Stockwerke | Gruppieren nach Tag |
| `hrv` | Herzfrequenzvariabilität | ms; mehrere Werte pro Nacht -> Durchschnitt |
| `sauerstoff` | Blutsauerstoff | „0,97“ oder „97 %“ |
| `atemfrequenz` | Atemfrequenz | Atemzüge pro Minute; Durchschnitt pro Tag |
| `blutdruckSys`, `blutdruckDia` | Blutdruck (systolisch / diastolisch) | mmHg |
| `achtsamkeit` | Achtsamkeitsminuten | Dauer aus Start/Ende, falls kein Wert kommt |
| `vo2max` | Cardiofitness (VO2max) | ein Wert, wenn vorhanden |

**Welche Werte schickt deine Uhr?** Das hängt vom Modell und von der Freigabe ab. Nachsehen: **Health → Profilbild → Apps → Garmin Connect**. Dort steht, welche Kategorien Garmin Connect in Health schreiben darf. Baue nur für diese einen Block, die anderen bleiben in Life einfach leer. Neue Werte erscheinen in Life bei **Fitness → Aktivität von der Uhr** (Energie, Distanz, Stockwerke, Achtsamkeit) und bei **Körper** (Ruhepuls, Puls, HRV, Blutsauerstoff, Atemfrequenz, VO2max, Blutdruck). Karten ohne Werte bleiben ausgeblendet.

#### Als eigener Kurzbefehl „Dashboard Health“
Am übersichtlichsten ist ein dritter Unter-Kurzbefehl neben „Dashboard Kalender“ und „Dashboard Erinnerung“. Für **jede** Art aus der Tabelle:
1. **„Health-Messungen suchen“**: Typ = die Art, Startdatum *ist in den letzten* **7 Tagen**, Sortieren nach Startdatum, Limit aus. *Gruppieren nach Tag* nur, wo es in der Tabelle steht.
2. **„Wiederholen mit jedem“** → **„Text“** mit der Zeile oben (`art` passend ändern, 🟦 = Objekt wiederholen › Startdatum / Enddatum (ISO 8601, mit Zeit) / Wert / Einheit).
3. **„Text kombinieren“** mit **Neue Zeilen** → **„Zu Variable hinzufügen“** `Health` (hängt alle Arten aneinander).

Am Ende: **„Text kombinieren“** von `Health` mit Neue Zeilen → **„Ausgabe stoppen und ausgeben“**. In „Life Sync“ dann zusätzlich **„Kurzbefehl ausführen“ → Dashboard Health** und die Ausgabe als dritte Zeile in den Text vor „In Zwischenablage kopieren“.

So reagiert die App:
- `wert` darf Einheit und Komma enthalten (`"72,4 kg"`, `"1,5 l"`). Die Zahl wird herausgelesen.
- Gleiche `art` + gleicher `start` = derselbe Wert, er wird **ersetzt** statt doppelt gespeichert. Bei Schlaf zählt zusätzlich die Phase, weil iPhone und Uhr oft Phasen mit derselben Startzeit melden.
- Ein Health-Wert für einen Tag **ersetzt** die eigene Eingabe in der App für diesen Tag (z. B. Wasser-Gläser, Schlaf, Gewicht). Solche Werte zeigt die App mit einem kleinen Herz ❤️ an.
- Eine unbekannte `art` wird trotzdem gespeichert und beim Import gemeldet.
- Kaputte Zeilen werden übersprungen und mit Zeilennummer gemeldet, der Rest wird importiert.

Diese Zeilen kannst du einfach mit allen anderen Zeilen (Termine mit `"typ":"termin"`, Aufgaben mit `"typ":"aufgabe"`) per **„Text kombinieren“ (Neue Zeile)** zu einem Text zusammenfügen.

### Zum Schluss: alles zusammensetzen

1. Aktion **„Text“** mit diesem Inhalt (die Namen in [ ] sind die umbenannten Variablen):
   ```
   {"version":1,"schritte":[[Schritte]],"workouts":[[Workouts]],"schlaf":[[Schlaf]],"gewicht":[[Gewicht]],"termine":[[Termine]],"aufgaben":[[Aufgaben]]}
   ```
   Den Zeitraum für Termine stellst du in der App ein (ein früher hier mitgeschicktes `"termineTage"` wird nicht mehr beachtet).
   Achtung: Jede Variable steht **innerhalb** von eckigen Klammern `[ ]`. Das sind die JSON-Listen.
2. Aktion **„In Zwischenablage kopieren“**
3. Optional: Aktion **„Mitteilung anzeigen“**: „Daten kopiert – jetzt Life öffnen und importieren“

**Erster Start:** iOS fragt einmal, ob der Kurzbefehl auf Health, Kalender und Erinnerungen zugreifen darf. Erlaube alles (bei Health: alle Kategorien, die du abfragst, z. B. Schritte, Schlaf, Gewicht, Herzfrequenz, Ruheherzfrequenz, HRV, Blutsauerstoff, Atemfrequenz, aktive Energie).

**Testen:** Füge vor „In Zwischenablage kopieren“ kurz eine **„Schnellansicht“** ein. Dann siehst du den Text. Kopiere ihn notfalls und füge ihn in der App unter **Mehr → Einstellungen → Daten importieren → Text einfügen** ein. Dort bekommst du eine verständliche Fehlermeldung, falls etwas nicht stimmt.

---

## 2b. Kurzbefehl „Life Sync“ (Abgleich in beide Richtungen)

Damit Termine und Erinnerungen, die du **in Life** anlegst, änderst oder abhakst, auch in Apple ankommen, gibt es einen zweiten Kurzbefehl. Life startet ihn selbst, wenn du auf **„🔄 Mit Apple abgleichen“** tippst, und übergibt ihm die Änderungen, zum Beispiel:

```json
{ "aktionen": [
  { "typ": "termin", "neu": { "titel": "Nachhilfe", "start": "2026-10-08T15:00:00.000Z", "ende": "2026-10-08T16:00:00.000Z", "ort": "Bibliothek" } },
  { "typ": "termin", "loeschen": { "titel": "Gym", "start": "2026-10-09T15:30:00.000Z" } },
  { "typ": "erinnerung", "erledigt": { "titel": "Vokabeln Kapitel 5" } },
  { "typ": "erinnerung", "neu": { "titel": "Referat üben", "faellig": "2026-10-10", "liste": "Schule" } }
] }
```
Ändern = altes löschen und neues anlegen. Am Ende ruft „Life Sync“ den Export-Kurzbefehl auf, damit alle aktuellen Daten zurück in die Zwischenablage kommen.

> ⚠️ Der Kurzbefehl muss **genau „Life Sync“** heißen, sonst findet Life ihn nicht. Der Export-Kurzbefehl muss **„Life Dashboard Export“** heißen.

### Aufbau
**Kurzbefehle → + → Name „Life Sync“**. Unten auf **ⓘ** tippen und **„Kurzbefehl-Eingabe empfangen“** mit dem Typ **Text** einschalten.

1. **„Wörterbuch abrufen“** von **Kurzbefehl-Eingabe**
2. **„Wörterbuchwert abrufen“**: Schlüssel `aktionen` → umbenennen in `Aktionen`
3. **„Wiederholen mit jedem“** in `Aktionen`. Darin:
   1. **„Wörterbuchwert abrufen“** `typ` von *Wiederholungsobjekt*
   2. **„Wenn“** *Wörterbuchwert* **ist** `termin`:
      - **Löschen:** **„Wörterbuchwert abrufen“** `loeschen` (von *Wiederholungsobjekt*) → **„Wenn“** *hat beliebigen Wert*:
        - `titel` und `start` daraus abrufen → **„Datum abrufen“** aus `start`
        - **„Kalenderereignisse suchen“**: *Titel ist* [titel] und *Startdatum ist* [Datum], Limit 1
        - **„Ereignisse entfernen“** (in den Optionen die Bestätigung ausschalten, sonst fragt iOS jedes Mal)
      - **Neu:** **„Wörterbuchwert abrufen“** `neu` → **„Wenn“** *hat beliebigen Wert*:
        - `titel`, `start`, `ende`, `ort` abrufen, Start und Ende jeweils mit **„Datum abrufen“** umwandeln
        - **„Neues Ereignis hinzufügen“**: Titel, Startdatum, Enddatum, Ort einsetzen. Kalender: dein Standardkalender.
   3. **„Sonst wenn“** *Wörterbuchwert* **ist** `erinnerung`:
      - **Erledigt:** `erledigt` abrufen → Wenn vorhanden: `titel` abrufen → **„Erinnerungen suchen“** *Titel ist* [titel], *Ist erledigt ist falsch*, Limit 1 → **„Erinnerung bearbeiten“**: **Ist erledigt = an**
      - **Wieder offen:** `wiederOffen` abrufen → wie oben, aber *Ist erledigt ist wahr* suchen und **Ist erledigt = aus**
      - **Löschen:** `loeschen` abrufen → **„Erinnerungen suchen“** *Titel ist* [titel] → **„Erinnerungen entfernen“**
      - **Neu:** `neu` abrufen → `titel`, `faellig` abrufen → **„Erinnerung hinzufügen“**: Titel, Fälligkeitsdatum (über „Datum abrufen“), Liste: deine Standardliste
4. Nach „Ende der Wiederholung“: **„Kurzbefehl ausführen“** → **Life Dashboard Export**
5. Optional: **„Mitteilung anzeigen“**: „Abgeglichen – zurück zu Life und Importieren tippen“

Die Aktion „Erinnerung bearbeiten“ heißt je nach iOS-Version auch **„Erinnerungsdetail festlegen“**.

### Was „Life Sync“ in die Zwischenablage kopiert
Termine und Aufgaben zusammen, **ein JSON-Objekt pro Zeile**. Das Feld `"typ"` sagt, was es ist; ohne `"typ"` ist es ein Termin.
```
{"typ":"termin","titel":"Mathe","start":"2026-10-12T08:00:00+02:00","ende":"2026-10-12T09:30:00+02:00"}
{"typ":"aufgabe","titel":"Bio-Referat fertig machen","faellig":"2026-10-14T18:00:00+02:00","liste":"Schule","prioritaet":"Hoch","markiert":"Ja","notiz":"Folien 5 bis 10"}
```
- `faellig` darf leer sein. `prioritaet`: Hoch / Mittel / Niedrig / Keine. `markiert`: Ja / Nein.
- Gleicher Titel + gleiche Liste = dieselbe Aufgabe (wird ersetzt, nicht verdoppelt).
- Aufgaben aus Erinnerungen, die beim nächsten Import fehlen, werden in Life abgehakt. Selbst in Life angelegte Aufgaben bleiben unberührt.
- Liste „Schule“ erscheint bei Schule → Hausaufgaben, andere Listen lassen sich unter Ziele & Projekte einem Projekt zuordnen.
- Auch erlaubt: ein Array `[…]` oder Objekte direkt hintereinander. Leere Zeilen werden ignoriert. Ist eine Zeile kaputt, zeigt Life genau diese Zeile an.

### Ablauf im Alltag
1. In Life auf Heute oben rechts auf **↻** tippen (oder Einstellungen → Apple Kalender & Erinnerungen → **„Mit Apple abgleichen“**). Die Kurzbefehle-App öffnet sich und erledigt alles.
2. Oben links auf **„◀ Life“** tippen (oder zurückwischen).
3. Life zeigt **„Jetzt die aktuellen Apple-Daten übernehmen“** → **Importieren** → **Einfügen** (oder unter *Mehr → Einstellungen → Daten importieren* → **„Life Sync einfügen“**). Danach steht da, wie viele Termine und Aufgaben übernommen wurden.

Einträge mit ⏳ sind in Life geändert, aber noch nicht von Apple bestätigt. Nach dem Import verschwindet das ⏳.

---

## 2d. Automatisches Backup über „Life Sync“

Ist in Life unter **Mehr → Einstellungen → Backup → „Automatisch in iCloud sichern“** der Schalter an, gibt Life dem Kurzbefehl bei jedem Abgleich zusätzlich das komplette Backup mit. Weil das Backup zu groß für die Adresse ist, kommt es über die **Zwischenablage**. Das Wörterbuch hat dann zwei neue Schlüssel:

```json
{ "aktionen": [ … ], "backup": "{\"app\":\"life-dashboard\", …}", "backupName": "Life Backup Mi.json" }
```

`backupName` enthält den Wochentag (Mo bis So). So entstehen höchstens **7 Dateien**, jede wird nach einer Woche überschrieben, und du kommst bis zu 7 Tage zurück.

### Diese Aktionen in „Life Sync“ ergänzen
Direkt **nach Schritt 1** („Wörterbuch abrufen“ von Kurzbefehl-Eingabe), also noch **vor** „Wiederholen mit jedem“:

1. **„Wörterbuchwert abrufen“**: Schlüssel `backup` von **Wörterbuch** → umbenennen in `Backup`
2. **„Wenn“** *Backup* **hat beliebigen Wert**:
   1. **„Wörterbuchwert abrufen“**: Schlüssel `backupName` von **Wörterbuch** → umbenennen in `Dateiname`
   2. **„Text“**: als Inhalt die Variable **Backup** einsetzen
   3. **„Namen festlegen“**: *Text* → Name **Dateiname**
   4. **„Datei sichern“**: *Umbenannte Datei*. Dienst: **iCloud Drive**. „Fragen, wo gesichert werden soll“ **aus**. Unterpfad: `Life Backup/`. **„Überschreiben, wenn Datei existiert“ an**.
3. **„Ende Wenn“**

Wichtig: Bei **Schritt 2** (`aktionen` abrufen) muss als Eingabe weiter das **Wörterbuch** aus Schritt 1 stehen, nicht das Ergebnis der neuen Aktionen. Tippe dazu auf das Eingabefeld und wähle wieder *Wörterbuch*.

Die Dateien liegen danach in der Dateien-App unter **iCloud Drive → Kurzbefehle → Life Backup**. Wiederherstellen: in Life **Mehr → Einstellungen → Backup → „Backup wiederherstellen“** → Datei wählen.

Gut zu wissen:
- Life schickt die Änderungen wie bisher mit. Ohne die neuen Aktionen funktioniert der Abgleich weiter, es wird nur nichts gespeichert. Prüfe deshalb einmal in der Dateien-App, ob die Datei ankommt.
- Ist der Schalter aus, bekommt der Kurzbefehl die Daten wie früher als Text (ohne Backup). Die neuen Aktionen stören dann nicht.
- Nicht im Backup: die KI-Schlüssel und die Einstellung Hell/Dunkel (beides liegt nur auf dem Gerät).

---

## 2c. Kurzbefehl „Life Timer“ (für den Fokus-Timer)

Eine Web-App kann bei gesperrtem iPhone nicht klingeln. Darum stellt Life beim Start einer Pomodoro-Phase über diesen Kurzbefehl einen **echten iPhone-Timer**. Life übergibt ihm die Minuten als Text.

**Kurzbefehle → + → Name genau „Life Timer“.** Unten auf **ⓘ** tippen und **„Kurzbefehl-Eingabe empfangen“** mit dem Typ **Text** einschalten.

1. Aktion **„Zahl“** → als Wert **Kurzbefehl-Eingabe** einsetzen
2. Aktion **„Timer starten“** → Dauer: **[Zahl] Minuten**

Fertig. Beim ersten Start fragt iOS, ob Life den Kurzbefehl ausführen darf. Danach tippst du oben links auf **„◀ Life“**, um zurückzukommen.

Gut zu wissen:
- Hältst du den Fokus-Timer früher an oder beendest ihn, läuft der iPhone-Timer weiter. Kurzbefehle können einen Timer nicht stoppen. Stopp ihn dann in der Uhr-App.
- Möchtest du das nicht, schalte in Life unter **Fokus → iPhone-Timer** den Schalter aus. Dann klingelt es nur, solange Life offen ist.
- Bei der Stoppuhr wird kein iPhone-Timer gestellt.

---

## 3. Noch einfacher machen

- **Auf den Homescreen legen:** Kurzbefehl lange drücken → **Teilen** → **„Zum Home-Bildschirm“**. Lege ihn direkt neben das Life-Dashboard-Icon.
- **Rückseite tippen:** *Einstellungen → Bedienungshilfen → Tippen → Auf Rückseite tippen → Doppeltippen* → deinen Kurzbefehl wählen. Dann reicht zweimal hinten aufs iPhone tippen.
- **Automatisch jeden Morgen:** *Kurzbefehle → Automation → Neue Automation → Tageszeit* (z. B. 7:30) → **„Sofort ausführen“** → deinen Kurzbefehl. Danach musst du nur noch die App öffnen und „Importieren“ tippen.
  ⚠️ Health-Daten sind gesperrt, solange das iPhone gesperrt ist. Wähle deshalb eine Uhrzeit, zu der du das Handy meist schon benutzt.

**Warum nicht ganz automatisch?** Eine Web-App kann nicht im Hintergrund laufen und nicht selbst auf Health zugreifen. Auch das Antippen von „Einfügen“ ist eine Schutzfunktion von iOS, die sich nicht abschalten lässt. Zwei Taps sind deshalb das Minimum.

---

## 4. Noten aus Notan (CSV)

In der App: **Schule → Noten importieren (CSV)**. Falls Notan einen CSV- oder Excel-Export hat, exportiere die Noten und öffne die Datei. Erkannt werden die Spalten **Fach** und **Punkte** (oder **Note** 1–6, wird umgerechnet), optional **Art**, **Gewicht**, **Datum**. Eine Vorlage liegt in `docs/noten-vorlage.csv`.

Falls Notan keinen Export hat, trag die Noten in der App von Hand ein. Mit den Punkte-Knöpfen dauert das pro Note etwa 3 Taps. Oder du überträgst sie einmal in die Vorlage (z. B. in Numbers oder Excel, als CSV speichern) und importierst sie.
