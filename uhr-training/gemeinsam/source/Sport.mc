import Toybox.Activity;
import Toybox.Lang;

// Was beide Seiten aus der laufenden Aktivität brauchen
class Sport {

    var mArt = null;       // 1 Laufen, 2 Rad, 5 Schwimmen
    var mBecken = false;
    var mAblauf;
    var mSchauen = 0;

    function initialize() {
        mAblauf = new Ablauf();
    }

    function art() {
        return mArt;
    }

    function wasser() {
        return mArt == 5;
    }

    function becken() {
        return mBecken;
    }

    function ablauf() {
        return mAblauf;
    }

    function rechne(info) {
        if (mArt == null) {
            var p = Activity.getProfileInfo();
            if (p != null && p.sport != null) {
                mArt = p.sport;
                mBecken = mArt == 5 && p.subSport != 18; // 18 = Freiwasser
            }
        }
        // Alle 5 s nachsehen, ob der Plan inzwischen da ist
        if (mArt != null && !mAblauf.hatPlan()) {
            if (mSchauen <= 0) {
                mSchauen = 5;
                var plan = Laden.heute(mArt);
                if (plan != null) {
                    mAblauf.setze(plan["t"], plan["p"]);
                }
            }
            mSchauen -= 1;
        }
        mAblauf.schritt(
            info.timerTime == null ? 0 : info.timerTime,
            info.elapsedDistance == null ? 0.0 : info.elapsedDistance,
            wasser(),
            info.timerState == 3 // 3 = läuft
        );
    }
}
