import Toybox.Activity;
import Toybox.Attention;
import Toybox.Graphics;
import Toybox.Lang;
import Toybox.WatchUi;

// Seite 1: Zeit, Tempo, Strecke, Puls. In einer Pause übernimmt der Countdown die ganze Seite.
class TrainingFeld extends WatchUi.DataField {

    var mGross;
    var mMittel;
    var mText;
    var mKlein;
    var mSport;

    var mZeit = 0;
    var mStrecke = 0.0;
    var mTempo = null;     // m/s, geglättet
    var mSchnitt = null;
    var mPuls = null;
    var mSwolf = null;

    function initialize() {
        DataField.initialize();
        mSport = new Sport();
    }

    function onLayout(dc) {
        mGross = WatchUi.loadResource(Rez.Fonts.Gross);
        mMittel = WatchUi.loadResource(Rez.Fonts.Mittel);
        mText = WatchUi.loadResource(Rez.Fonts.Text);
        mKlein = WatchUi.loadResource(Rez.Fonts.Klein);
    }

    function compute(info) {
        mZeit = info.timerTime == null ? 0 : info.timerTime;
        mStrecke = info.elapsedDistance == null ? 0.0 : info.elapsedDistance;
        mPuls = info.currentHeartRate;
        mSchnitt = info.averageSpeed;
        mSwolf = info.swimSwolf;
        var v = info.currentSpeed;
        if (v == null) {
            mTempo = null;
        } else {
            mTempo = mTempo == null ? v : mTempo * 0.7 + v * 0.3;
        }
        mSport.rechne(info);
        vibriere(mSport.ablauf().signal());
    }

    function onTimerLap() {
        mSport.ablauf().runde(mSport.wasser());
    }

    function onTimerStart() {
        mSport.ablauf().weiter(mSport.wasser());
    }

    function onTimerResume() {
        mSport.ablauf().weiter(mSport.wasser());
    }

    function onTimerReset() {
        mSport.ablauf().neu();
        mTempo = null;
    }

    function vibriere(signal) {
        if (signal == 0 || !(Attention has :vibrate)) {
            return;
        }
        var an = new Attention.VibeProfile(100, signal == 2 ? 500 : 250);
        var aus = new Attention.VibeProfile(0, 150);
        // Pause beginnt: einmal. Pause vorbei: dreimal lang. Nächster Abschnitt: zweimal. Geschafft: viermal.
        if (signal == 1) {
            Attention.vibrate([an]);
        } else if (signal == 2) {
            Attention.vibrate([an, aus, an, aus, an]);
        } else if (signal == 3) {
            Attention.vibrate([an, aus, an]);
        } else {
            Attention.vibrate([an, aus, an, aus, an, aus, an]);
        }
    }

    function onUpdate(dc) {
        Bild.anfang(dc);
        if (dc.getWidth() < 380 || dc.getHeight() < 380) {
            // Neben anderen Feldern ist kein Platz für die ganze Seite
            dc.drawText(dc.getWidth() / 2, dc.getHeight() / 2, Graphics.FONT_MEDIUM, hauptwert(),
                Graphics.TEXT_JUSTIFY_CENTER | Graphics.TEXT_JUSTIFY_VCENTER);
            return;
        }
        if (mSport.ablauf().istPause()) {
            pausenBild(dc);
        } else {
            trainingsBild(dc);
        }
    }

    function trainingsBild(dc) {
        var a = mSport.ablauf();
        var zone = Bild.zone(mPuls);
        if (mSport.wasser()) {
            // Mit Plan der Fortschritt, sonst eine Runde pro 1.000 m
            var m = mStrecke.toNumber();
            Bild.ring(dc, a.hatPlan() ? a.anteil() : (m % 1000) / 1000.0, BLAU, BLAU_LEER);
        } else {
            var r = mPuls == null ? 0.0 : mPuls / PULS_VOLL;
            Bild.ring(dc, r > 1.0 ? 1.0 : r, zone[0], zone[1]);
        }

        Bild.mitte(dc, 195, 86, mMittel, 28, WEISS, Bild.zeit(mZeit / 1000));
        Bild.mitte(dc, 195, 192, mGross, 74, WEISS, hauptwert());
        Bild.mitte(dc, 195, 227, mText, 25, GRAU, haupteinheit());

        dc.setColor(0x3A3A42, Graphics.COLOR_TRANSPARENT);
        dc.setPenWidth(2);
        dc.drawLine(186, 253, 186, 305);

        Bild.mitte(dc, 126, 280, mMittel, 28, WEISS, nebenwert());
        Bild.mitte(dc, 126, 304, mKlein, 20, GRAU, nebeneinheit());

        var p = mPuls == null ? "--" : mPuls.toString();
        var x = 266 - (dc.getTextWidthInPixels(p, mMittel) / 2).toNumber();
        Bild.herz(dc, x - 18, 268, 8, zone[0]);
        Bild.links(dc, x, 280, mMittel, 28, WEISS, p);
        Bild.mitte(dc, 266, 304, mKlein, 20, GRAU, "Puls");

        Bild.mitte(dc, 195, 335, mKlein, 20, BLAU, fusszeile(dc));
    }

    function pausenBild(dc) {
        var a = mSport.ablauf();
        var ab = a.abschnitt();
        var pause = ab[3];
        var rest = a.pauseRest();
        var laenger = rest <= 0;
        var farbe = laenger ? 0xFF9F0A : BLAU;
        Bild.ring(dc, laenger ? 1.0 : rest / pause[0].toFloat(), farbe, laenger ? 0x382302 : BLAU_LEER);
        Bild.mitte(dc, 195, 92, mText, 25, farbe, Bild.kuerze(dc, ab[4], mText, 220));

        var uebrig = laenger ? -rest : rest;
        var gross = pause[1] == 0 ? Bild.zeit(uebrig) : uebrig.toString();
        Bild.mitte(dc, 195, 196, mGross, 74, WEISS, laenger ? "+" + gross : gross);
        Bild.mitte(dc, 195, 231, mText, 25, GRAU, laenger ? "länger als " + Bild.menge(pause) : "von " + Bild.menge(pause));

        Bild.mitte(dc, 195, 278, mText, 25, WEISS, "Danach " + Bild.menge(ab[1]));
        Bild.mitte(dc, 195, 308, mKlein, 20, GRAU, "Nummer " + (a.wdh() + 1) + " von " + ab[2]);
        if (laenger) {
            Bild.mitte(dc, 195, 337, mKlein, 20, farbe, mSport.wasser() ? "Schwimm los" : "Rundentaste = los");
        }
    }

    // ---- Werte je nach Sportart ----

    function hauptwert() {
        if (mSport.wasser()) {
            return mSport.becken() ? mStrecke.toNumber().toString() : Bild.komma(mStrecke / 1000.0, 2);
        }
        if (mSport.art() == 2) {
            return mTempo == null ? "--" : Bild.komma(mTempo * 3.6, 1);
        }
        return tempo(mTempo, 1000);
    }

    function haupteinheit() {
        if (mSport.wasser()) {
            return mSport.becken() ? "Meter" : "km";
        }
        return mSport.art() == 2 ? "km/h" : "min pro km";
    }

    function nebenwert() {
        if (mSport.wasser()) {
            return tempo(mSchnitt, 100);
        }
        return Bild.komma(mStrecke / 1000.0, mStrecke >= 99950 ? 0 : (mStrecke >= 9995 ? 1 : 2));
    }

    function nebeneinheit() {
        return mSport.wasser() ? "Ø /100 m" : "km";
    }

    // Zeit für so viele Meter, langsamer als 30 min pro km = du stehst
    function tempo(v, meter) {
        if (v == null || v < 0.35 || (meter == 1000 && v < 0.55)) {
            return "--:--";
        }
        return Bild.zeit((meter / v + 0.5).toNumber());
    }

    function fusszeile(dc) {
        var a = mSport.ablauf();
        var swolf = mSport.becken() && mSwolf != null && mSwolf > 0 ? "SWOLF " + mSwolf : null;
        if (!a.hatPlan()) {
            return swolf == null ? "" : swolf;
        }
        if (a.istFertig()) {
            return "Plan geschafft";
        }
        var ab = a.abschnitt();
        if (ab[2] > 1) {
            return a.wdh() + "/" + ab[2] + " · " + (swolf != null ? swolf : "noch " + Bild.menge(a.rest()));
        }
        var rest = " · " + Bild.menge(a.rest());
        return Bild.kuerze(dc, ab[0], mKlein, 190 - dc.getTextWidthInPixels(rest, mKlein)) + rest;
    }
}
