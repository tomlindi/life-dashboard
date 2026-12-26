// Der gemeinsame Antrieb für Bewegungen: eine Feder wie bei iOS (schnell los, weich ankommen) und
// Übergänge zwischen zwei Ansichten. Ringe, Balken und Zahlen laufen weiter über fuellen.ts.
// Wer unter iOS "Bewegung reduzieren" einschaltet, bekommt überall den direkten Wechsel.
import { useLayoutEffect, type RefObject } from 'react'
import { flushSync } from 'react-dom'

export const ruhig = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Stand einer Feder zur Zeit t (Sekunden), 0 = Start, 1 = Ziel. daempfung 1 = kein Überschwingen. */
export function federStand(t: number, antwort: number, daempfung: number) {
  const w = (2 * Math.PI) / antwort
  if (daempfung >= 1) return 1 - (1 + w * t) * Math.exp(-w * t)
  const wd = w * Math.sqrt(1 - daempfung ** 2)
  return 1 - Math.exp(-daempfung * w * t) * (Math.cos(wd * t) + ((daempfung * w) / wd) * Math.sin(wd * t))
}

/** Feder als Zeitkurve für animate(). Ältere Browser ohne linear() bekommen eine ähnliche Kurve. */
export function feder(antwort = 0.38, daempfung = 1): { duration: number; easing: string } {
  const dauer = antwort * (daempfung >= 1 ? 1.45 : 1.7)
  if (!CSS.supports('transition-timing-function', 'linear(0, 1)')) return { duration: dauer * 1000, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
  const n = 40
  const punkte = Array.from({ length: n + 1 }, (_, i) => (i === n ? 1 : federStand((i / n) * dauer, antwort, daempfung)).toFixed(4))
  return { duration: dauer * 1000, easing: `linear(${punkte.join(',')})` }
}

/** Bewegt ein Element. Ohne Animation (reduzierte Bewegung) passiert nichts, der Endzustand gilt sofort. */
export function bewege(el: Element | null | undefined, bilder: Keyframe[], wie: KeyframeAnimationOptions = feder()) {
  return el && !ruhig() ? el.animate(bilder, wie) : null
}

// ---------- Fenster, die weich verschwinden ----------

/**
 * Lässt ein Fenster beim Schließen noch hinausfahren. React nimmt es sofort aus der Seite, hier kommt genau dieses
 * Element (mit Eingaben und Scrollstand) für die Dauer der Animation zurück, ohne noch antippbar zu sein.
 */
export function useAbgang(huelle: RefObject<HTMLElement | null>, blatt: RefObject<HTMLElement | null>, art: 'blatt' | 'fenster') {
  useLayoutEffect(() => {
    const [h, b] = [huelle.current, blatt.current]
    return () => {
      if (!h || !b || ruhig()) return
      const oben = b.scrollTop
      const von = getComputedStyle(b).transform
      const grund = getComputedStyle(h).backgroundColor
      queueMicrotask(() => {
        if (h.isConnected) return // nur neu gezeichnet, nicht geschlossen
        h.removeAttribute('data-fenster')
        h.setAttribute('data-abgang', '')
        h.inert = true
        document.body.append(h)
        b.scrollTop = oben
        const unten = art === 'blatt' && innerWidth < 768
        const wie = { ...feder(unten ? 0.34 : 0.26), fill: 'forwards' as const }
        h.animate([{ backgroundColor: grund }, { backgroundColor: 'transparent' }], wie)
        const a = b.animate(
          unten
            ? [{ transform: von }, { transform: 'translateY(105%)' }]
            : [
                { transform: 'none', opacity: 1 },
                { transform: 'scale(0.96)', opacity: 0 },
              ],
          wie,
        )
        a.onfinish = a.oncancel = () => h.remove()
      })
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps -- nur beim Schließen
}

/** Ein Fenster mit dem Finger nach unten wegziehen. Greift nur, wenn der Inhalt ganz oben steht. */
export function useWegziehen(huelle: RefObject<HTMLElement | null>, blatt: RefObject<HTMLElement | null>, onZu: RefObject<() => void>) {
  useLayoutEffect(() => {
    const [h, b] = [huelle.current, blatt.current]
    if (!h || !b) return
    let start: { x: number; y: number; zeit: number } | null = null
    let zieht = false
    let dy = 0
    const setze = (y: number) => {
      b.style.transform = y ? `translateY(${y}px)` : ''
      h.style.backgroundColor = y ? `rgb(0 0 0 / ${0.6 * Math.max(0, 1 - y / b.offsetHeight)})` : ''
    }
    const beginn = (e: TouchEvent) => {
      const t = e.touches[0]
      const frei = e.touches.length === 1 && innerWidth < 768 && b.scrollTop <= 0 && !(e.target as Element).closest('textarea, input[type=range]')
      start = frei ? { x: t.clientX, y: t.clientY, zeit: e.timeStamp } : null
      zieht = false
      dy = 0
    }
    const bewegung = (e: TouchEvent) => {
      if (!start) return
      const t = e.touches[0]
      const [x, y] = [t.clientX - start.x, t.clientY - start.y]
      if (!zieht) {
        if (Math.hypot(x, y) < 6) return
        if (y <= 0 || Math.abs(x) > y) return void (start = null) // scrollen oder seitlich
        zieht = true
        start = { x: t.clientX, y: t.clientY, zeit: e.timeStamp }
        b.style.animation = 'none'
      }
      e.preventDefault()
      dy = Math.max(0, t.clientY - start.y)
      setze(dy)
    }
    const ende = (e: TouchEvent) => {
      if (!start || !zieht) return
      const schwung = dy / Math.max(1, e.timeStamp - start.zeit) // px pro ms
      start = null
      const zurueck = () => {
        const von = b.style.transform
        setze(0)
        bewege(b, [{ transform: von }, { transform: 'none' }], feder(0.36, 0.86))
      }
      if (e.type === 'touchend' && (dy > b.offsetHeight * 0.3 || (schwung > 0.5 && dy > 30))) {
        onZu.current()
        // Bleibt es doch offen, wieder hoch
        setTimeout(() => b.isConnected && !h.hasAttribute('data-abgang') && zurueck(), 60)
      } else zurueck()
    }
    b.addEventListener('touchstart', beginn, { passive: true })
    b.addEventListener('touchmove', bewegung, { passive: false })
    b.addEventListener('touchend', ende)
    b.addEventListener('touchcancel', ende)
    return () => {
      b.removeEventListener('touchstart', beginn)
      b.removeEventListener('touchmove', bewegung)
      b.removeEventListener('touchend', ende)
      b.removeEventListener('touchcancel', ende)
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
}

// ---------- Übergang zwischen zwei Ansichten ----------

type Namen = [Element | null | undefined, string][]

/**
 * Wechselt die Ansicht mit einem fließenden Übergang: Elemente mit gleichem Namen vorher und nachher wandern an ihren neuen Platz.
 * `namen` wird zweimal gefragt (vor und nach dem Wechsel), `los` startet danach eigene Animationen auf den Aufnahmen.
 */
export function uebergang(wechsel: () => void, namen: () => Namen, los?: (bild: (seite: 'old' | 'new', name: string, bilder: Keyframe[], wie?: KeyframeAnimationOptions) => void) => void) {
  if (!document.startViewTransition || ruhig()) return void flushSync(wechsel)
  let gesetzt: Namen = []
  const setze = () => {
    gesetzt = namen().filter(([el]) => el)
    for (const [el, name] of gesetzt) (el as HTMLElement).style.viewTransitionName = name
  }
  const loese = () => gesetzt.forEach(([el]) => ((el as HTMLElement).style.viewTransitionName = ''))
  setze()
  const v = document.startViewTransition(() => {
    loese()
    flushSync(wechsel)
    setze()
  })
  v.ready
    .then(() => los?.((seite, name, bilder, wie = feder(0.42)) => void document.documentElement.animate(bilder, { fill: 'both', ...wie, pseudoElement: `::view-transition-${seite}(${name})` })))
    .catch(() => {}) // übersprungen (z. B. App im Hintergrund): die neue Ansicht steht trotzdem
  void v.finished.finally(loese)
}
