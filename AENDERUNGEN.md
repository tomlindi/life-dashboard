# Änderungen

Neueste Version steht oben. Jede Version hat einen Git-Tag (z. B. `v1.0.0`).
Versionsnummern: neue Funktion → 1.0.0 wird 1.1.0, Fehlerkorrektur → 1.1.0 wird 1.1.1.
Die aktuelle Version steht in der App ganz unten unter Mehr → Einstellungen.

**Zu einer alten Version zurück:**
- Nur anschauen (am PC): `git checkout v1.0.0`, danach `npm run dev`. Zurück zur neuesten mit `git checkout main`.
- Online wirklich zurücksetzen: `git revert --no-edit v1.0.0..HEAD` und `git push`. Dabei entstehen neue Commits, die alles seit v1.0.0 rückgängig machen. Der Verlauf bleibt erhalten, und GitHub Pages baut automatisch die alte Version.

## 1.26.0 – 31.12.2026

**Ausdauer-Pläne auf der Uhr.** Laufen, Rad und Schwimmen mit deinem Plan, Haken und Pausen.

- Im Ausdauer-Plan gibt es „Heute auf die Uhr“. Programmtage kommen von selbst mit.
- Neue Trainingsseiten für die Garmin, Anleitung in docs/UHR-TRAINING.md. Braucht den neuen Life-Worker.

## 1.25.1 – 30.12.2026

- **Gym auf der Uhr ohne Garmin-Aktivität:** Nichts landet mehr in Garmin Connect oder Strava. Puls und Pulszonen kommen direkt von der Uhr.

## 1.25.0 – 30.12.2026

**Gym auf der Uhr.** Deine Pläne kommen auf die Garmin, die Sätze danach von selbst in den Verlauf.

- Unter Mehr → Einstellungen → „Gym auf der Uhr“ einschalten. Läuft über den Life-Worker.
- Die Uhr schlägt den Programmtag von heute vor, mit den Gewichten vom letzten Mal, und vibriert am Pausenende.
- Trainiert wird auch ohne Netz, das Training kommt später nach.
- Anleitung: `docs/UHR.md`

## 1.24.0 – 28.12.2026

**Kalender sieht jetzt aus wie Apple Kalender in iOS 26.**

- **Kompakt und Liste:** Unter jedem Tag steht ein Farbstreifen mit einem Stück pro Termin statt Punkten.
- **Gestapelt:** zwei bis drei Balken pro Tag, bei mehr steht „+4“ darunter.
- **Details:** Termine als Kästen mit Titel und Uhrzeit, ganztägige als Pille mit Symbol. Die Wochen wachsen mit dem vollsten Tag.
- **Liste:** Termine ohne Karte, mit Trennlinien. Vergangenes ist blasser, Nächte zeigen am Morgen nur das Ende.
- Kalenderwochen links am Rand, die aktuelle in Rot.
- Runde Glasknöpfe oben, „Heute“ und die Kalenderauswahl schweben unten. Das Zeichen oben zeigt, welche Ansicht an ist.
- Weißer bzw. schwarzer Grund ohne Farbschein, solange der Kalender offen ist.
- Beim Öffnen steht die Woche von heute im Bild, auch wenn der Monat nicht ganz draufpasst.

## 1.23.0 – 27.12.2026

**Belastung geht jetzt bis 100,** wie Erholung und Schlaf.

- Harte Minuten zählen mehr: Zone 4 gibt 5 statt 4 Punkte pro Minute, Zone 5 gibt 7 statt 5.
- Beim Gym zählt der höhere Wert aus Puls und Anstrengung, weil der Puls dort wenig sagt. Ohne Angabe gilt mittlere Anstrengung.
- Ältere Trainings werden automatisch neu gerechnet.

## 1.22.0 – 26.12.2026

**Alles bewegt sich.** Eine gemeinsame Feder wie bei iOS steckt jetzt in der ganzen App.

- **Kalender:** Jahr und Monat zoomen ineinander, die Zahlen der Woche wandern in die Tagesansicht. Tage, Wochen, Monate und Jahre kleben beim Wischen am Finger. Neue Termine ploppen auf.
- **Fenster** fahren hoch und wieder runter und lassen sich mit dem Finger wegziehen.
- **Leiste und Umschalter:** Die farbige Fläche gleitet zur neuen Stelle.
- **Seiten** kommen von rechts, beim Zurückgehen von links, die Karten kurz nacheinander. Neue Seiten fangen oben an, beim Zurückgehen stehst du wieder dort, wo du warst.
- Knöpfe geben sofort nach und federn zurück.
- Mehrtägige Termine zeigen auf Heute „Tag 5 von 16“ statt Stunden.

Mit „Bewegung reduzieren“ in iOS ist alles aus.

## 1.21.0 – 26.12.2026

**Kalender neu, in drei Ebenen: Jahr, Monat, Tag.** Oben links geht es immer eine Ebene zurück.

- **Monat** zum Durchscrollen, mit vier Ansichten: Kompakt, Gestapelt, Details, Liste. Mehrtägige Termine laufen als Balken durch.
- **Tag** mit Stundenraster und roter Linie für jetzt. Überschneidende Termine stehen nebeneinander, wischen blättert. Auch zwei Tage (am PC die ganze Woche) oder als Liste.
- **Lange drücken** auf eine freie Stelle legt dort einen Termin an (am PC Doppelklick).
- **Termin antippen** zeigt erst die Einzelheiten, der Ort öffnet Apple Karten.
- **Suche** im Kalender. Die App-Suche und die Karte auf Heute öffnen jetzt direkt den richtigen Tag.
- Fällige Erinnerungen stehen oben im Tag und lassen sich dort abhaken.

## 1.20.1 – 26.12.2026

**Kein Streifen mehr unten.** Auf dem iPhone füllt Life jetzt den ganzen Bildschirm, die Leiste sitzt wieder richtig (Fehler in iOS 26).

## 1.20.0 – 26.12.2026

**Kalender ohne Kurzbefehl.** Life spricht direkt mit deinem iCloud-Kalender: Termine kommen beim Öffnen von selbst, Änderungen landen sofort bei Apple. Beim Anlegen wählst du den Kalender. Einrichten unter Mehr → Einstellungen → „Kalender & Timer direkt“.

**Mitteilung vom Fokus-Timer.** Am Ende einer Runde oder Pause meldet sich dein iPhone, auch gesperrt. Hältst du an oder beendest, kommt nichts.

Beides läuft über einen eigenen Cloudflare Worker (docs/OHNE-KURZBEFEHLE.md). Ohne ihn bleibt alles wie bisher.

## 1.19.0 – 26.12.2026

**Körper neu.** Oben „Herz“ mit Ruhepuls im Vergleich zu deinem Schnitt und HRV. Neu sind die Pulskurve des Tages (mit Schlaf und Training, ‹ › für frühere Tage), Pulszonen pro Woche, der Ausdauer-Trend (VO2max und Ruhepuls, VO2max bis zu ein Jahr zurück) und „Was beeinflusst dich“ (HRV nach langen und kurzen Nächten, nach Pausen und harten Trainings). Karten stehen in Gruppen, die Kurve der Größe und leere Felder sind weg.

**Pulskurve freischalten.** Der Garmin-Worker braucht dafür einmal ein Update: Einstellungen → Garmin → „Worker-Code kopieren“.

**Einstellungen aufgeräumt.** Eine kurze Liste statt einer langen Seite, jeder Punkt öffnet seine eigene Seite.

## 1.18.3 – 26.12.2026

**Fitness im Stil der App.** Reiter, Karten, Titel, Umschalter und Knöpfe sehen jetzt aus wie in Schule und Schlaf, auch im laufenden Training, bei Plänen und der Stoppuhr. Das Wochenziel stellst du ganz unten im Reiter Training ein, „+ Eintragen“ steht bei „Zuletzt“ und im Verlauf.

**Tipp weg.** „Tipp für heute“ ist von der Startseite verschwunden.

## 1.18.2 – 26.12.2026

**Animation sauber.** Ringe, Balken und Zahlen starten zusammen und laufen im Gleichschritt: schnell los, sanft ans Ziel. Zahlen wackeln beim Zählen nicht mehr, Diagramme bewegen sich genauso.

## 1.18.1 – 26.12.2026

**Heute aufgeräumt.** Jede Info steht nur noch einmal da: Ringe mit Tipp, Termine, Aufgaben, Klausur (in den 14 Tagen davor), Gewohnheiten, dann Schritte, Wasser und Fokus. Timer, Geburtstage und Backup-Hinweis erscheinen nur bei Bedarf, der Wochenrückblick sonntags. Alles andere ist aus und lässt sich unter Einstellungen → Heute anpassen einschalten. Eine eigene Reihenfolge von früher wird dabei einmal zurückgesetzt.

**Mehr in Gruppen.** Gesundheit, Schule & Zukunft und Alltag passen jetzt auf einen Bildschirm. Import, Backup und „Bereiche anzeigen“ stehen in den Einstellungen. Hobbys, Freunde und Stimmung sind ausgeblendet, die Daten bleiben.

**Von leer auf voll.** Ringe und Balken füllen sich beim Öffnen einer Seite, die Zahlen in den Ringen zählen mit hoch. Mit „Bewegung reduzieren“ am iPhone steht alles sofort da.

**Leiste unten.** Immer fünf Knöpfe, nichts scheint mehr durch.

## 1.18.0 – 25.12.2026

**Echte Daten sind sicher.** Beispieldaten füllen nur noch leere Tage und überschreiben nichts mehr. Eine leere oder kaputte Backup-Datei wird abgelehnt, bevor etwas gelöscht wird.

**Persönliches raus aus dem Code.** OP-Datum und Studiennotizen stehen nicht mehr im öffentlichen Code. Schon gespeicherte Daten bleiben. Zeigt Knie kein Datum an, trag es dort einmal ein.

**Nachtragen und Finden.** Mahlzeiten lassen sich mit ‹ › auch für frühere Tage eintragen. Buchungen kannst du antippen und ändern, ältere erscheinen über „Mehr anzeigen“. Die Suche findet auch Mahlzeiten, Hausaufgaben, Ziele und Studium.

**Ferien.** Die Schlafenszeit kennt Ferien und Feiertage in Baden-Württemberg. Bewegliche Ferientage trägst du unter Schlaf → „Eigene freie Tage“ ein.

**Heute kürzer.** „Erholung“ und „Bereiche“ sind anfangs aus, weil es sie schon in „Dein Tag“ und unter „Mehr“ gibt (Einstellungen → Heute anpassen). Bleibt die App über Mitternacht offen, wechselt sie auf den neuen Tag.

**Korrekturen.** „1.234,50“ und „1.000“ werden richtig gelesen. „Testspiel“, „Abiball“ oder „Gartenarbeit“ sind keine Klausuren mehr. Das Tagebuch speichert von selbst. Termine können nicht mehr vor ihrem Beginn enden. Schmerz 0 lässt sich eintragen. Neue Gewohnheiten rechnen die Quote erst ab dem ersten Haken. Sätze ohne Wiederholungen lassen sich nicht mehr abhaken.

## 1.17.1 – 25.12.2026

**Pausenleiste bleibt fest.** Beim Start und Ende einer Pause rutschen die Sätze nicht mehr. Ohne Pause steht dort, wie viele Sätze geschafft sind.

## 1.17.0 – 25.12.2026

**Fitness wie Athlete Reboot.** Vier Reiter: Training, Pläne, Verlauf, Fortschritt. Das Training hat jetzt eine feste Kopfzeile mit Uhr und Pause, Aufwärmsätze, Wischen (rechts = Muskelversagen, links = löschen), Übungen tauschen, Countdown für Zeit-Übungen wie Plank und am Ende Bewertung und neue Bestwerte.

**Ausdauer und Programme.** Stoppuhr, Intervall-Pläne, die dich durch die Abschnitte führen, und Programme über mehrere Wochen mit automatischer Steigerung.

**Fortschritt.** Wochenvergleich, Gesamtkraft in Prozent, Bestwerte mit Verlauf. Belastung, Trainingskalender, Gewicht und Schritte sind jetzt auch hier.

**Umzug aus Athlete Reboot.** Backup dort exportieren und unter Pläne → „Datei laden“ auswählen. Doppelte Trainings werden übersprungen, hier wird nichts gelöscht. Über 100 neue Übungen in der Auswahl.

## 1.16.0 – 25.12.2026

**Aufgeräumt.** Beim Scrollen läuft der Text nicht mehr hinter die Statusleiste. Erklärtexte unter den Karten sind weg (in Einstellungen, Import und Backup bleiben die Anleitungen). Unter Körper erscheinen nur noch Karten mit Werten.

**Schlaf ohne alte Nächte.** Die Liste früherer Nächte und der Wochenschnitt sind weg, die Diagramme bleiben. Die Daten bleiben gespeichert.

## 1.15.0 – 25.12.2026

**Drei Ringe auf Heute.** Die Karte „Dein Tag“ zeigt Erholung und Schlaf (0 bis 100) und Belastung (0 bis 21, aus den Trainings von heute). Bei der Erholung zählt die HRV jetzt am meisten, dadurch kann der Wert anders ausfallen als vorher.

**Garmin-Werte einzeln.** Neue Karte auf Heute mit jedem Wert von der Uhr für sich: Schlaf, Schlafwert, HRV, Ruhepuls, Body Battery, Stress, Schritte und mehr, mit deinem Schnitt der letzten 4 Wochen (HRV: Normalbereich). Antippen öffnet den passenden Bereich, ausblenden unter Einstellungen → Heute anpassen.

## 1.11.1 – 25.12.2026

**Puls ohne Messung.** Tage, für die der Kurzbefehl beim Puls eine 0 liefert, zählen nicht mehr als Wert und verfälschen weder Schnitt noch Verlauf noch Erholung.

## 1.11.0 – 25.12.2026

**Neues Aussehen „Dark Glass“.** Karten aus Glas über einem farbigen Schein, am Handy eine schwebende Leiste unten, am PC eine Seitenleiste links. Heute ist ein Raster mit vier Kacheln (Schritte, Schlaf, Wasser, Fokus), Schritte-Diagramm und Wochenraster für Gewohnheiten, in dem du vergangene Tage nachträgst.

**Suche und „+ Eintrag“.** Die Suche auf Heute (am PC Strg/⌘ K) findet Seiten, Termine, Erinnerungen, Notizen, Projekte, Fächer, Klausuren, Freunde und Hobbys. „+“ legt Aufgaben, Termine, Notizen, Workouts, Ausgaben, Schlaf und Wasser an.

**Puls.** Puls und Ruhepuls aus Apple Health (z. B. von der Garmin-Uhr) stehen auf Heute und mit Verlauf unter Körper. Dafür „Life Sync“ ergänzen: docs/KURZBEFEHL.md, Block G.

**Schlafindex.** Neuer Verlauf und ein Tipp, was am meisten Punkte gekostet hat. Den Garmin Sleep Score kannst du bei „Schlaf eintragen“ dazuschreiben, er erscheint als zweite Linie.

**Erholung auf Heute.** Eigener Richtwert von 0 bis 100 aus Schlaf (50), Ruhepuls gegenüber deinem Schnitt (30) und Training der letzten zwei Tage (20). Fehlende Teile werden ausgelassen.

## 1.10.0 – 11.11.2026

**Neuer Bereich Knie.** Reha nach der Kreuzband-OP: oben Tag und Woche seit der OP (Datum änderbar) mit Ring für die Übungen von heute und einer Serie, wie viele Tage in Folge alle Übungen erledigt waren. Bei „Heute“ hakst du die Physio-Übungen ab und trägst Schmerz (0–10), Schwellung, Beugung und Streckdefizit in Grad und eine Notiz ein. Mit ‹ › gehst du zu früheren Tagen. „Verlauf“ zeigt Beugung, Streckdefizit oder Schmerz über die Tage nach der OP. „Meilensteine“ sind die Schritte zurück zum Handball (Vorlage per Knopf, eigene dazu), abgehakt wird mit Datum. Übungen legst du unter „Übungen vom Physio“ an und schaltest sie ein oder aus. Die App plant selbst kein Training.

**Neuer Bereich Studium.** Dein Ziel oben, darunter Zähler (in Prüfung, beworben, Zusagen) und die nächste Frist. Hochschulen und Firmen fürs Praxisstudium haben einen Status (Idee bis Zusage/Absage), Favoriten-Stern, Ort, Link und Notizen, Favoriten stehen oben. „Aufgaben & Fristen“ sortiert nach Datum und färbt knappe Fristen orange, fällige rot.

**Knie-Karte auf Heute.** Tag nach der OP und Fortschritt der Übungen, Antippen öffnet den Bereich. Neue Karten stehen unten, verschieben oder ausblenden unter Einstellungen → Heute anpassen.

## 1.9.0 – 14.10.2026

**Heute anpassen.** Unter Mehr → Einstellungen → „Heute anpassen“ lässt sich jede Karte der Startseite ein- und ausschalten (z. B. den Schnell-Eintrag) und per Ziehen sortieren. „Standard wiederherstellen“ setzt alles zurück.

**Apple-Abgleich dezenter.** Der große Knopf „Mit Apple abgleichen“ ist von Heute, Kalender und Erinnerungen verschwunden. Auf Heute gibt es oben rechts ein kleines ↻ (mit der Zahl offener Änderungen), den großen Knopf und den letzten Abgleich findest du unter Einstellungen → Apple-Abgleich.

**Automatisches Backup in iCloud.** Unter Mehr → Backup → „Automatisch in iCloud sichern“ einschalten: Bei jedem Abgleich speichert der Kurzbefehl „Life Sync“ ein Backup als „Life Backup <Wochentag>.json“ in iCloud Drive → Kurzbefehle → Life Backup. Eine Datei pro Wochentag, du kommst bis zu 7 Tage zurück. Dafür muss „Life Sync“ einmal um ein paar Aktionen ergänzt werden: docs/KURZBEFEHL.md, Abschnitt 2d.

**Lernzeit pro Fach.** Im Fokus-Timer wählst du unter „Wofür?“ ein Fach, jede Fokuszeit wird dem Fach zugeordnet. Die Statistik zeigt „Diese Woche pro Fach“. Auf jeder Fachseite steht die Lernzeit (diese Woche, für die nächste Klausur, gesamt) mit „Jetzt lernen“. Auf Heute zeigt die neue Karte „Nächste Klausur“ Fach, Countdown und die Lernzeit der letzten 14 Tage, „Lernen“ startet direkt den Fokus-Timer für das Fach.

**Hobby-Timer auf Heute.** Läuft ein Hobby-Timer, steht oben auf Heute ein Banner mit Zeit und Stopp-Knopf.

**Hell-Modus verbessert.** Helle Akzentfarben (Hellblau, Gelb, Grün …) werden bei Überschriften und Links im hellen Modus automatisch dunkler und sind besser lesbar. Schalter und blaue Knöpfe haben jetzt die richtigen Farben.

## 1.8.0 – 14.10.2026

**Hell, Dunkel oder Automatisch.** Unter Mehr → Einstellungen → „Darstellung“ lässt sich die App hell oder dunkel schalten, „Automatisch“ folgt der Einstellung des iPhones. Standard bleibt Dunkel. Die Wahl gilt pro Gerät.

**Notizen.** Neuer Bereich „Notizen“ (unter Mehr, auch als Dock-Seite wählbar) wie in Apple Notizen: Ordner, Suche, Anpinnen, Gruppen nach Datum (Heute, Gestern, Letzte 7 Tage …). Die erste Zeile ist der Titel. Mit dem Checklisten-Knopf werden Zeilen zu abhakbaren Punkten, Enter macht den nächsten Punkt, Enter in einem leeren Punkt beendet die Checkliste. Speichert automatisch. Schnellnotizen von „Heute“ landen im Ordner „Notizen“ und öffnen sich per Tipp.

**Hobby-Timer.** Jedes Hobby hat einen Start-Knopf. Der Timer läuft weiter, wenn die App zu ist, und speichert beim Stoppen Beginn und Ende („14:05–15:20 · 1 h 15 min“). Im aufgeklappten Hobby steht das Zeitprotokoll, und „Zeit nachtragen“ trägt Tag, Beginn und Ende von Hand ein.

**Abschnitte in To-do-Listen.** Projekt-Aufgaben und Listen in Erinnerungen lassen sich mit „Abschnitt hinzufügen“ gliedern. Überschrift antippen = umbenennen, verschieben oder löschen (die Aufgaben bleiben). Aufgaben verschieben: im Projekt nach links wischen → „Abschnitt“, bei Erinnerungen im Detail-Fenster. Abschnitte gibt es nur in Life, Apple bekommt sie nicht. Beim Import bleiben sie erhalten.

**Wasserziel einstellbar.** In Ernährung → Wasser auf „… / 2 l“ tippen (oder in den Einstellungen): 1 bis 20 Gläser à 250 ml. Heute-Kachel und Schnell-Eintrag nutzen dasselbe Ziel.

**Neues App-Icon.** Farbige Segmente um einen Punkt auf hellem Grund. Auf dem iPhone erscheint es nach dem erneuten „Zum Home-Bildschirm“ hinzufügen. `npm run icons` erzeugt die Icons aus `icon.png`.

## 1.7.0 – 13.10.2026

**Klausuren bearbeiten.** Unter Schule → „Anstehende Klausuren“ öffnet ein Tipp die Klausur. Thema, Fach, Datum, Uhrzeit, Raum und Lernstoff lassen sich ändern, löschen geht im selben Formular. Uhrzeit, Raum und Lernstoff sind neu und stehen auch in der Liste. Klausuren aus dem Apple Kalender öffnen das Termin-Blatt, Änderungen gehen per Life Sync an Apple.

**Eigene Seite pro Fach.** Über ein aufgeklapptes Fach → „Fachseite & Notizen ›“ kommst du auf die Seite des Fachs: Schnitt im aktuellen Halbjahr, ein Notizfeld (speichert beim Tippen) und aufklappbar Klausuren, Hausaufgaben und Noten. Klausuren aus dem Kalender werden dem Fach anhand des Titels zugeordnet („Mathe-Klausur“ → Mathematik).

## 1.6.0 – 13.10.2026

**Fokus-Timer.** Neuer Bereich „Fokus“ (unter Mehr, auch als Dock-Seite wählbar) mit Pomodoro (Standard 25 min Fokus, 5 min Pause, nach 4 Runden 15 min lange Pause, alles einstellbar) und einer freien Stoppuhr. Der Timer läuft weiter, wenn die App zu ist. Beim Öffnen wird eine abgelaufene Runde mit ihrer geplanten Länge gespeichert. Die Statistik zeigt heute, diese Woche, den Schnitt pro Tag und die letzten 7 Tage als Balken. Läuft ein Timer, steht oben auf Heute ein Banner.

**Echter iPhone-Timer.** Weil eine Web-App bei gesperrtem iPhone nicht klingeln kann, stellt Life beim Pomodoro-Start über den neuen Kurzbefehl „Life Timer“ einen iPhone-Timer (abschaltbar). Anleitung in docs/KURZBEFEHL.md, Abschnitt 2c.

**Korrektur:** Der Pausen-Timer im Gym sitzt jetzt über dem Dock-Knopf statt ihn zu verdecken.

## 1.5.1 – 13.10.2026

**Mehrtägige Termine an allen Tagen.** Bisher erschien ein Termin über mehrere Tage nur an seinem ersten Tag. Jetzt steht er im Kalender an jedem seiner Tage, mit Punkt und in der Tagesliste. Ganztägige Termine stehen oben mit „Tag 2 von 3“, eine Fahrt von Freitag 20:00 bis Sonntag 10:00 zeigt „ab 20:00“, dann „ganztägig“ und „bis 10:00“. Auch das Kalender-Widget auf Heute zeigt laufende mehrtägige Termine, die schon vor heute begonnen haben.

## 1.5.0 – 13.10.2026

**Filter für langfristige Ziele.** Über den Zielen stehen die Chips Alle, Offen und Erreicht (Erreicht = 100 %). Die Auswahl bleibt gespeichert.

**Zuordnen eingeklappt.** „Termine zuordnen“ und „Erinnerungen zuordnen“ sind beim Öffnen der Seite eingeklappt und zeigen nur die Anzahl. Antippen klappt sie auf.

**Aufgaben wie in Apple Erinnerungen.** Auf der Projektseite haben Aufgaben jetzt kleine Kreise, lange Namen brechen sauber unter dem Text um, und die Trennlinien beginnen erst beim Text. Papierkorb und „+“ in jeder Zeile sind weg: Nach links wischen zeigt „Unteraufgabe“ und „Löschen“. Neue Aufgaben tippst du direkt in die leere Zeile am Ende der Liste, Enter springt zur nächsten.

## 1.4.0 – 13.10.2026

**Projekte filtern und sortieren.** Oben auf der Ziele-Seite stehen die Projekte mit Filter-Chips (Alle, Aktiv, Pausiert, Erledigt, Deadline diese Woche), einer Auswahl „Ziel“ und einem Sortieren-Knopf (Deadline, Fortschritt, Name, Zuletzt bearbeitet, Eigene Reihenfolge). Bei „Eigene Reihenfolge“ hältst du ein Projekt gedrückt und ziehst es. Filter und Sortierung bleiben gespeichert. Jede Zeile zeigt nur Farbe, Name, Fortschrittsring, Deadline und offene Aufgaben.

**Eigene Seite pro Projekt.** Ein Tipp auf ein Projekt öffnet seine Seite mit großem Fortschrittsring, Status, Deadline und Ziel. Über „Bearbeiten“ änderst du Name, Farbe, Status, Deadline und Ziel. Darunter liegen aufklappbare Abschnitte: Aufgaben mit Unteraufgaben (Erledigtes eingeklappt als „3 erledigt ›“, neue Aufgaben direkt unten in der Liste), Termine und Erinnerungen (eingeklappt) und Notizen, die beim Tippen gespeichert werden.

**Ziele aufgeräumt.** Bei jedem Ziel sind die zugeordneten Termine und Erinnerungen eingeklappt und zeigen nur die Anzahl. Antippen klappt sie weich auf, der Pfeil dreht sich mit. Zu einem Ziel zählen auch Termine und Erinnerungen seiner Projekte.

## 1.3.0 – 13.10.2026

**Dock wird ein Knopf.** Statt der Leiste gibt es unten rechts einen runden Glas-Knopf mit dem Symbol der Seite, auf der du gerade bist. Antippen klappt ihn weich zu einer Kapsel mit deinen 4 Dock-Seiten und „Mehr“ auf. Eine Seite außerhalb davon steht zusätzlich ganz außen und ist markiert. Daneben tippen oder nach unten wischen klappt ihn zu. Beim Scrollen wird der Knopf kleiner und durchsichtiger. Das Ausblenden auf Detailseiten und der Griff fallen weg, weil der Knopf immer da ist.

**Dock-Seiten und Knopf links.** Unter Einstellungen → Dock-Seiten wählst du die 4 festen Seiten (jetzt auch Kalender und Erinnerungen) und sortierst sie per Gedrückthalten und Ziehen. Der Schalter „Knopf links“ ist für Linkshänder.

**Zurück-Wischen.** Auf allen Seiten mit Zurück-Knopf geht es jetzt auch zurück, wenn du vom linken Bildschirmrand nach rechts wischst. Das gilt in der Homescreen-App; in Safari macht iOS das schon selbst.

## 1.2.0 – 13.10.2026

**Neues Dock im Stil von iOS 26.** Die Tab-Leiste ist jetzt eine schwebende Glas-Kapsel mit Symbolen und kleiner Beschriftung. Der aktive Tab hat eine helle Kapsel und die Farbe seines Bereichs. Auf den Übersichtsseiten schrumpft das Dock beim Runterscrollen zu einer kleinen runden Kapsel unten links und wird beim Hochscrollen oder Antippen wieder groß, mit leichtem Federeffekt. Auf allen anderen Seiten bleibt es weg und kommt nur über „Zurück“ oder einen Wisch knapp über dem Home-Balken zurück. Scrollen holt es dort nicht mehr hervor.

**Tabs anpassen.** Unter Mehr → Einstellungen → Tabs anpassen wählst du bis zu 4 Einträge fürs Dock (auch „Heute“) und änderst die Reihenfolge. Der 5. Tab ist immer „Mehr“. Bereiche, die nicht im Dock stehen, findest du unter „Mehr“.

## 1.1.0 – 13.10.2026

**Kalender ein- und ausblenden.** Auf der Kalender-Seite gibt es oben den Knopf „Kalender“. Er öffnet ein Blatt mit allen Kalendern: Zeile antippen blendet den Kalender ein oder aus, der farbige Kreis öffnet die 12 Apple-Farben. Ausgeblendete Kalender verschwinden aus Monatsansicht, Punkten, Tagesliste, Legende, dem Kalender-Widget auf Heute und den geplanten Trainings bei Fitness. Ihre Termine bleiben gespeichert und werden weiter mit Apple abgeglichen. Neue Kalender aus Life Sync sind automatisch eingeblendet, und unter dem Knopf steht, wie viele ausgeblendet sind.

## 1.0.0 – 13.10.2026

**Versionsnummern.** Ab jetzt hat die App Versionen. Die Nummer steht klein unten in den Einstellungen, jede Version bekommt einen Git-Tag. Dieser Stand ist 1.0.0 und umfasst alles bis hierher.

**Tab-Leiste wie bei Apple.** Auf Heute, Mehr und den Bereichen, die selbst in der Leiste stehen, ist die Leiste sichtbar. Auf allen anderen Seiten und beim Runterscrollen fährt sie weich nach unten weg. Sie kommt zurück beim Hochscrollen, bei „Zurück“ und beim Hochwischen knapp über dem Home-Balken, wo dann ein kleiner Griff zu sehen ist. Jede Unterseite hat jetzt oben links „‹ Zurück“.

**Kalenderfarben.** Im Kalender steht unter jedem Tag ein farbiger Punkt pro Kalender (höchstens 3, sonst „+“), darunter eine Legende. Neue Kalender bekommen automatisch die nächste freie Apple-Farbe. Unter Mehr → Einstellungen → Kalenderfarben kannst du sie ändern. Die gleiche Farbe gibt es als Streifen an den Terminen.

**Life Sync löscht gelöschte Termine.** Jeder Import gilt als vollständiger Stand von heute 00:00 bis heute + 14 Tage (einstellbar unter Einstellungen → Life Sync: Termine). Importierte Termine, die dort fehlen, werden gelöscht. Selbst angelegte und vergangene Termine bleiben. Ohne Termine im Import oder bei unlesbaren Zeilen wird zur Sicherheit nichts gelöscht. Nach dem Import siehst du „X neu, Y aktualisiert, Z gelöscht“.

**Apple Health über Life Sync.** Zeilen mit `"typ":"health"` werden importiert: Schritte, Schlafphasen, Gewicht, Größe, Körperfett, Wasser, Alkohol, Kalorien und Makros. Zahlen mit Komma oder Einheit („72,4 kg“) werden verstanden, doppelte Werte ersetzt, unbekannte Arten gespeichert und gemeldet. Kaputte Zeilen werden übersprungen und mit Zeilennummer angezeigt, statt den ganzen Import abzubrechen.

**Health in der App.** Schlaf zeigt jetzt Phasen als gestapelte Balken und einen eigenen Schlafindex (0–100). Ernährung zeigt Kalorien und Makros aus Health, ohne die Foto-Schätzungen dazuzuzählen, dazu Wasser (jetzt in ml, 1 Glas = 250 ml) und Alkohol pro Tag und Woche. Neu gibt es den Bereich „Körper“ (Gewicht, KFA, Größe, BMI) und auf Heute drei kleine Kacheln für Schritte, Schlaf und Wasser. Werte aus Health tragen ein kleines Herz.

**Test für den Import.** `npm run test:import` spielt Beispieldaten mit allen Typen durch, auch kaputte Zeilen, in einer nachgebauten Datenbank. Deine echten Daten bleiben dabei unberührt.
