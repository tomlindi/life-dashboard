import Toybox.Communications;
import Toybox.Lang;
import Toybox.WatchUi;

// Verbindung zum Life-Worker, läuft übers Handy: erst fertige Trainings senden, dann Pläne holen.
class Abgleich {

    var mView;
    var mLaeuft = false;
    var mId = null;
    var mText = "";

    function initialize(view) {
        mView = view;
    }

    function text() {
        return mText;
    }

    function start() {
        if (mLaeuft) {
            return;
        }
        if (Zugang.URL.equals("")) {
            mText = "Zugang fehlt";
            return;
        }
        mLaeuft = true;
        mText = "Gleiche ab ...";
        naechstes();
    }

    function naechstes() {
        var w = Lager.wartend();
        if (w.size() > 0) {
            mId = w[0];
            var t = Lager.wartendes(mId);
            if (t == null) {
                Lager.gesendet(mId);
                naechstes();
                return;
            }
            Communications.makeWebRequest(Zugang.URL + "/uhr/training", t, {
                :method => Communications.HTTP_REQUEST_METHOD_POST,
                :headers => {
                    "Authorization" => "Bearer " + Zugang.CODE,
                    "Content-Type" => Communications.REQUEST_CONTENT_TYPE_JSON
                },
                :responseType => Communications.HTTP_RESPONSE_CONTENT_TYPE_JSON
            }, method(:nachSenden));
        } else {
            Communications.makeWebRequest(Zugang.URL + "/uhr/holen", {}, {
                :method => Communications.HTTP_REQUEST_METHOD_POST,
                :headers => {
                    "Authorization" => "Bearer " + Zugang.CODE,
                    "Content-Type" => Communications.REQUEST_CONTENT_TYPE_JSON
                },
                :responseType => Communications.HTTP_RESPONSE_CONTENT_TYPE_JSON
            }, method(:nachHolen));
        }
    }

    function nachSenden(status, daten) {
        if (status == 200) {
            Lager.gesendet(mId);
            naechstes();
        } else {
            fertig(fehler(status));
        }
    }

    function nachHolen(status, daten) {
        if (status == 200 && daten instanceof Lang.Dictionary && daten["einheiten"] != null) {
            Lager.setzeEinheiten(daten["einheiten"]);
            fertig(daten["einheiten"].size() == 0 ? "Noch keine Pläne" : "Abgeglichen");
            mView.plaeneNeu();
        } else {
            fertig(fehler(status));
        }
    }

    function fertig(s) {
        mLaeuft = false;
        mText = s;
        WatchUi.requestUpdate();
    }

    function fehler(status) {
        if (status == 401) {
            return "Code stimmt nicht";
        }
        if (status == -104 || status == -2 || status == -300) {
            return "Handy nicht da";
        }
        if (status == 404) {
            return "Worker zu alt";
        }
        return "Fehler " + status;
    }
}
