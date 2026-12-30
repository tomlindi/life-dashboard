import Toybox.Lang;
import Toybox.Math;
import Toybox.Time;

// Ein laufendes Training. Alles steht in einem Dictionary, damit es sich nach jedem Satz speichern lässt.
//   "u": Übungen mit "i" Kennung, "n" Name, "m" Messart, "z" Ziel [Sätze, von, bis, Pause], "s" Sätze
//   Satz: [kg, Wiederholungen, 1 = Aufwärmsatz, 1 = erledigt], -1 = kein Wert
//   "h": Puls als [Summe, Anzahl Messungen, höchster]
//   "hz": Sekunden in Pulszone 1 bis 5
//   "p" und "q": Nummer der aktuellen Übung und des aktuellen Satzes
class Training {

    var mT;

    function initialize(einheit, laufend) {
        if (laufend != null) {
            mT = laufend;
            return;
        }
        var jetzt = Time.now().value();
        var uebungen = [];
        var quelle = einheit["u"];
        for (var i = 0; i < quelle.size(); i++) {
            var u = quelle[i];
            var saetze = [];
            for (var j = 0; j < u["s"].size(); j++) {
                var s = u["s"][j];
                saetze.add([s[0], s[1], s[2], 0]);
            }
            uebungen.add({ "i" => u["i"], "n" => u["n"], "m" => u["m"], "z" => u["z"], "s" => saetze });
        }
        mT = {
            "id" => "u" + jetzt + "-" + (Math.rand() % 100000).abs(),
            "k" => einheit["k"],
            "t" => einheit["t"],
            "s" => jetzt,
            "u" => uebungen,
            "h" => [0, 0, 0],
            "hz" => [0, 0, 0, 0, 0],
            "p" => 0,
            "q" => 0
        };
    }

    function daten() {
        return mT;
    }

    function merkePuls(p, zonen) {
        var h = mT["h"];
        if (p == null || p <= 0 || h == null) {
            return;
        }
        h[0] += p;
        h[1]++;
        if (p > h[2]) {
            h[2] = p;
        }
        if (zonen == null || zonen.size() < 6 || mT["hz"] == null || p < zonen[0]) {
            return;
        }
        var z = 0;
        while (z < 4 && p > zonen[z + 1]) {
            z++;
        }
        mT["hz"][z]++;
    }

    // [Durchschnitt, höchster], -1 = nicht gemessen
    function pulsWerte() {
        var h = mT["h"];
        if (h == null || h[1] == 0) {
            return [-1, -1];
        }
        return [Math.round(h[0] / h[1].toFloat()).toNumber(), h[2]];
    }

    function uebungen() {
        return mT["u"];
    }

    function uebung() {
        return mT["u"][mT["p"]];
    }

    function satz() {
        return uebung()["s"][mT["q"]];
    }

    function aufZeit() {
        return uebung()["m"].equals("time");
    }

    function einheitText(m) {
        return m.equals("time") ? "Sek" : m.equals("distance") ? "Meter" : "Wdh";
    }

    function pause() {
        var sek = uebung()["z"][3];
        return satz()[2] == 1 && sek > 60 ? 60 : sek;
    }

    // "Satz 2 von 4" oder "Aufwärmen 1 von 2"
    function satzText() {
        var s = uebung()["s"];
        var warm = satz()[2];
        var nr = 0;
        var von = 0;
        for (var i = 0; i < s.size(); i++) {
            if (s[i][2] == warm) {
                von++;
                if (i <= mT["q"]) {
                    nr++;
                }
            }
        }
        return (warm == 1 ? "Aufwärmen " : "Satz ") + nr + " von " + von;
    }

    function zielText() {
        var z = uebung()["z"];
        var bereich = z[1] == z[2] ? z[1].toString() : z[1] + "-" + z[2];
        return "Ziel " + bereich + " " + einheitText(uebung()["m"]);
    }

    // was: 0 = Gewicht, 1 = Wiederholungen
    function wert(was) {
        return satz()[was];
    }

    function aendere(was, um) {
        var s = satz();
        var neu = (s[was] < 0 ? 0 : s[was]) + um;
        s[was] = neu < 0 ? 0 : neu;
    }

    function setzeWert(was, wert) {
        satz()[was] = wert;
    }

    // Aktuellen Satz abhaken. Neues Gewicht gilt auch für die nächsten Arbeitssätze dieser Übung.
    function abhaken() {
        var s = uebung()["s"];
        var jetzt = satz();
        jetzt[3] = 1;
        if (jetzt[1] < 0) {
            jetzt[1] = uebung()["z"][1];
        }
        if (jetzt[2] == 0) {
            for (var i = mT["q"] + 1; i < s.size(); i++) {
                if (s[i][3] == 0 && s[i][2] == 0) {
                    s[i][0] = jetzt[0];
                }
            }
        }
    }

    // Zum nächsten offenen Satz: erst in dieser Übung, dann in den folgenden, dann von vorn. false = alles geschafft
    function weiter() {
        var n = mT["u"].size();
        for (var k = 0; k <= n; k++) {
            var p = (mT["p"] + k) % n;
            var s = mT["u"][p]["s"];
            for (var j = 0; j < s.size(); j++) {
                if (s[j][3] == 0) {
                    mT["p"] = p;
                    mT["q"] = j;
                    return true;
                }
            }
        }
        return false;
    }

    // Andere Übung wählen. Ist sie schon fertig, kommt ein weiterer Satz dazu.
    function springe(p) {
        mT["p"] = p;
        var s = uebung()["s"];
        for (var j = 0; j < s.size(); j++) {
            if (s[j][3] == 0) {
                mT["q"] = j;
                return;
            }
        }
        satzDazu();
    }

    function satzDazu() {
        var s = uebung()["s"];
        var letzter = s[s.size() - 1];
        s.add([letzter[0], letzter[1], 0, 0]);
        for (var j = 0; j < s.size(); j++) {
            if (s[j][3] == 0) {
                mT["q"] = j;
                return;
            }
        }
    }

    // [erledigt, gesamt]
    function stand() {
        var fertig = 0;
        var alle = 0;
        for (var i = 0; i < mT["u"].size(); i++) {
            var s = mT["u"][i]["s"];
            for (var j = 0; j < s.size(); j++) {
                alle++;
                fertig += s[j][3];
            }
        }
        return [fertig, alle];
    }

    // Erledigte Arbeitssätze und bewegtes Gewicht, gezählt wie in der App
    function summe() {
        var saetze = 0;
        var volumen = 0.0;
        for (var i = 0; i < mT["u"].size(); i++) {
            var u = mT["u"][i];
            for (var j = 0; j < u["s"].size(); j++) {
                var s = u["s"][j];
                if (s[3] == 1 && s[2] == 0) {
                    saetze++;
                    if (u["m"].equals("reps") && s[0] > 0 && s[1] > 0) {
                        volumen += s[0] * s[1];
                    }
                }
            }
        }
        return [saetze, volumen];
    }

    function minuten() {
        return Math.round((Time.now().value() - mT["s"]) / 60.0).toNumber();
    }

    // Fertiges Training zum Senden: nur erledigte Sätze
    function ergebnis() {
        var uebungen = [];
        for (var i = 0; i < mT["u"].size(); i++) {
            var u = mT["u"][i];
            var saetze = [];
            for (var j = 0; j < u["s"].size(); j++) {
                var s = u["s"][j];
                if (s[3] == 1) {
                    saetze.add([s[0], s[1], s[2]]);
                }
            }
            if (saetze.size() > 0) {
                uebungen.add({ "i" => u["i"], "m" => u["m"], "z" => u["z"], "s" => saetze });
            }
        }
        return { "id" => mT["id"], "k" => mT["k"], "t" => mT["t"], "s" => mT["s"], "e" => Time.now().value(), "h" => pulsWerte(), "hz" => mT["hz"], "u" => uebungen };
    }

    // Neue Gewichte gleich in die gespeicherten Pläne übernehmen, falls bis zum nächsten Mal kein Netz da ist.
    // Der erledigte Programmtag fällt aus der Liste.
    function merkeWerte(einheiten) {
        var liste = [];
        for (var e = 0; e < einheiten.size(); e++) {
            var plan = einheiten[e];
            if (plan["k"].equals(mT["k"]) && plan["k"].substring(0, 2).equals("g:")) {
                continue;
            }
            for (var i = 0; i < plan["u"].size(); i++) {
                for (var j = 0; j < mT["u"].size(); j++) {
                    if (plan["u"][i]["i"].equals(mT["u"][j]["i"])) {
                        uebertrage(mT["u"][j]["s"], plan["u"][i]["s"], 0);
                        uebertrage(mT["u"][j]["s"], plan["u"][i]["s"], 1);
                    }
                }
            }
            liste.add(plan);
        }
        return liste;
    }

    function uebertrage(von, nach, warm) {
        var quelle = [];
        for (var i = 0; i < von.size(); i++) {
            if (von[i][2] == warm && von[i][3] == 1) {
                quelle.add(von[i]);
            }
        }
        var n = 0;
        for (var j = 0; j < nach.size() && quelle.size() > 0; j++) {
            if (nach[j][2] == warm) {
                var q = quelle[n < quelle.size() ? n : quelle.size() - 1];
                nach[j][0] = q[0];
                nach[j][1] = q[1];
                n++;
            }
        }
    }
}
