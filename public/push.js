// Teil des Service Workers (eingebunden über vite.config.ts): zeigt Mitteilungen vom Life-Worker an.
self.addEventListener('push', (e) => {
  let d = {}
  try {
    d = e.data.json()
  } catch {
    // ohne lesbaren Inhalt: Standardtext
  }
  e.waitUntil(self.registration.showNotification(d.titel || 'Life Dashboard', { body: d.text || '', icon: 'icon-192.png', tag: 'life-timer', data: { pfad: d.pfad || '/' } }))
})

self.addEventListener('notificationclick', (e) => {
  e.notification.close()
  const ziel = new URL(`./#${e.notification.data?.pfad || '/'}`, self.registration.scope).href
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((offen) => {
      const c = offen.find((x) => x.url.startsWith(self.registration.scope))
      return c ? c.focus().then(() => c.navigate(ziel)).catch(() => {}) : self.clients.openWindow(ziel)
    }),
  )
})
