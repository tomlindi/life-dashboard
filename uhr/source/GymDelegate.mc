import Toybox.WatchUi;

class GymDelegate extends WatchUi.BehaviorDelegate {

    var mView;

    function initialize(view) {
        BehaviorDelegate.initialize();
        mView = view;
    }

    function onKey(ereignis) {
        if (ereignis.getKey() == WatchUi.KEY_ENTER) {
            mView.taste();
            return true;
        }
        return false;
    }

    function onTap(ereignis) {
        var ort = ereignis.getCoordinates();
        if (mView.seite() == START && mView.einheiten().size() > 1) {
            var menue = new WatchUi.Menu2({ :title => "Pläne" });
            var liste = mView.einheiten();
            for (var i = 0; i < liste.size(); i++) {
                menue.addItem(new WatchUi.MenuItem(liste[i]["t"], liste[i]["h"], i, null));
            }
            WatchUi.pushView(menue, new PlanDelegate(mView), WatchUi.SLIDE_LEFT);
            return true;
        }
        return mView.tippe(ort[0], ort[1]);
    }

    function onSwipe(ereignis) {
        var r = ereignis.getDirection();
        if (r == WatchUi.SWIPE_UP || r == WatchUi.SWIPE_DOWN) {
            return mView.wische(r == WatchUi.SWIPE_UP);
        }
        return false;
    }

    function onBack() {
        if (mView.seite() == START) {
            return false;
        }
        if (mView.seite() == WERT) {
            mView.taste();
            return true;
        }
        var menue = new WatchUi.Menu2({ :title => "Training" });
        menue.addItem(new WatchUi.MenuItem("Weiter", null, "weiter", null));
        menue.addItem(new WatchUi.MenuItem("Andere Übung", null, "uebung", null));
        menue.addItem(new WatchUi.MenuItem("Satz dazu", null, "satz", null));
        menue.addItem(new WatchUi.MenuItem("Beenden", "Sätze sichern", "ende", null));
        menue.addItem(new WatchUi.MenuItem("Verwerfen", "Nichts sichern", "weg", null));
        WatchUi.pushView(menue, new MenueDelegate(mView), WatchUi.SLIDE_LEFT);
        return true;
    }
}

class PlanDelegate extends WatchUi.Menu2InputDelegate {

    var mView;

    function initialize(view) {
        Menu2InputDelegate.initialize();
        mView = view;
    }

    function onSelect(eintrag) {
        mView.waehle(eintrag.getId());
        WatchUi.popView(WatchUi.SLIDE_RIGHT);
    }
}

class MenueDelegate extends WatchUi.Menu2InputDelegate {

    var mView;

    function initialize(view) {
        Menu2InputDelegate.initialize();
        mView = view;
    }

    function onSelect(eintrag) {
        var id = eintrag.getId();
        if (id.equals("uebung")) {
            var menue = new WatchUi.Menu2({ :title => "Übung" });
            var liste = mView.training().uebungen();
            for (var i = 0; i < liste.size(); i++) {
                var fertig = 0;
                for (var j = 0; j < liste[i]["s"].size(); j++) {
                    fertig += liste[i]["s"][j][3];
                }
                menue.addItem(new WatchUi.MenuItem(liste[i]["n"], fertig + " von " + liste[i]["s"].size() + " Sätzen", i, null));
            }
            WatchUi.switchToView(menue, new UebungDelegate(mView), WatchUi.SLIDE_LEFT);
            return;
        }
        if (id.equals("weg")) {
            var frage = new WatchUi.Menu2({ :title => "Verwerfen?" });
            frage.addItem(new WatchUi.MenuItem("Nein", "Weiter trainieren", false, null));
            frage.addItem(new WatchUi.MenuItem("Ja", "Alles löschen", true, null));
            WatchUi.switchToView(frage, new WegDelegate(mView), WatchUi.SLIDE_LEFT);
            return;
        }
        if (id.equals("satz")) {
            mView.satzDazu();
        } else if (id.equals("ende")) {
            mView.speichern();
        }
        WatchUi.popView(WatchUi.SLIDE_RIGHT);
    }
}

class UebungDelegate extends WatchUi.Menu2InputDelegate {

    var mView;

    function initialize(view) {
        Menu2InputDelegate.initialize();
        mView = view;
    }

    function onSelect(eintrag) {
        mView.springe(eintrag.getId());
        WatchUi.popView(WatchUi.SLIDE_RIGHT);
    }
}

class WegDelegate extends WatchUi.Menu2InputDelegate {

    var mView;

    function initialize(view) {
        Menu2InputDelegate.initialize();
        mView = view;
    }

    function onSelect(eintrag) {
        if (eintrag.getId() == true) {
            mView.verwerfen();
        }
        WatchUi.popView(WatchUi.SLIDE_RIGHT);
    }
}
