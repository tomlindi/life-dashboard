# Laufen, Rad und Schwimmen auf der Uhr

`uhr-training/` enthält zwei Datenfelder für die Garmin vívoactive 6. Sie hängen in Garmins eigenen Aktivitäten, Aufzeichnung und Strava bleiben also unverändert.

- **Life Training** (`seite1`): Zeit, Tempo, Strecke und Puls. In einer Pause übernimmt der Countdown die ganze Seite.
- **Life Plan** (`seite2`): der Ausdauer-Plan aus Life, erledigte Abschnitte mit Haken.

Beide rechnen den Ablauf selbst aus denselben Daten (`gemeinsam/source/Ablauf.mc`), weil sich Datenfelder nichts teilen können.

## Welcher Plan
Fitness → Pläne → Ausdauer → Plan öffnen → „Heute auf die Uhr“. Sonst gilt der Programmtag von heute mit derselben Sportart. Ohne Plan zeigt Seite 1 nur die Werte.

## Ablauf
- Abschnitte haken sich bei Strecke oder Zeit selbst ab.
- **Rundentaste:** Abschnitt früher beenden oder Pause abkürzen. Beim Schwimmen dafür zweimal drücken, einmal ist Garmins Rast.
- **Pause länger:** Nach dem Countdown zählt sie mit Plus weiter. Laufen und Rad starten mit der Rundentaste oder nach dem Anhalten, Schwimmen startet mit der nächsten Bahn von selbst.
- Automatische Runden bei 1 km und 5 km zählen nicht als Taste.

## Einrichten
1. Life-Worker mit `/uhr/ausdauer` (siehe docs/UHR.md, Einrichten, Punkt 1).
2. `uhr-training/gemeinsam/Zugang.vorlage.txt` als `gemeinsam/source/Zugang.mc` kopieren und ausfüllen, beide Ordner bauen, die `.prg` nach `GARMIN/APPS` kopieren.
3. Auf der Uhr pro Aktivität zwei neue Datenseiten mit je einem Feld anlegen und die beiden Felder auswählen.

Pläne holt die Uhr im Hintergrund über das Handy, höchstens alle 5 Minuten (Vorgabe von Garmin).
