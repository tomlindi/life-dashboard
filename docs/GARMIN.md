# Garmin direkt verbinden

Life holt Schlaf, Schlafwert, HRV, Ruhepuls, Body Battery, Stress, Schritte, aktive Energie, Stockwerke,
Distanz und deine Aktivitäten direkt von Garmin. Dafür nutzt Life **denselben Cloudflare Worker wie
Athlete Reboot** (Einrichtung: `docs/garmin.md` im Repository athlete-reboot). Der Worker erlaubt Anfragen von
`https://tomlindi.github.io`, also auch von Life. Für die **Pulskurve** (ab Life 1.19) muss der Worker einmal aktualisiert werden: Code aus `worker-garmin/garmin-worker.js`
(in Life: Einstellungen → Garmin → „Worker-Code kopieren“) bei Cloudflare einfügen. Er kann alles wie vorher, dazu `/puls`.

**Weg der Daten:** Uhr → Garmin Connect am Handy → Garmin-Server → dein Worker → Life

1. In Life: **Mehr → Einstellungen → Garmin**.
2. **Adresse des Workers** (`https://….workers.dev`) und **Zugangscode** eintragen, genau wie in Athlete Reboot.
3. **Verbinden**. Beim ersten Mal holt Life die letzten 4 Wochen.

Danach gleicht Life beim Öffnen ab, wenn der letzte Abgleich über 5 Minuten her ist. Sofort geht es mit
**„Mit Garmin abgleichen“** unten bei **Körper**. Im Hintergrund läuft nichts, echtes Live (Puls während des
Trainings) gibt es auf diesem Weg nicht.

Was wohin kommt:
- **Schlaf** (Dauer + Garmin-Schlafwert) → Schlaf. Deine Sterne bleiben.
- **Ruhepuls, HRV, Body Battery (Höchstwert), Stress** → Körper (Werte und Verlauf), Erholung auf Heute.
- **Schritte, aktive Energie, Stockwerke, Distanz** → Fitness. Kommt derselbe Tageswert auch über Apple Health,
  zählt nur der Garmin-Wert (sonst wären z. B. Schritte doppelt).
- **Aktivitäten** (alle Sportarten außer motorisierten) → Fitness → Workouts. Hast du eine Einheit schon selbst
  eingetragen (gleiche Sportart, Start höchstens 90 Minuten auseinander), ergänzt Life sie um Dauer, Strecke und
  Puls, statt sie doppelt anzulegen. Deine Angaben wie Anstrengung oder Notiz bleiben.

Adresse und Code liegen nur auf diesem Gerät (nicht im Backup). **Wenn etwas fehlt:** erst Garmin Connect öffnen
und die Uhr synchronisieren lassen, dann „Mit Garmin abgleichen“.

## Was Life aus den Garmin-Daten macht (ab Version 1.14)
- **Schlaf:** Phasen (Tief, REM, Leicht, Wach), Einschlaf- und Aufwachzeit, Nickerchen, Garmin-Schlafwert. Damit funktionieren Schlafindex und Phasen auch ohne Apple Health. Neu: Karte **Schlafzeiten** (Ø Einschlafen/Aufwachen, Regelmäßigkeit) und **Schlafenszeit** („Heute spätestens 22:45 ins Bett“, Weckzeiten für Schultage und Wochenende einstellbar).
- **Erholung:** jetzt mit HRV (gegen deinen Normalbereich von Garmin) und Body Battery. Warnhinweis, wenn der Ruhepuls 2 Tage erhöht ist oder HRV unter normal und Puls erhöht.
- **Körper:** HRV mit Normalbereich-Band, Body Battery (geladen, jetzt, Tiefstwert, was der Tag gekostet hat), Stress-Wochenmuster (Wochentage, Schultage vs. Wochenende, Klausurtage). Garmin liefert Stress nur als Tagesschnitt.
- **Fitness:** Ø/max Puls, Pulszonen und Trainingseffekt pro Workout, Trainingsbelastung pro Woche („zu wenig / genau richtig / zu viel“), Lauf-Bestzeiten (5 km/10 km hochgerechnet), Pace-Verlauf, VO2max.
- **Heute:** Karte **Dein Tag** (ab 1.15: Ringe für Erholung, Schlaf und Belastung), Karte **Garmin-Werte** (ab 1.15: jeder Wert von der Uhr einzeln, neuester der letzten drei Tage, mit deinem Schnitt), Morgenbericht (Schlaf, Erholung, Termine, Aufgaben, Tipp, abends die Schlafenszeit, Garmin-Status) und Wochenrückblick mit Vergleich zur Vorwoche.
