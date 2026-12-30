# Gym auf der Uhr

`uhr/` ist die Gym-App für die Garmin vívoactive 6. Sie holt Pläne und Programmtage aus Life und schickt fertige Trainings zurück.
Dazwischen steht der Life-Worker (`worker/src/uhr.js`). Trainiert wird auch ohne Netz: Fertige Trainings warten auf der Uhr und gehen beim nächsten Öffnen raus.

## Bedienen
- **Knopf oben rechts:** starten, Satz fertig, Pause überspringen, sichern.
- **Gewicht oder Wiederholungen antippen:** links weniger, rechts mehr, beim Gewicht wischen für 0,5 kg.
- **In der Pause tippen:** +15 s. Am Ende vibriert die Uhr.
- **Zurück:** Menü mit anderer Übung, Satz dazu, Beenden, Verwerfen.
- Die Uhr misst den Puls und schickt Durchschnitt, Höchstwert und Pulszonen (aus dem Garmin-Profil) mit. Es entsteht keine Garmin-Aktivität, also landet nichts in Garmin Connect oder Strava.

## Einrichten (einmal)
1. **Life-Worker** muss verbunden sein (Mehr → Einstellungen → Kalender & Timer direkt) und `src/uhr.js` kennen.
   Zum Aktualisieren den Inhalt von `worker/` in das GitHub-Repository `life-worker` kopieren, Cloudflare veröffentlicht es dann selbst.
2. **Life:** Mehr → Einstellungen → Gym auf der Uhr einschalten. Dort stehen Adresse und Uhr-Code.
3. **PC:** `uhr/Zugang.vorlage.txt` als `uhr/source/Zugang.mc` kopieren und beides eintragen, mit dem Connect IQ SDK bauen,
   die `.prg` nach `GARMIN/APPS` auf die Uhr kopieren.

Der Uhr-Code wird aus dem Zugangscode berechnet und öffnet nur die Gym-Daten. Neuer Zugangscode = neuer Uhr-Code.
