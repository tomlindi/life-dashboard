import Toybox.Activity;
import Toybox.Graphics;
import Toybox.Lang;
import Toybox.WatchUi;

// Seite 2: der Plan aus Life zum Mitlesen. Abgehakt wird von selbst oder mit der Rundentaste.
class PlanFeld extends WatchUi.DataField {

    const ZEILEN = 4;

    var mText;
    var mKlein;
    var mSport;

    function initialize() {
        DataField.initialize();
        mSport = new Sport();
    }

    function onLayout(dc) {
        mText = WatchUi.loadResource(Rez.Fonts.Text);
        mKlein = WatchUi.loadResource(Rez.Fonts.Klein);
    }

    function compute(info) {
        mSport.rechne(info);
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
    }

    function onUpdate(dc) {
        Bild.anfang(dc);
        var a = mSport.ablauf();
        if (dc.getWidth() < 380 || dc.getHeight() < 380) {
            dc.drawText(dc.getWidth() / 2, dc.getHeight() / 2, Graphics.FONT_MEDIUM,
                a.hatPlan() ? (a.anteil() * 100).toNumber() + " %" : "--",
                Graphics.TEXT_JUSTIFY_CENTER | Graphics.TEXT_JUSTIFY_VCENTER);
            return;
        }
        if (!a.hatPlan()) {
            Bild.ring(dc, 0.0, BLAU, BLAU_LEER);
            Bild.mitte(dc, 195, 178, mText, 25, WEISS, "Kein Plan für heute");
            Bild.mitte(dc, 195, 214, mKlein, 20, GRAU, "In Life einen Plan mit");
            Bild.mitte(dc, 195, 240, mKlein, 20, GRAU, "\"Heute auf die Uhr\" wählen");
            return;
        }
        Bild.ring(dc, a.anteil(), a.istFertig() ? GRUEN : BLAU, BLAU_LEER);
        Bild.mitte(dc, 195, 78, mKlein, 20, GRAU, mSport.art() == 5 ? "Schwimmen" : (mSport.art() == 2 ? "Radfahren" : "Laufen"));
        Bild.mitte(dc, 195, 106, mText, 25, WEISS, Bild.kuerze(dc, a.titel(), mText, 230));

        // Der aktuelle Abschnitt steht möglichst in der zweiten Zeile
        var plan = a.plan();
        var ab = a.nummer() - 1;
        if (ab > plan.size() - ZEILEN) {
            ab = plan.size() - ZEILEN;
        }
        if (ab < 0) {
            ab = 0;
        }
        for (var i = 0; i < ZEILEN && ab + i < plan.size(); i++) {
            zeile(dc, 141 + i * 46, plan[ab + i], ab + i);
        }
        Bild.mitte(dc, 195, 328, mKlein, 20, a.istFertig() ? GRUEN : GRAU, unten());
    }

    function zeile(dc, y, abschnitt, nr) {
        var a = mSport.ablauf();
        var fertig = nr < a.nummer();
        var dran = nr == a.nummer();
        if (dran) {
            dc.setColor(BLAU_LEER, Graphics.COLOR_TRANSPARENT);
            dc.fillRoundedRectangle(58, y - 21, 274, 42, 14);
        }
        if (fertig) {
            dc.setColor(GRUEN, Graphics.COLOR_TRANSPARENT);
            dc.fillCircle(80, y, 11);
            dc.setColor(Graphics.COLOR_BLACK, Graphics.COLOR_TRANSPARENT);
            dc.setPenWidth(3);
            dc.drawLine(75, y + 1, 79, y + 5);
            dc.drawLine(79, y + 5, 86, y - 4);
        } else {
            dc.setColor(dran ? BLAU : MATT, Graphics.COLOR_TRANSPARENT);
            dc.setPenWidth(3);
            dc.drawCircle(80, y, 9);
        }
        var oft = abschnitt[2] > 1;
        var rechts = Bild.menge(abschnitt[1]);
        if (oft) {
            rechts = fertig ? abschnitt[2] + "/" + abschnitt[2] : (dran ? a.wdhFertig() + "/" + abschnitt[2] : "");
        } else if (dran) {
            rechts = Bild.menge(a.rest());
        }
        var br = dc.getTextWidthInPixels(rechts, mKlein);
        Bild.links(dc, 320 - br, y + 7, mKlein, 20, dran ? BLAU : GRAU, rechts);
        var name = oft ? abschnitt[2] + " x " + Bild.menge(abschnitt[1]) : abschnitt[0];
        Bild.links(dc, 98, y + 7, mKlein, 20, fertig ? GRAU : WEISS, Bild.kuerze(dc, name, mKlein, 212 - br));
    }

    function unten() {
        var a = mSport.ablauf();
        if (a.istFertig()) {
            return "Geschafft!";
        }
        var u = a.uebrig();
        if (mSport.art() == 5 && u[0] == 0) {
            return "noch " + u[1] + " m";
        }
        if (u[0] > 0 && u[1] > 0) {
            return "noch " + Bild.menge([u[1], 1]) + " + " + minuten(u[0]);
        }
        return "noch " + (u[1] > 0 ? Bild.menge([u[1], 1]) : minuten(u[0]));
    }

    function minuten(sek) {
        return sek < 60 ? sek + " s" : ((sek + 30) / 60).toNumber() + " min";
    }
}
