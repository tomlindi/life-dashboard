import Toybox.Activity;
import Toybox.ActivityRecording;
import Toybox.Attention;
import Toybox.Graphics;
import Toybox.Lang;
import Toybox.Math;
import Toybox.Sensor;
import Toybox.System;
import Toybox.Time;
import Toybox.Timer;
import Toybox.WatchUi;

const START = 0;    // Einheit wählen
const SATZ = 1;     // Satz machen
const PAUSE = 2;    // Pause läuft
const HALTEN = 3;   // Countdown einer Zeit-Übung
const WERT = 4;     // Gewicht oder Wiederholungen ändern
const ENDE = 5;     // alles geschafft

const KG_SCHRITT = 2.5;
const KG_FEIN = 0.5;

const WEISS = 0xFFFFFF;
const BLAU = 0x0A84FF;
const BLAU_LEER = 0x021D38;
const GRUEN = 0x30D158;
const GRUEN_LEER = 0x0B2E13;
const ORANGE = 0xFF9F0A;
const ORANGE_LEER = 0x382302;
const GRAU = 0xB4B4BE;
const ROT = 0xFF453A;
const FELD = 0x1E1F26;

class GymView extends WatchUi.View {

    var mRiesig;
    var mGross;
    var mTitel;
    var mKlein;
    var mTimer = null;
    var mAbgleich;
    var mSeite = START;
    var mEinheiten;
    var mWahl = 0;
    var mTraining = null;
    var mWas = 0;
    var mEndeUm = 0;        // Ende von Pause oder Countdown, Millisekunden der Uhr
    var mLaenge = 1;        // Gesamtlänge in Sekunden
    var mGewarnt = false;
    var mAufnahme = null;

    function initialize() {
        View.initialize();
        mAbgleich = new Abgleich(self);
        mEinheiten = Lager.einheiten();
        mWahl = vorschlag();
    }

    function onLayout(dc) {
        mRiesig = WatchUi.loadResource(Rez.Fonts.Riesig);
        mGross = WatchUi.loadResource(Rez.Fonts.Gross);
        mTitel = WatchUi.loadResource(Rez.Fonts.Titel);
        mKlein = WatchUi.loadResource(Rez.Fonts.Klein);
        // Mitten im Training rausgeflogen? Dann genau dort weiter.
        var rest = Lager.laufend();
        if (rest != null) {
            mTraining = new Training(null, rest);
            aufnehmen();
            mSeite = mTraining.weiter() ? SATZ : ENDE;
        }
        mAbgleich.start();
    }

    function onShow() {
        if (mTimer == null) {
            mTimer = new Timer.Timer();
            mTimer.start(method(:takt), 500, true);
        }
    }

    // Beim Schließen der App. Das Training selbst liegt schon im Speicher.
    function beenden() {
        if (mTimer != null) {
            mTimer.stop();
            mTimer = null;
        }
        if (mAufnahme != null) {
            mAufnahme.stop();
            mAufnahme.save();
            mAufnahme = null;
        }
    }

    function seite() {
        return mSeite;
    }

    function training() {
        return mTraining;
    }

    function einheiten() {
        return mEinheiten;
    }

    function plaeneNeu() {
        if (mTraining == null) {
            mEinheiten = Lager.einheiten();
            mWahl = vorschlag();
        }
        WatchUi.requestUpdate();
    }

    function heute() {
        var d = Time.Gregorian.info(Time.now(), Time.FORMAT_SHORT);
        return d.year + "-" + d.month.format("%02d") + "-" + d.day.format("%02d");
    }

    // Heute geplante Einheit, sonst die erste
    function vorschlag() {
        for (var i = 0; i < mEinheiten.size(); i++) {
            if (mEinheiten[i]["d"] != null && mEinheiten[i]["d"].equals(heute())) {
                return i;
            }
        }
        return 0;
    }

    function waehle(i) {
        mWahl = i;
        WatchUi.requestUpdate();
    }

    // ---- Ablauf ----

    function takt() {
        if (mSeite == PAUSE || mSeite == HALTEN) {
            var rest = restSek();
            if (mSeite == PAUSE && rest <= 10 && rest > 0 && !mGewarnt && mLaenge > 15) {
                mGewarnt = true;
                vibriere(1);
            }
            if (rest <= 0) {
                vibriere(3);
                if (mSeite == PAUSE) {
                    mSeite = SATZ;
                } else {
                    satzFertig();
                }
            }
        }
        WatchUi.requestUpdate();
    }

    function restSek() {
        return Math.ceil((mEndeUm - System.getTimer()) / 1000.0).toNumber();
    }

    function vibriere(mal) {
        var muster = [];
        for (var i = 0; i < mal; i++) {
            muster.add(new Attention.VibeProfile(100, 350));
            muster.add(new Attention.VibeProfile(0, 200));
        }
        Attention.vibrate(muster);
        if (Attention has :backlight) {
            try {
                Attention.backlight(true);
            } catch (e) {
                // Bildschirm darf nicht zu lange an sein, dann eben nur Vibration
            }
        }
    }

    // Knopf oben rechts
    function taste() {
        if (mSeite == START) {
            if (mEinheiten.size() == 0) {
                mAbgleich.start();
            } else {
                mTraining = new Training(mEinheiten[mWahl], null);
                mTraining.weiter();
                Lager.setzeLaufend(mTraining.daten());
                aufnehmen();
                vibriere(1);
                mSeite = SATZ;
            }
        } else if (mSeite == SATZ) {
            if (mTraining.aufZeit()) {
                var sek = mTraining.wert(1) > 0 ? mTraining.wert(1) : mTraining.uebung()["z"][1];
                mTraining.setzeWert(1, sek);
                zaehle(HALTEN, sek);
            } else {
                satzFertig();
            }
        } else if (mSeite == PAUSE) {
            mSeite = SATZ;
        } else if (mSeite == HALTEN) {
            // früher aufgehört: die wirklich gehaltene Zeit zählt
            var gehalten = mLaenge - restSek();
            mTraining.setzeWert(1, gehalten < 1 ? 1 : gehalten);
            satzFertig();
        } else if (mSeite == WERT) {
            Lager.setzeLaufend(mTraining.daten());
            mSeite = SATZ;
        } else if (mSeite == ENDE) {
            speichern();
        }
        WatchUi.requestUpdate();
    }

    function satzFertig() {
        var pause = mTraining.pause();
        mTraining.abhaken();
        if (mTraining.weiter()) {
            zaehle(PAUSE, pause);
        } else {
            mSeite = ENDE;
        }
        Lager.setzeLaufend(mTraining.daten());
    }

    function zaehle(seite, sek) {
        mSeite = seite;
        mLaenge = sek < 1 ? 1 : sek;
        mEndeUm = System.getTimer() + mLaenge * 1000;
        mGewarnt = false;
    }

    // true = Tippen hatte eine Wirkung
    function tippe(x, y) {
        if (mSeite == SATZ && y > 155 && y < 262) {
            mWas = x < 195 ? 0 : 1;
            mSeite = WERT;
        } else if (mSeite == PAUSE) {
            mEndeUm += 15000;
            mLaenge += 15;
            mGewarnt = false;
        } else if (mSeite == WERT) {
            aendere(x < 195 ? -1 : 1, false);
        } else {
            return false;
        }
        WatchUi.requestUpdate();
        return true;
    }

    function wische(hoch) {
        if (mSeite != WERT) {
            return false;
        }
        aendere(hoch ? 1 : -1, true);
        WatchUi.requestUpdate();
        return true;
    }

    function aendere(richtung, fein) {
        if (mWas == 0) {
            mTraining.aendere(0, richtung * (fein ? KG_FEIN : KG_SCHRITT));
        } else {
            mTraining.aendere(1, richtung * (mTraining.uebung()["m"].equals("reps") || fein ? 1 : 5));
        }
    }

    function springe(p) {
        mTraining.springe(p);
        mSeite = SATZ;
        Lager.setzeLaufend(mTraining.daten());
    }

    function satzDazu() {
        mTraining.satzDazu();
        mSeite = SATZ;
        Lager.setzeLaufend(mTraining.daten());
    }

    function speichern() {
        if (mTraining.stand()[0] > 0) {
            Lager.einreihen(mTraining.ergebnis());
            Lager.setzeEinheiten(mTraining.merkeWerte(Lager.einheiten()));
            if (mAufnahme != null) {
                mAufnahme.stop();
                mAufnahme.save();
                mAufnahme = null;
            }
            schluss();
            mAbgleich.start();
        } else {
            verwerfen();
        }
    }

    function verwerfen() {
        if (mAufnahme != null) {
            mAufnahme.stop();
            mAufnahme.discard();
            mAufnahme = null;
        }
        schluss();
    }

    function schluss() {
        Lager.setzeLaufend(null);
        mTraining = null;
        mSeite = START;
        plaeneNeu();
    }

    // Zeichnet nebenbei eine Krafttraining-Aktivität auf: Puls und Kalorien landen in Garmin Connect
    function aufnehmen() {
        try {
            Sensor.setEnabledSensors([Sensor.SENSOR_HEARTRATE]);
            mAufnahme = ActivityRecording.createSession({
                :name => mTraining.titel(),
                :sport => Activity.SPORT_TRAINING,
                :subSport => Activity.SUB_SPORT_STRENGTH_TRAINING
            });
            mAufnahme.start();
        } catch (e) {
            mAufnahme = null;
        }
    }

    // ---- Zeichnen ----

    function onUpdate(dc) {
        dc.setAntiAlias(true);
        dc.setColor(WEISS, Graphics.COLOR_BLACK);
        dc.clear();
        if (mSeite == START) {
            startBild(dc);
        } else if (mSeite == SATZ) {
            satzBild(dc);
        } else if (mSeite == PAUSE || mSeite == HALTEN) {
            zeitBild(dc);
        } else if (mSeite == WERT) {
            wertBild(dc);
        } else {
            endeBild(dc);
        }
    }

    function startBild(dc) {
        ring(dc, 1.0, BLAU, BLAU_LEER);
        if (mEinheiten.size() == 0) {
            text(dc, 195, 150, mTitel, WEISS, "Life Gym");
            text(dc, 195, 200, mKlein, GRAU, "Noch keine Pläne da.");
            text(dc, 195, 232, mKlein, GRAU, "Taste = abgleichen");
        } else {
            var e = mEinheiten[mWahl];
            var oben = "Plan";
            if (e["d"] != null) {
                oben = e["d"].equals(heute()) ? "Heute" : e["h"];
            }
            text(dc, 195, 84, mKlein, BLAU, oben);
            zeilen(dc, e["t"], 128);
            text(dc, 195, 206, mKlein, GRAU, e["u"].size() + " Übungen");
            pille(dc, 232, GRUEN, "Taste = Start");
            if (mEinheiten.size() > 1) {
                text(dc, 195, 306, mKlein, GRAU, "Tippen: andere Pläne");
            }
        }
        text(dc, 195, 338, mKlein, GRAU, mAbgleich.text());
    }

    function satzBild(dc) {
        var stand = mTraining.stand();
        ring(dc, stand[0] / stand[1].toFloat(), GRUEN, GRUEN_LEER);
        text(dc, 195, 66, mKlein, mTraining.satz()[2] == 1 ? ORANGE : GRAU, mTraining.satzText());
        zeilen(dc, mTraining.uebung()["n"], 104);
        feld(dc, 111, kgText(mTraining.wert(0)), "kg");
        feld(dc, 279, zahlText(mTraining.wert(1)), mTraining.einheitText(mTraining.uebung()["m"]));
        text(dc, 195, 290, mKlein, GRAU, mTraining.zielText());
        text(dc, 195, 326, mKlein, GRUEN, mTraining.aufZeit() ? "Taste = los" : "Taste = fertig");
    }

    function feld(dc, x, wert, einheit) {
        dc.setColor(FELD, Graphics.COLOR_TRANSPARENT);
        dc.fillRoundedRectangle(x - 80, 158, 160, 102, 24);
        text(dc, x, 214, mGross, WEISS, wert);
        text(dc, x, 246, mKlein, GRAU, einheit);
    }

    function zeitBild(dc) {
        var pause = mSeite == PAUSE;
        var rest = restSek();
        if (rest < 0) {
            rest = 0;
        }
        ring(dc, rest / mLaenge.toFloat(), pause ? BLAU : ORANGE, pause ? BLAU_LEER : ORANGE_LEER);
        text(dc, 195, 92, mKlein, GRAU, pause ? "Pause" : "Halten");
        text(dc, 195, 186, mRiesig, WEISS, (rest / 60).toNumber() + ":" + (rest % 60).format("%02d"));
        if (pause) {
            var kg = mTraining.wert(0);
            text(dc, 195, 226, mKlein, WEISS, kurz(dc, mTraining.uebung()["n"], 290));
            text(dc, 195, 256, mKlein, GRAU, mTraining.satzText() + (kg > 0 ? " · " + kgText(kg) + " kg" : ""));
            var puls = Activity.getActivityInfo();
            if (puls != null && puls.currentHeartRate != null) {
                text(dc, 195, 290, mKlein, ROT, "Puls " + puls.currentHeartRate);
            }
            text(dc, 195, 330, mKlein, BLAU, "Tippen +15 s");
        } else {
            text(dc, 195, 236, mKlein, WEISS, kurz(dc, mTraining.uebung()["n"], 290));
            text(dc, 195, 326, mKlein, ORANGE, "Taste = Schluss");
        }
    }

    function wertBild(dc) {
        ring(dc, 0.0, BLAU, BLAU_LEER);
        text(dc, 195, 92, mKlein, GRAU, mWas == 0 ? "Gewicht in kg" : mTraining.einheitText(mTraining.uebung()["m"]));
        text(dc, 195, 222, mRiesig, WEISS, mWas == 0 ? kgText(mTraining.wert(0)) : zahlText(mTraining.wert(1)));
        // große Tippflächen links und rechts
        dc.setColor(BLAU, Graphics.COLOR_TRANSPARENT);
        dc.setPenWidth(7);
        dc.drawLine(34, 195, 62, 195);
        dc.drawLine(328, 195, 356, 195);
        dc.drawLine(342, 181, 342, 209);
        if (mWas == 0) {
            text(dc, 195, 282, mKlein, GRAU, "Wischen: 0,5 kg");
        }
        text(dc, 195, 326, mKlein, GRUEN, "Taste = fertig");
    }

    function endeBild(dc) {
        ring(dc, 1.0, GRUEN, GRUEN_LEER);
        var summe = mTraining.summe();
        text(dc, 195, 116, mTitel, GRUEN, "Geschafft!");
        text(dc, 195, 176, mGross, WEISS, mTraining.minuten() + " min");
        text(dc, 195, 216, mKlein, GRAU, summe[0] + " Sätze");
        if (summe[1] > 0) {
            text(dc, 195, 248, mKlein, GRAU, tausender(summe[1].toNumber()) + " kg bewegt");
        }
        pille(dc, 272, GRUEN, "Taste = sichern");
    }

    function pille(dc, y, farbe, s) {
        var b = dc.getTextWidthInPixels(s, mKlein) + 44;
        dc.setColor(farbe, Graphics.COLOR_TRANSPARENT);
        dc.fillRoundedRectangle(195 - (b / 2).toNumber(), y, b, 44, 22);
        text(dc, 195, y + 30, mKlein, Graphics.COLOR_BLACK, s);
    }

    function ring(dc, a, farbe, leer) {
        dc.setPenWidth(12);
        dc.setColor(leer, Graphics.COLOR_TRANSPARENT);
        dc.drawCircle(195, 195, 185);
        if (a <= 0.003) {
            return;
        }
        dc.setColor(farbe, Graphics.COLOR_TRANSPARENT);
        if (a >= 0.997) {
            dc.drawCircle(195, 195, 185);
            return;
        }
        var ende = 90.0 - 360.0 * a;
        if (ende < 0) {
            ende += 360.0;
        }
        dc.drawArc(195, 195, 185, Graphics.ARC_CLOCKWISE, 90, ende);
        var w = Math.toRadians(ende);
        dc.fillCircle(195, 10, 6);
        dc.fillCircle(195 + 185 * Math.cos(w), 195 - 185 * Math.sin(w), 6);
    }

    // Name auf bis zu zwei Zeilen, y = Grundlinie der ersten
    function zeilen(dc, s, y) {
        if (dc.getTextWidthInPixels(s, mTitel) <= 290) {
            text(dc, 195, y + 17, mTitel, WEISS, s);
            return;
        }
        // letztes Leerzeichen suchen, vor dem noch alles in die Zeile passt
        var schnitt = null;
        for (var i = 1; i < s.length(); i++) {
            if (s.substring(i, i + 1).equals(" ") && dc.getTextWidthInPixels(s.substring(0, i), mTitel) <= 280) {
                schnitt = i;
            }
        }
        if (schnitt == null) {
            text(dc, 195, y + 17, mTitel, WEISS, passend(dc, s, mTitel, 290));
        } else {
            text(dc, 195, y, mTitel, WEISS, s.substring(0, schnitt));
            text(dc, 195, y + 34, mTitel, WEISS, passend(dc, s.substring(schnitt + 1, s.length()), mTitel, 310));
        }
    }

    function kurz(dc, s, breite) {
        return passend(dc, s, mKlein, breite);
    }

    function passend(dc, s, schrift, breite) {
        if (dc.getTextWidthInPixels(s, schrift) <= breite) {
            return s;
        }
        var n = s.length();
        while (n > 1 && dc.getTextWidthInPixels(s.substring(0, n) + "...", schrift) > breite) {
            n--;
        }
        return s.substring(0, n) + "...";
    }

    // y ist die Grundlinie
    function text(dc, x, y, schrift, farbe, s) {
        var oben = schrift == mRiesig ? 78 : schrift == mGross ? 46 : schrift == mTitel ? 30 : 23;
        dc.setColor(farbe, Graphics.COLOR_TRANSPARENT);
        dc.drawText(x, y - oben, schrift, s, Graphics.TEXT_JUSTIFY_CENTER);
    }

    // 80 -> "80", 82.5 -> "82,5", 1.25 -> "1,25"
    function kgText(kg) {
        if (kg < 0) {
            return "-";
        }
        var z = (kg * 100 + 0.5).toNumber();
        var ganz = (z / 100).toNumber();
        var rest = z % 100;
        if (rest == 0) {
            return ganz.toString();
        }
        return ganz + "," + (rest % 10 == 0 ? (rest / 10).toNumber().toString() : rest.format("%02d"));
    }

    function zahlText(n) {
        return n < 0 ? "-" : n.toNumber().toString();
    }

    function tausender(n) {
        return n < 1000 ? n.toString() : (n / 1000).toNumber() + "." + (n % 1000).format("%03d");
    }
}
