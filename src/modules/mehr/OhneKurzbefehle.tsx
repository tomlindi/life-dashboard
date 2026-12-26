// Einstellungen → „Kalender & Timer direkt“: Life-Worker verbinden, dann laufen der iCloud-Kalender und die
// Mitteilungen des Fokus-Timers direkt. Anleitung: docs/OHNE-KURZBEFEHLE.md
import { useState } from 'react'
import { Check, Copy, ExternalLink } from 'lucide-react'
import { dienst, neuerCode, pruefeDienstUrl, setzeDienst, useDienst } from '../../core/dienst'
import { ICLOUD_KALENDER, icloudAbgleich, icloudLaeuft, offeneAenderungen, trenneICloud, type ICloudKalender } from '../../core/icloud'
import { kannMitteilungen, schalteMitteilungenAn, schalteMitteilungenAus, testeMitteilung, useMitteilungen } from '../../core/mitteilungen'
import { useEinstellung } from '../../core/einstellungen'
import Aufklapper from '../../core/ui/Aufklapper'
import Karte from '../../core/ui/Karte'
import { Schalter } from '../../core/ui/Formular'

const BLAU = '#0a84ff'
const EINRICHTEN = 'https://deploy.workers.cloudflare.com/?url=https://github.com/tomlindi/life-dashboard/tree/main/worker'
const APPLE = 'https://account.apple.com'

const Link = ({ zu, children }: { zu: string; children: string }) => (
  <a href={zu} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 underline" style={{ color: BLAU }}>
    {children} <ExternalLink size={12} />
  </a>
)

export default function OhneKurzbefehle() {
  const v = useDienst()
  const mitteilungen = useMitteilungen()
  const [kalender] = useEinstellung<ICloudKalender[]>(ICLOUD_KALENDER, [])
  const [url, setUrl] = useState(v?.url ?? '')
  const [code, setCode] = useState(v?.code ?? '')
  const [kopiert, setKopiert] = useState(false)
  const [laeuft, setLaeuft] = useState(false)
  const [meldung, setMeldung] = useState('')

  /** Führt etwas aus und zeigt das Ergebnis bzw. den Fehler an. */
  async function mache(fn: () => Promise<string>) {
    setLaeuft(true)
    setMeldung('')
    try {
      setMeldung(await fn())
    } catch (e) {
      setMeldung('⚠️ ' + (e as Error).message)
    }
    setLaeuft(false)
  }
  const gleicheAb = async () => {
    const n = await icloudAbgleich()
    const problem = dienst()?.letzterFehler
    return problem ? '⚠️ ' + problem : `✅ ${n} Termine aus iCloud geholt.`
  }

  const verbinden = () =>
    mache(async () => {
      const sauber = pruefeDienstUrl(url)
      if (code.trim().length < 20) throw new Error('Der Zugangscode ist zu kurz (mindestens 20 Zeichen).')
      const vorher = dienst()
      setzeDienst({ url: sauber, code: code.trim() })
      setUrl(sauber)
      try {
        return await gleicheAb()
      } catch (e) {
        setzeDienst(vorher) // nur speichern, was funktioniert
        throw e
      }
    })

  async function codeKopieren() {
    const neu = code.trim() || neuerCode()
    setCode(neu)
    await navigator.clipboard?.writeText(neu).catch(() => {})
    setKopiert(true)
    setTimeout(() => setKopiert(false), 2000)
  }

  async function trennen() {
    const offen = await offeneAenderungen()
    if (!confirm(`Verbindung trennen? Deine Termine bleiben in Life.${offen ? ` ${offen} noch nicht gesendete Änderungen gehen verloren.` : ''}`)) return
    await schalteMitteilungenAus().catch(() => {})
    await trenneICloud()
    setUrl('')
    setCode('')
    setMeldung('Getrennt.')
  }

  const feld = 'mb-3 h-12 w-full rounded-2xl bg-karte2 px-3 text-[15px] outline-none placeholder:text-grau'
  const knopf = 'tippbar min-h-12 rounded-2xl text-[15px] font-semibold disabled:opacity-40'
  return (
    <Karte titel="Life-Worker" akzent={BLAU}>
      {v ? (
        <>
          <p className="text-[15px]">Kalender: {kalender.length ? kalender.map((k) => k.name).join(', ') : 'noch nicht abgeglichen'}</p>
          <p className="mb-3 mt-1 text-[13px] text-grau">
            {icloudLaeuft() ? 'Wird abgeglichen …' : v.letzterAbgleich ? `Letzter Abgleich: ${new Date(v.letzterAbgleich).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' })}` : 'Noch kein Abgleich.'}
            {v.letzterFehler && !meldung && <span className="block text-[#ff9f0a]">⚠️ {v.letzterFehler}</span>}
          </p>
          <div className="flex min-h-12 items-center gap-3 border-t border-linie pt-2">
            <span className="flex-1 text-[15px]">Mitteilungen vom Fokus-Timer</span>
            <Schalter
              an={mitteilungen}
              label="Mitteilungen vom Fokus-Timer"
              onClick={() =>
                mache(async () => {
                  if (mitteilungen) {
                    await schalteMitteilungenAus()
                    return 'Mitteilungen sind aus.'
                  }
                  await schalteMitteilungenAn()
                  return '✅ Mitteilungen sind an.'
                })
              }
            />
          </div>
          {!kannMitteilungen() && <p className="text-[13px] text-grau">Mitteilungen gehen nur in der App vom Home-Bildschirm.</p>}
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button onClick={() => mache(gleicheAb)} disabled={laeuft} className={`${knopf} bg-karte2`} style={{ color: BLAU }}>
              {laeuft ? 'Moment …' : 'Jetzt abgleichen'}
            </button>
            <button
              onClick={() => mache(async () => ((await testeMitteilung()).geschickt ? '✅ Test verschickt. Sie sollte gleich ankommen.' : '⚠️ Kein Gerät angemeldet. Schalte die Mitteilungen aus und wieder an.'))}
              disabled={laeuft || !mitteilungen}
              className={`${knopf} bg-karte2`}
            >
              Mitteilung testen
            </button>
          </div>
          <button onClick={trennen} className="tippbar mt-2 min-h-11 text-[14px] text-[#ff453a]">
            Trennen
          </button>
        </>
      ) : (
        <>
          <p className="mb-3 text-[14px] leading-snug text-grau">Termine laufen dann direkt über iCloud und der Fokus-Timer meldet sich auch bei gesperrtem iPhone. Dafür richtest du einmal einen eigenen kostenlosen Cloudflare Worker ein.</p>
          <Aufklapper titel="So richtest du es ein" farbe={BLAU} standardOffen>
            <ol className="mb-4 list-decimal space-y-3 pl-5 text-[14px] leading-snug">
              <li>
                Zugangscode kopieren und kurz sicher ablegen (z. B. in Notizen).
                <button onClick={codeKopieren} className="tippbar mt-1.5 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-karte2 font-semibold" style={{ color: BLAU }}>
                  {kopiert ? <Check size={16} /> : <Copy size={16} />} {kopiert ? 'Kopiert' : 'Code erzeugen und kopieren'}
                </button>
              </li>
              <li>
                Auf <Link zu={APPLE}>account.apple.com</Link> unter „Anmeldung und Sicherheit“ → „App-spezifische Passwörter“ eins erstellen. Nimm nie dein normales Apple-Passwort.
              </li>
              <li>
                <Link zu={EINRICHTEN}>Worker bei Cloudflare anlegen</Link>. Trag dort ein: <b>APP_CODE</b> = der Code, <b>ICLOUD_MAIL</b> = deine Apple-Mail, <b>ICLOUD_PASSWORT</b> = das Passwort aus Schritt 2.
              </li>
              <li>Die Adresse des Workers (https://life-worker….workers.dev) hier eintragen und verbinden.</li>
            </ol>
          </Aufklapper>
          <label className="mb-1.5 block text-[13px] text-grau" htmlFor="dienst-url">
            Adresse des Workers
          </label>
          <input id="dienst-url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://life-worker.name.workers.dev" inputMode="url" autoCapitalize="off" autoCorrect="off" spellCheck={false} className={feld} />
          <label className="mb-1.5 block text-[13px] text-grau" htmlFor="dienst-code">
            Zugangscode
          </label>
          <input id="dienst-code" value={code} onChange={(e) => setCode(e.target.value)} type="password" autoComplete="off" autoCapitalize="off" spellCheck={false} className={feld} />
          <button onClick={verbinden} disabled={laeuft || !url.trim() || !code.trim()} className={`${knopf} w-full text-white`} style={{ background: BLAU }}>
            {laeuft ? 'Verbinde …' : 'Verbinden'}
          </button>
        </>
      )}
      {meldung && <p className="mt-3 text-[14px] leading-snug">{meldung}</p>}
    </Karte>
  )
}
