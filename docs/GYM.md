# Training

**Fitness** hat vier Reiter: Training, Pläne, Verlauf, Fortschritt.

## Training loggen
- **Starten** bei einem Plan oder **Freies Training starten**. Gewicht und Wiederholungen sind vom letzten Mal vorausgefüllt.
- **✓** hakt den Satz ab und startet die Pause (oben, „+15 s“ oder „Überspringen“). Nach Aufwärmsätzen dauert sie höchstens 1:00.
- **„Letztes“ antippen** übernimmt die Werte vom letzten Training.
- **Satznummer antippen** wechselt zwischen normal, **W** (Aufwärmen, zählt nirgends mit) und **D** (Dropsatz).
- **Nach rechts wischen** = bis zum Muskelversagen (**F**). **Nach links wischen** = Satz löschen.
- **⋯** an der Übung: verschieben, Pause ändern, tauschen, entfernen, Notiz.
- **Zeit-Übungen** (z. B. Plank): Der blaue Knopf startet den Countdown und hakt danach selbst ab.
- **Beenden**: bewerten, neue Bestwerte sehen, speichern. Offene Sätze fallen weg.

## Ausdauer
Stoppuhr starten oder einen Ausdauer-Plan mit Abschnitten und Intervallen. Zeit-Abschnitte laufen von selbst weiter, Strecken bestätigst du mit „Geschafft, weiter“. Schickt Garmin dieselbe Einheit, gibt es trotzdem nur einen Eintrag.

## Programme
Pläne auf Wochentage verteilen, 1 bis 16 Wochen. Ausdauer steigert sich pro Woche um 1 Intervall oder 10 %, im Gym auf Wunsch +1 Satz alle 2 Wochen (höchstens +2). „Diese Woche leichter“ nimmt ein Drittel der Sätze und die Hälfte der Intervalle weg.

## Fortschritt
- **Bestwert**: höchstes geschätztes Maximum (Epley-Formel `kg × (1 + Wdh/30)`), ohne Gewicht die meisten Wiederholungen, bei Zeit und Strecke der höchste Wert.
- **Gesamtkraft**: Jede Übung wird mit ihrem ersten Training verglichen, angezeigt wird der Durchschnitt.

## Umzug aus Athlete Reboot
Dort Zahnrad → **Backup exportieren**, hier Pläne → **Datei laden**. Übernommen werden Pläne, Programme, Trainings, Ausdauer-Einheiten und Pausentage. Doppelte Trainings werden übersprungen, gelöscht wird nichts.

## Export (zum Analysieren mit Claude)
- **Für Claude kopieren**: CSV in die Zwischenablage, dann direkt in den Chat einfügen.
- **CSV-Datei**: eine Zeile pro Satz:
  `Datum;Uhrzeit;Training;Übung;Muskelgruppe;Satz;Typ;kg;Wdh;Volumen;e1RM;Pause_s;Notiz;Messung`
- **JSON-Datei**: alles inkl. Pläne und Notizen.

## Plan-Format (zum Importieren)
Pläne, die Claude für dich schreibt, importierst du über **Pläne → Plan einfügen** (aus der Zwischenablage) oder **Datei laden**. Ein Plan mit gleichem Namen wird ersetzt, neue Übungen werden automatisch angelegt.

```json
{
  "typ": "life-dashboard-gymplan",
  "plaene": [
    {
      "name": "Push A",
      "notiz": "Brust/Schulter/Trizeps, +2,5 kg wenn alle Sätze am oberen Ende",
      "uebungen": [
        { "uebung": "Bankdrücken", "gruppe": "Brust", "saetze": 4, "wdh": "6-8", "kg": 60, "pauseSek": 150, "notiz": "Schulterblätter zusammen" },
        { "uebung": "Seitheben", "gruppe": "Schultern", "saetze": 3, "wdh": "12-15", "kg": 8, "pauseSek": 90 }
      ]
    }
  ]
}
```
Muskelgruppen: Brust, Rücken, Schultern, Beine, Po, Bizeps, Trizeps, Bauch, Ganzkörper, Waden, Rumpf, Plyometrie, Explosiv & Hybrid, Isometrie, Sonstiges.
