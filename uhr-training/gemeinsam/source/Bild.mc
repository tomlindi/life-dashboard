import Toybox.Graphics;
import Toybox.Lang;
import Toybox.Math;

const WEISS = 0xFFFFFF;
const GRAU = 0xC4C4CC;
const MATT = 0x5A5A64;
const BLAU = 0x64D2FF;
const BLAU_LEER = 0x14303C;
const GRUEN = 0x30D158;

const PULS_VOLL = 200.0; // bei diesem Puls ist der Ring voll, danach richten sich auch die Zonen

// Zeichnen und Formatieren, für beide Seiten gleich
module Bild {

    function anfang(dc) {
        dc.setAntiAlias(true);
        dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_BLACK);
        dc.clear();
    }

    function ring(dc, a, farbe, leer) {
        dc.setPenWidth(18);
        dc.setColor(leer, Graphics.COLOR_TRANSPARENT);
        dc.drawCircle(195, 195, 181);
        if (a <= 0.003) {
            return;
        }
        dc.setColor(farbe, Graphics.COLOR_TRANSPARENT);
        if (a >= 0.997) {
            dc.drawCircle(195, 195, 181);
            return;
        }
        var ende = 90.0 - 360.0 * a;
        if (ende < 0) {
            ende += 360.0;
        }
        dc.drawArc(195, 195, 181, Graphics.ARC_CLOCKWISE, 90, ende);
        var w = Math.toRadians(ende);
        dc.fillCircle(195, 14, 9);
        dc.fillCircle(195 + 181 * Math.cos(w), 195 - 181 * Math.sin(w), 9);
    }

    // y ist die Grundlinie, oben der Abstand Oberkante -> Grundlinie der Schrift
    function mitte(dc, x, y, schrift, oben, farbe, s) {
        dc.setColor(farbe, Graphics.COLOR_TRANSPARENT);
        dc.drawText(x, y - oben, schrift, s, Graphics.TEXT_JUSTIFY_CENTER);
    }

    function links(dc, x, y, schrift, oben, farbe, s) {
        dc.setColor(farbe, Graphics.COLOR_TRANSPARENT);
        dc.drawText(x, y - oben, schrift, s, Graphics.TEXT_JUSTIFY_LEFT);
    }

    function herz(dc, x, y, r, farbe) {
        dc.setColor(farbe, Graphics.COLOR_TRANSPARENT);
        var u = r * 0.92;
        dc.fillCircle(x - u, y - r * 0.4, r);
        dc.fillCircle(x + u, y - r * 0.4, r);
        dc.fillPolygon([
            [x - u - r * 0.75, y + r * 0.26],
            [x, y - r * 0.5],
            [x + u + r * 0.75, y + r * 0.26],
            [x, y + r * 1.75]
        ]);
    }

    function kuerze(dc, s, schrift, breite) {
        while (s.length() > 1 && dc.getTextWidthInPixels(s, schrift) > breite) {
            s = s.substring(0, s.length() - 1);
        }
        return s;
    }

    // Farbe und dunkle Spur je nach Anstrengung, wie auf dem Ziffernblatt
    function zone(puls) {
        var a = puls == null ? 0.0 : puls / PULS_VOLL;
        if (a >= 0.9) {
            return [0xFF453A, 0x380F0D];
        }
        if (a >= 0.75) {
            return [0xFF9F0A, 0x382302];
        }
        if (a >= 0.6) {
            return [0xFFD60A, 0x382F02];
        }
        return [GRUEN, 0x0B2E13];
    }

    function komma(wert, stellen) {
        var s = wert.toFloat().format("%." + stellen + "f");
        var i = s.find(".");
        return i == null ? s : s.substring(0, i) + "," + s.substring(i + 1, s.length());
    }

    // 90 -> "1:30", 3725 -> "1:02:05"
    function zeit(sek) {
        sek = sek.toNumber();
        var h = (sek / 3600).toNumber();
        var m = ((sek % 3600) / 60).toNumber();
        var rest = (sek % 60).format("%02d");
        return h > 0 ? h + ":" + m.format("%02d") + ":" + rest : m + ":" + rest;
    }

    // [Wert, 0 = Sekunden | 1 = Meter]
    function menge(m) {
        if (m[1] == 0) {
            return zeit(m[0]);
        }
        if (m[0] >= 1000) {
            return komma(m[0] / 1000.0, m[0] % 1000 == 0 ? 0 : (m[0] % 100 == 0 ? 1 : 2)) + " km";
        }
        return m[0] + " m";
    }
}
