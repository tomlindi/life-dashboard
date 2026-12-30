// Das Grundgerüst der App: Seiten-Bereich, am Handy unten die schwebende Leiste (Dock), am PC links die Seitenleiste.
// Wie Dock und Seitenleiste funktionieren, steht in core/ui/Dock.tsx und core/ui/Seitenleiste.tsx.
import { Suspense, lazy, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { HashRouter, Route, Routes, useLocation, useNavigationType } from 'react-router-dom'
import { module } from './modules'
import HeuteSeite from './modules/heute/Seite'
import Sicherheitsnetz from './core/ui/Sicherheitsnetz'
import { Dock, useIstUebersicht, useZurueckWischen } from './core/ui/Dock'
import Seitenleiste from './core/ui/Seitenleiste'
import Suche from './core/ui/Suche'
import { garminAutoAbgleich } from './core/garmin'
import { heute } from './core/datum'
import { icloudAutoAbgleich } from './core/icloud'
import { raeumeEinmalAuf } from './core/aufraeumen'
import { beobachteFuerUhr, uhrAutoAbgleich } from './modules/fitness/gym/uhr'

// "lazy": Die Mehr-Seite wird erst geladen, wenn man sie öffnet (hält den Start schnell)
const MehrSeite = lazy(() => import('./modules/mehr/Seite'))
const ImportSeite = lazy(() => import('./modules/mehr/Import'))
const BackupSeite = lazy(() => import('./modules/mehr/Backup'))
const KalenderSeite = lazy(() => import('./modules/kalender/KalenderSeite'))
const ErinnerungenSeite = lazy(() => import('./modules/kalender/ErinnerungenSeite'))
const EinstellungenSeite = lazy(() => import('./modules/mehr/Einstellungen'))

/**
 * Der heutige Tag. Wechselt er, während die App offen ist, werden die Seiten neu aufgebaut (sonst stünde noch gestern da
 * und Einträge landeten am falschen Tag). Während du tippst oder ein Fenster offen ist, wird gewartet.
 */
function useTageswechsel() {
  const [tag, setTag] = useState(heute())
  useEffect(() => {
    const pruefe = () => {
      if (document.visibilityState !== 'visible') return
      const beschaeftigt = document.activeElement?.matches('input, textarea, select') || document.querySelector('[data-fenster]')
      if (!beschaeftigt) setTag(heute())
    }
    const t = setInterval(pruefe, 20_000)
    document.addEventListener('visibilitychange', pruefe)
    return () => {
      clearInterval(t)
      document.removeEventListener('visibilitychange', pruefe)
    }
  }, [])
  return tag
}

/**
 * Seitenwechsel: neue Seiten fangen oben an, beim Zurückgehen stehst du wieder dort, wo du warst.
 * Liefert, wie die Seite hereinkommt: tiefer (von rechts), zurück (von links) oder daneben (Leiste unten).
 */
function useSeitenwechsel() {
  const ort = useLocation()
  const art = useNavigationType()
  const uebersicht = useIstUebersicht(ort.pathname)
  const erste = useRef(true)
  const staende = useRef(new Map<string, number>())
  const wechsel = useRef({ pfad: '', klasse: '' })
  if (wechsel.current.pfad !== ort.pathname) {
    wechsel.current = { pfad: ort.pathname, klasse: erste.current ? '' : art === 'POP' ? 'seite-zurueck' : uebersicht ? 'seite-neben' : 'seite-tiefer' }
  }
  useLayoutEffect(() => {
    erste.current = false
    const main = document.querySelector('main')
    if (!main) return
    const key = `${ort.key}|${ort.pathname}`
    const stand = art === 'POP' ? staende.current.get(key) : undefined
    let bild = 0
    // Der Inhalt kommt aus der Datenbank und wächst noch: kurz auf der Stelle halten
    const bis = performance.now() + 600
    const hin = () => {
      main.scrollTop = stand!
      if (performance.now() < bis) bild = requestAnimationFrame(hin)
    }
    if (stand && ort.pathname !== '/kalender') hin()
    const merke = () => staende.current.set(key, main.scrollTop)
    const halt = () => cancelAnimationFrame(bild)
    main.addEventListener('scroll', merke, { passive: true })
    main.addEventListener('pointerdown', halt)
    main.addEventListener('wheel', halt, { passive: true })
    return () => {
      halt()
      main.removeEventListener('scroll', merke)
      main.removeEventListener('pointerdown', halt)
      main.removeEventListener('wheel', halt)
      main.scrollTop = 0
    }
  }, [ort.pathname]) // eslint-disable-line react-hooks/exhaustive-deps
  return wechsel.current.klasse
}

/** Alle Seiten. Das Sicherheitsnetz fängt Abstürze ab und wird beim Seitenwechsel zurückgesetzt. */
function Seiten() {
  const ort = useLocation() // aktuelle Seite, z. B. "/schule"
  const tag = useTageswechsel()
  const klasse = useSeitenwechsel()
  return (
    <Sicherheitsnetz key={`${ort.pathname}|${tag}`}>
      <Suspense fallback={null}>
        <div className={klasse}>
          <Routes>
            <Route path="/" element={<HeuteSeite />} />
            {module.map((m) => (
              <Route key={m.id} path={`/${m.id}`} element={<m.Seite />} />
            ))}
            {/* Unterseiten der Bereiche, z. B. /fitness/gym */}
            {module.flatMap((m) => (m.unterseiten ?? []).map((u) => <Route key={`${m.id}/${u.pfad}`} path={`/${m.id}/${u.pfad}`} element={<u.Seite />} />))}
            <Route path="/mehr" element={<MehrSeite />} />
            <Route path="/import" element={<ImportSeite />} />
            <Route path="/backup" element={<BackupSeite />} />
            <Route path="/kalender" element={<KalenderSeite />} />
            <Route path="/erinnerungen" element={<ErinnerungenSeite />} />
            <Route path="/einstellungen" element={<EinstellungenSeite />} />
            <Route path="/einstellungen/:teil" element={<EinstellungenSeite />} />
          </Routes>
        </div>
      </Suspense>
    </Sicherheitsnetz>
  )
}

/** Seitenleiste + Inhalt + Dock. Eigene Komponente, weil Dock und Zurück-Wischen den Router (aktuelle Seite) brauchen. */
function Rahmen() {
  useZurueckWischen() // vom linken Rand nach rechts wischen = zurück

  return (
    <div className="flex h-full" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
      {/* Nur am PC sichtbar (ab 768 px) */}
      <Seitenleiste />

      {/* Scrollbarer Inhalt. Er endet unter der Statusleiste (paddingTop am Rahmen), sonst verschwimmt der Text beim Scrollen dahinter. Unten genug Abstand für die Leiste (index.css: --dock-abstand). */}
      <main className="h-full min-w-0 flex-1 overflow-y-auto overscroll-contain" style={{ paddingBottom: 'var(--dock-abstand)' }}>
        <Seiten />
      </main>

      {/* Schwebende Leiste unten, nur am Handy */}
      <Dock />

      {/* Suchfenster (Lupe auf Heute, Strg/⌘ K), unsichtbar bis es geöffnet wird */}
      <Suche />
    </div>
  )
}

export default function App() {
  // Garmin und iCloud: beim Öffnen und beim Zurückkehren in die App abgleichen (höchstens alle 5 Minuten)
  useEffect(() => {
    void raeumeEinmalAuf()
    const abgleich = () => {
      if (document.visibilityState !== 'visible') return
      garminAutoAbgleich()
      void icloudAutoAbgleich()
      uhrAutoAbgleich()
    }
    abgleich()
    document.addEventListener('visibilitychange', abgleich)
    window.addEventListener('online', abgleich)
    const uhrAus = beobachteFuerUhr()
    return () => {
      uhrAus()
      document.removeEventListener('visibilitychange', abgleich)
      window.removeEventListener('online', abgleich)
    }
  }, [])

  return (
    // HashRouter: Adressen sehen aus wie "#/fitness". Das funktioniert auf GitHub Pages ohne Zusatz-Einstellungen.
    <HashRouter>
      <Rahmen />
    </HashRouter>
  )
}
