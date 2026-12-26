// Nachgebautes iCloud (CalDAV) für Tests: Kalender im Speicher, Antworten im Stil von Apple.
export function macheIcloud({ mail = 'tom@example.com', passwort = 'abcd-efgh-ijkl-mnop' } = {}) {
  const heim = '/123/calendars/'
  const kalender = [
    { pfad: `${heim}privat/`, name: 'Privat', farbe: '#FF2968FF', typ: 'VEVENT', schreiben: true },
    { pfad: `${heim}schule/`, name: 'Schule &amp; Abi', farbe: '#1BADF8FF', typ: 'VEVENT', schreiben: true },
    { pfad: `${heim}team/`, name: 'Team', farbe: '#63DA38FF', typ: 'VEVENT', schreiben: false },
    { pfad: `${heim}todo/`, name: 'Erinnerungen', farbe: '#000000FF', typ: 'VTODO', schreiben: true },
  ]
  const termine = new Map() // Pfad -> { ics, etag }
  let nr = 1
  const anfragen = []
  const xml = (s) => new Response(`<?xml version="1.0"?><multistatus xmlns="DAV:">${s}</multistatus>`, { status: 207, headers: { 'Content-Type': 'text/xml' } })
  return {
    kalender,
    termine,
    anfragen,
    lege: (pfad, ics) => termine.set(pfad, { ics, etag: `"e${nr++}"` }),
    async antworte(request) {
      const url = new URL(request.url)
      anfragen.push(`${request.method} ${url.host}${url.pathname}`)
      if (request.headers.get('Authorization') !== `Basic ${Buffer.from(`${mail}:${passwort}`).toString('base64')}`) return new Response('', { status: 401 })
      const body = await request.text()
      const p = url.pathname
      if (request.method === 'PROPFIND') {
        if (body.includes('current-user-principal')) return xml('<response><href>/</href><propstat><prop><current-user-principal><href>/123/principal/</href></current-user-principal></prop></propstat></response>')
        if (body.includes('calendar-home-set'))
          return xml(`<response><href>/123/principal/</href><propstat><prop><calendar-home-set xmlns="urn:ietf:params:xml:ns:caldav"><href xmlns="DAV:">https://p42-caldav.icloud.com:443${heim}</href></calendar-home-set></prop></propstat></response>`)
        return xml(
          `<response><href>${heim}</href><propstat><prop><resourcetype><collection/></resourcetype></prop></propstat></response>` +
            kalender
              .map((k) => `<response><href>${k.pfad}</href><propstat><prop><displayname>${k.name}</displayname><resourcetype><collection/><calendar xmlns="urn:ietf:params:xml:ns:caldav"/></resourcetype><current-user-privilege-set><privilege><read/></privilege>${k.schreiben ? '<privilege><write/></privilege>' : ''}</current-user-privilege-set><calendar-color xmlns="http://apple.com/ns/ical/">${k.farbe}</calendar-color><supported-calendar-component-set xmlns="urn:ietf:params:xml:ns:caldav"><comp name="${k.typ}"/></supported-calendar-component-set></prop></propstat></response>`)
              .join(''),
        )
      }
      if (request.method === 'REPORT') return xml([...termine].filter(([t]) => t.startsWith(p)).map(([t, v]) => `<response><href>${t}</href><propstat><prop><getetag>${v.etag}</getetag><calendar-data xmlns="urn:ietf:params:xml:ns:caldav"><![CDATA[${v.ics}]]></calendar-data></prop></propstat></response>`).join(''))
      const da = termine.get(p)
      if (request.method === 'GET') return da ? new Response(da.ics, { headers: { ETag: da.etag } }) : new Response('', { status: 404 })
      if (request.method === 'PUT') {
        if (request.headers.get('If-None-Match') === '*' && da) return new Response('', { status: 412 })
        if (request.headers.get('If-Match') && request.headers.get('If-Match') !== da?.etag) return new Response('', { status: 412 })
        if (!kalender.find((k) => p.startsWith(k.pfad))?.schreiben) return new Response('', { status: 403 })
        termine.set(p, { ics: body, etag: `"e${nr++}"` })
        return new Response('', { status: 201 })
      }
      if (request.method === 'DELETE') return new Response(null, { status: termine.delete(p) ? 204 : 404 })
      return new Response('', { status: 405 })
    },
  }
}
