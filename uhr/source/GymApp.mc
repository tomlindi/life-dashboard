import Toybox.Application;
import Toybox.WatchUi;

class GymApp extends Application.AppBase {

    var mView = null;

    function initialize() {
        AppBase.initialize();
    }

    function getInitialView() {
        mView = new GymView();
        return [ mView, new GymDelegate(mView) ];
    }

    function onStop(state) {
        if (mView != null) {
            mView.beenden();
        }
    }
}
