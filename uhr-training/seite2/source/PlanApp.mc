import Toybox.Application;
import Toybox.Background;
import Toybox.Lang;

(:background)
class PlanApp extends Application.AppBase {

    function initialize() {
        AppBase.initialize();
    }

    function getInitialView() {
        Laden.anmelden();
        return [ new PlanFeld() ];
    }

    function getServiceDelegate() {
        return [ new LadeDienst() ];
    }

    function onBackgroundData(daten) {
        Laden.angekommen(daten);
    }
}
