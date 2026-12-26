// Web Push: Nachricht verschlüsseln (RFC 8291, aes128gcm) und mit dem eigenen Schlüssel unterschreiben (VAPID, RFC 8292).
const text = new TextEncoder()
const b64 = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const aus64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))
const zusammen = (...teile) => new Uint8Array(teile.flatMap((t) => [...new Uint8Array(t)]))

/** Eigenes Schlüsselpaar. Es entsteht beim ersten Mal im Worker und verlässt ihn nie (nur der öffentliche Teil). */
export async function neuerSchluessel() {
  const paar = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])
  return { oeffentlich: b64(await crypto.subtle.exportKey('raw', paar.publicKey)), privat: await crypto.subtle.exportKey('jwk', paar.privateKey) }
}

async function ausweis(endpoint, schluessel) {
  const teil = (o) => b64(text.encode(JSON.stringify(o)))
  const kopf = `${teil({ typ: 'JWT', alg: 'ES256' })}.${teil({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: 'https://tomlindi.github.io/life-dashboard/' })}`
  const key = await crypto.subtle.importKey('jwk', schluessel.privat, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign'])
  const unterschrift = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, text.encode(kopf))
  return `vapid t=${kopf}.${b64(unterschrift)}, k=${schluessel.oeffentlich}`
}

async function hkdf(geheim, salt, info, laenge) {
  const key = await crypto.subtle.importKey('raw', geheim, 'HKDF', false, ['deriveBits'])
  return crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, key, laenge * 8)
}

export async function verschluessele(nachricht, { p256dh, auth }) {
  const handy = aus64(p256dh)
  const paar = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits'])
  const wir = await crypto.subtle.exportKey('raw', paar.publicKey)
  const handyKey = await crypto.subtle.importKey('raw', handy, { name: 'ECDH', namedCurve: 'P-256' }, false, [])
  const gemeinsam = await crypto.subtle.deriveBits({ name: 'ECDH', public: handyKey }, paar.privateKey, 256)
  const ikm = await hkdf(gemeinsam, aus64(auth), zusammen(text.encode('WebPush: info\0'), handy, wir), 32)
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const cek = await crypto.subtle.importKey('raw', await hkdf(ikm, salt, text.encode('Content-Encoding: aes128gcm\0'), 16), 'AES-GCM', false, ['encrypt'])
  const nonce = await hkdf(ikm, salt, text.encode('Content-Encoding: nonce\0'), 12)
  const inhalt = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, cek, zusammen(text.encode(nachricht), [2]))
  return zusammen(salt, [0, 0, 16, 0], [65], wir, inhalt)
}

/** Schickt eine Mitteilung. Ergebnis: HTTP-Status des Push-Dienstes (404/410 = Gerät abgemeldet). */
export async function sende(abo, nachricht, schluessel) {
  const r = await fetch(abo.endpoint, {
    method: 'POST',
    headers: { Authorization: await ausweis(abo.endpoint, schluessel), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: '1800', Urgency: 'high' },
    body: await verschluessele(JSON.stringify(nachricht), abo.keys),
  })
  await r.body?.cancel()
  return r.status
}
