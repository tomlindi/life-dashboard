# Ohne Kurzbefehle: Kalender und Fokus-Timer direkt

Ein eigener kleiner Cloudflare Worker (Ordner `worker/`) ersetzt zwei Aufgaben der Kurzbefehle:

| Bisher | Jetzt |
|---|---|
| „Life Sync“ für **Termine** | Direkt über iCloud: beim Öffnen der App (höchstens alle 5 Minuten), sofort nach jeder Änderung und mit ↻ |
| „Life Timer“ | Mitteilung aufs iPhone, auch gesperrt. Anhalten und Beenden brechen sie ab |

**Weiter über den Kurzbefehl:** Erinnerungen (Apple gibt sie nicht frei), Apple Health ohne Garmin, automatisches Backup.
**Nicht dabei:** Kalender, die nicht in iCloud liegen (Google, Abos, Geburtstage). Schon importierte Termine daraus bleiben stehen, werden aber nur noch vom Kurzbefehl aktualisiert.

## Einrichten (einmal, geht am iPhone)

1. **Life:** Mehr → Einstellungen → Kalender & Timer direkt → **Code erzeugen und kopieren**. Kurz sicher ablegen.
2. **Apple:** Auf account.apple.com unter „Anmeldung und Sicherheit“ → „App-spezifische Passwörter“ eins erstellen, z. B. „Life“.
   Nie das normale Apple-Passwort nehmen. Das app-spezifische kannst du dort jederzeit widerrufen.
3. **Cloudflare:** In Life auf **Worker bei Cloudflare anlegen** tippen, anmelden (kostenloses Konto reicht) und eintragen:
   - `APP_CODE`: der Code aus Schritt 1
   - `ICLOUD_MAIL`: die E-Mail deines Apple Accounts
   - `ICLOUD_PASSWORT`: das Passwort aus Schritt 2

   Cloudflare legt dafür eine Kopie des Ordners `worker/` in deinem GitHub an. Code und Passwort stehen nicht darin.
4. **Life:** Adresse des Workers (`https://life-worker.….workers.dev`) eintragen, **Verbinden**.
5. **Mitteilungen vom Fokus-Timer** einschalten, erlauben, **Mitteilung testen**.

## Gut zu wissen

- Termine aus Serien: Ändern und Löschen betrifft immer nur den einen Termin.
- Ohne Internet warten Änderungen in Life und werden später gesendet (Zahl am ↻).
- Der Worker speichert keine Termine, nur die Anmeldung für Mitteilungen und den gestellten Timer.
- Adresse und Code liegen nur auf diesem Gerät, nicht im Backup.

## Fehler

- **„Apple nimmt die Anmeldung nicht an“:** neues app-spezifisches Passwort erstellen (Apple löscht sie, wenn du dein Apple-Passwort änderst) und bei Cloudflare als `ICLOUD_PASSWORT` ersetzen.
- **Keine Mitteilung:** Life muss vom Home-Bildschirm gestartet sein. Am iPhone unter Einstellungen → Mitteilungen → Life nachsehen, auch ob ein Fokus-Modus sie stummschaltet.

## Für Entwickler

`cd worker && npm install && npm test` prüft den Worker gegen ein nachgebautes iCloud. `node test/lokal.mjs` startet ihn auf Port 8787 zum Ausprobieren mit `npm run dev`.
