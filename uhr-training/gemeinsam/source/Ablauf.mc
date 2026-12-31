import Toybox.Lang;
import Toybox.System;

// Führt durch einen Plan aus Life: hakt Abschnitte ab, startet Pausen und merkt, wann es weitergeht.
// Plan: Liste aus [Name, [Wert, 0 = Sekunden | 1 = Meter], Wiederholungen, Pause oder null, Pausenname]
class Ablauf {

    const NACHLAUF_MS = 10000; // im Becken kommt die letzte Bahn oft erst kurz nach dem Anschlag an

    var mPlan = null;
    var mTitel = "";
    var mNummer = 0;       // aktueller Abschnitt
    var mWdh = 1;          // aktuelle Wiederholung
    var mPause = false;
    var mFertig = false;
    var mStartT = 0;       // Trainingszeit (ms) und Strecke (m) am Anfang des Abschnitts
    var mStartD = 0.0;
    var mT = 0;
    var mD = 0.0;
    var mPauseSeit = 0;
    var mPauseD = 0.0;
    var mPauseVorbei = false;
    var mRundeD = 0.0;
    var mTasteSeit = null;
    var mSignal = 0;       // 0 nichts, 1 Pause beginnt, 2 Pause vorbei, 3 nächster Abschnitt, 4 Plan geschafft

    function initialize() {
    }

    function setze(titel, plan) {
        if (mPlan != null || plan == null || plan.size() == 0) {
            return;
        }
        mPlan = plan;
        mTitel = titel;
        // Kommt der Plan erst spät an, fängt er ab jetzt an
        if (mT > 600000) {
            mStartT = mT;
            mStartD = mD;
        }
    }

    function neu() {
        mPlan = null;
        mNummer = 0;
        mWdh = 1;
        mPause = false;
        mFertig = false;
        mStartT = 0;
        mStartD = 0.0;
        mT = 0;
        mD = 0.0;
        mRundeD = 0.0;
        mTasteSeit = null;
        mSignal = 0;
    }

    // Einmal pro Sekunde. laeuft = die Aktivität zählt gerade
    function schritt(t, d, wasser, laeuft) {
        mT = t;
        mD = d;
        if (mPlan == null || mFertig) {
            return;
        }
        if (mPause) {
            pruefePause(wasser);
            return;
        }
        if (!laeuft) {
            return;
        }
        while (!mPause && !mFertig && geschafft() >= menge()[0]) {
            if (menge()[1] == 1) {
                mStartD += menge()[0];
                mStartT = mT;
            } else {
                mStartT += menge()[0] * 1000;
                mStartD = mD;
            }
            abhaken();
        }
    }

    function menge() {
        return mPlan[mNummer][1];
    }

    // Sekunden oder Meter im laufenden Abschnitt
    function geschafft() {
        return menge()[1] == 1 ? mD - mStartD : (mT - mStartT) / 1000.0;
    }

    function abhaken() {
        var a = mPlan[mNummer];
        if (mWdh < a[2]) {
            if (a[3] != null) {
                mPause = true;
                mPauseSeit = System.getTimer();
                mPauseD = mD;
                mPauseVorbei = false;
                mSignal = 1;
            } else {
                mWdh += 1;
                mSignal = 3;
            }
            return;
        }
        mNummer += 1;
        mWdh = 1;
        mSignal = 3;
        if (mNummer >= mPlan.size()) {
            mFertig = true;
            mSignal = 4;
        }
    }

    function pruefePause(wasser) {
        if (!mPauseVorbei && pauseRest() <= 0) {
            mPauseVorbei = true;
            mSignal = 2;
        }
        if (!wasser) {
            return;
        }
        if (mPlan[mNummer][3][1] == 1) {
            // Lockere Bahnen als Pause: danach geht es direkt weiter
            if (mPauseVorbei) {
                los(mD);
            }
        } else if (System.getTimer() - mPauseSeit < NACHLAUF_MS) {
            mPauseD = mD;
        } else if (mD > mPauseD + 1) {
            los(mPauseD); // du schwimmst wieder, die Bahn zählt schon mit
        }
    }

    // Übrige Sekunden oder Meter, unter 0 = du machst länger Pause
    function pauseRest() {
        var p = mPlan[mNummer][3];
        if (p[1] == 1) {
            return p[0] - (mD - mPauseD).toNumber();
        }
        return p[0] - ((System.getTimer() - mPauseSeit) / 1000).toNumber();
    }

    function los(d) {
        mPause = false;
        mWdh += 1;
        mStartT = mT;
        mStartD = d;
    }

    // Rundentaste
    function runde(wasser) {
        var seit = mD - mRundeD;
        mRundeD = mD;
        if (mPlan == null || mFertig) {
            return;
        }
        // Automatische Runden (1 km, 5 km) sind keine Taste
        if (!wasser && (nah(seit, 1000) || nah(seit, 5000))) {
            return;
        }
        var jetzt = System.getTimer();
        if (mPause) {
            if (wasser && jetzt - mPauseSeit < NACHLAUF_MS) {
                return;
            }
            los(wasser && mPlan[mNummer][3][1] == 0 ? mPauseD : mD);
            return;
        }
        // Im Becken drückst du die Taste auch für eine kurze Rast. Überspringen deshalb nur mit zweimal Drücken.
        var gleichDa = menge()[1] == 1 && menge()[0] - geschafft() <= 50;
        if (wasser && !gleichDa && (mTasteSeit == null || jetzt - mTasteSeit > 4000)) {
            mTasteSeit = jetzt;
            return;
        }
        mTasteSeit = null;
        mStartT = mT;
        mStartD = mD;
        abhaken();
    }

    function nah(a, b) {
        return a > b - 25 && a < b + 25;
    }

    // Aktivität läuft nach dem Anhalten weiter: Ist der Countdown schon um, geht es los
    function weiter(wasser) {
        if (mPlan != null && mPause && mPauseVorbei && !wasser) {
            los(mD);
        }
    }

    // ---- Für die Anzeige ----

    function signal() {
        var s = mSignal;
        mSignal = 0;
        return s;
    }

    function hatPlan() {
        return mPlan != null;
    }

    function istPause() {
        return mPause;
    }

    function istFertig() {
        return mFertig;
    }

    function titel() {
        return mTitel;
    }

    function plan() {
        return mPlan;
    }

    function nummer() {
        return mNummer;
    }

    function wdh() {
        return mWdh;
    }

    // Wiederholungen, die im Abschnitt schon abgehakt sind
    function wdhFertig() {
        return mPause ? mWdh : mWdh - 1;
    }

    function abschnitt() {
        return mPlan[mNummer];
    }

    // Rest des laufenden Abschnitts als [Wert, Einheit]
    function rest() {
        var r = (menge()[0] - geschafft()).toNumber();
        return [r < 0 ? 0 : r, menge()[1]];
    }

    // 0 bis 1, gezählt in Wiederholungen
    function anteil() {
        var alle = 0;
        var fertig = 0.0;
        for (var i = 0; i < mPlan.size(); i++) {
            alle += mPlan[i][2];
            if (i < mNummer) {
                fertig += mPlan[i][2];
            }
        }
        if (!mFertig) {
            fertig += wdhFertig();
            if (!mPause) {
                var a = geschafft() / menge()[0].toFloat();
                fertig += a > 1.0 ? 1.0 : (a < 0 ? 0.0 : a);
            }
        }
        return fertig / alle;
    }

    // Was noch fehlt, ohne Pausen: [Sekunden, Meter]
    function uebrig() {
        var s = [0, 0];
        for (var i = mNummer; i < mPlan.size(); i++) {
            var a = mPlan[i];
            var n = i == mNummer ? a[2] - wdhFertig() : a[2];
            s[a[1][1]] += n * a[1][0];
        }
        if (!mFertig && !mPause) {
            s[menge()[1]] -= menge()[0] - rest()[0];
        }
        return s;
    }
}
