import Toybox.Application;
import Toybox.Background;
import Toybox.Communications;
import Toybox.Lang;
import Toybox.System;
import Toybox.Time;

// Holt die Ausdauer-Pläne vom Life-Worker. Garmin erlaubt das hier nur im Hintergrund und höchstens alle 5 Minuten.
(:background)
class LadeDienst extends System.ServiceDelegate {

    function initialize() {
        ServiceDelegate.initialize();
    }

    function onTemporalEvent() {
        var url = Application.Storage.getValue("url");
        var code = Application.Storage.getValue("code");
        if (url == null || code == null) {
            Background.exit(null);
            return;
        }
        Communications.makeWebRequest(url + "/uhr/ausdauer", {}, {
            :method => Communications.HTTP_REQUEST_METHOD_POST,
            :headers => {
                "Authorization" => "Bearer " + code,
                "Content-Type" => Communications.REQUEST_CONTENT_TYPE_JSON
            },
            :responseType => Communications.HTTP_RESPONSE_CONTENT_TYPE_JSON
        }, method(:fertig));
    }

    function fertig(status, daten) {
        // Ohne Netz bleibt einfach der letzte Plan
        Background.exit(status == 200 && daten instanceof Lang.Dictionary ? daten["plaene"] : null);
    }
}

module Laden {

    function anmelden() {
        if (Zugang.URL.equals("")) {
            return;
        }
        Application.Storage.setValue("url", Zugang.URL);
        Application.Storage.setValue("code", Zugang.CODE);
        // Beim Start der Aktivität sofort, sonst sobald Garmin es wieder erlaubt
        var letztes = Background.getLastTemporalEventTime();
        var frueh = new Time.Duration(5 * 60);
        var wann = Time.now();
        if (letztes != null && letztes.add(frueh).greaterThan(wann)) {
            wann = letztes.add(frueh);
        }
        Background.registerForTemporalEvent(wann);
    }

    function angekommen(plaene) {
        if (plaene != null) {
            Application.Storage.setValue("plaene", plaene);
        }
        // Danach stündlich, damit der Plan beim nächsten Start schon da ist
        Background.registerForTemporalEvent(new Time.Duration(60 * 60));
    }

    // Der Plan für heute und diese Sportart, null = keiner
    function heute(sport) {
        var plaene = Application.Storage.getValue("plaene");
        if (plaene == null) {
            return null;
        }
        var d = Time.Gregorian.info(Time.now(), Time.FORMAT_SHORT);
        var tag = d.year + "-" + d.month.format("%02d") + "-" + d.day.format("%02d");
        for (var i = 0; i < plaene.size(); i++) {
            if (plaene[i]["a"] == sport && plaene[i]["d"].equals(tag)) {
                return plaene[i];
            }
        }
        return null;
    }
}
