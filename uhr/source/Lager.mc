import Toybox.Application;
import Toybox.Lang;

// Alles, was die Uhr sich merkt: Pläne, laufendes Training, noch nicht gesendete Trainings.
// Pläne liegen einzeln, weil ein Eintrag im Speicher höchstens 32 KB groß sein darf.
module Lager {

    function einheiten() {
        var anzahl = Application.Storage.getValue("anzahl");
        var liste = [];
        if (anzahl != null) {
            for (var i = 0; i < anzahl; i++) {
                var e = Application.Storage.getValue("e" + i);
                if (e != null) {
                    liste.add(e);
                }
            }
        }
        return liste;
    }

    function setzeEinheiten(liste) {
        var alt = Application.Storage.getValue("anzahl");
        for (var i = 0; i < liste.size(); i++) {
            Application.Storage.setValue("e" + i, liste[i]);
        }
        Application.Storage.setValue("anzahl", liste.size());
        if (alt != null) {
            for (var j = liste.size(); j < alt; j++) {
                Application.Storage.deleteValue("e" + j);
            }
        }
    }

    function laufend() {
        return Application.Storage.getValue("lauf");
    }

    function setzeLaufend(t) {
        if (t == null) {
            Application.Storage.deleteValue("lauf");
        } else {
            Application.Storage.setValue("lauf", t);
        }
    }

    // Wartende Trainings: Liste von Schlüsseln, jedes Training liegt einzeln
    function wartend() {
        var w = Application.Storage.getValue("wartend");
        return w == null ? [] : w;
    }

    function einreihen(t) {
        var w = wartend();
        Application.Storage.setValue("t" + t["id"], t);
        w.add(t["id"]);
        Application.Storage.setValue("wartend", w);
    }

    function wartendes(id) {
        return Application.Storage.getValue("t" + id);
    }

    function gesendet(id) {
        var neu = [];
        var w = wartend();
        for (var i = 0; i < w.size(); i++) {
            if (!w[i].equals(id)) {
                neu.add(w[i]);
            }
        }
        Application.Storage.setValue("wartend", neu);
        Application.Storage.deleteValue("t" + id);
    }
}
