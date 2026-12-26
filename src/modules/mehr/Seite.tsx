// "Mehr": alle Bereiche, die nicht schon unten in der Leiste stehen, in Gruppen (GRUPPEN in modules/index.ts).
// Import, Backup und das Ein-/Ausblenden der Bereiche stehen in den Einstellungen.
import { Link } from 'react-router-dom'
import { ChevronRight, Settings } from 'lucide-react'
import { GRUPPEN } from '..'
import { WAEHLBARE_SEITEN, useDockTabs, type DockSeite } from '../../core/ui/Dock'
import { useAusgeblendet } from '../../core/einstellungen'
import Seite from '../../core/ui/Seite'

function Kachel({ s }: { s: DockSeite }) {
  return (
    <Link to={s.pfad} className="tippbar flex min-h-[60px] min-w-0 items-center gap-2.5 rounded-3xl bg-karte px-3">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl" style={{ background: s.farbe + '33' }}>
        <s.icon size={20} color={s.farbe} />
      </span>
      <span className="min-w-0 truncate text-[15px] font-medium">{s.name}</span>
    </Link>
  )
}

export default function MehrSeite() {
  const [ausgeblendet] = useAusgeblendet()
  const dock = useDockTabs().map((t) => t.id)
  const uebrig = WAEHLBARE_SEITEN.filter((s) => s.id !== 'heute' && !dock.includes(s.id) && !ausgeblendet.includes(s.id))
  const inGruppe = GRUPPEN.flatMap((g) => g.ids)
  const gruppen = [
    ...GRUPPEN.map((g) => ({ name: g.name, seiten: g.ids.flatMap((id) => uebrig.filter((s) => s.id === id)) })),
    { name: 'Weitere', seiten: uebrig.filter((s) => !inGruppe.includes(s.id)) },
  ].filter((g) => g.seiten.length > 0)

  return (
    <Seite titel="Mehr">
      {gruppen.map((g) => (
        <section key={g.name}>
          <h2 className="mb-2 px-1 text-[13px] font-semibold text-grau">{g.name}</h2>
          <div className="grid grid-cols-2 gap-2.5">
            {g.seiten.map((s) => (
              <Kachel key={s.id} s={s} />
            ))}
          </div>
        </section>
      ))}
      <Link to="/einstellungen" className="tippbar mt-2 flex min-h-[60px] items-center gap-2.5 rounded-3xl bg-karte px-3">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#8e8e93]/20">
          <Settings size={20} color="#8e8e93" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-medium">Einstellungen</span>
          <span className="block truncate text-[12px] text-grau">Import, Backup, Bereiche, Aussehen</span>
        </span>
        <ChevronRight size={18} className="shrink-0 text-grau" />
      </Link>
    </Seite>
  )
}
