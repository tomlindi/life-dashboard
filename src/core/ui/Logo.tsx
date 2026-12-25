// Das App-Logo: ein Ring aus vier farbigen Segmenten um einen Punkt (wie das App-Icon).
// Steht in der Seitenleiste am PC und oben auf "Heute" am Handy.
export default function Logo({ groesse = 28 }: { groesse?: number }) {
  return (
    <svg width={groesse} height={groesse} viewBox="0 0 28 28" aria-hidden="true" className="shrink-0">
      <circle cx="14" cy="14" r="11" fill="none" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
      <path d="M14 3a11 11 0 0 1 9.5 5.5" fill="none" stroke="#ff375f" strokeWidth="3" strokeLinecap="round" />
      <path d="M25 14a11 11 0 0 1-5.5 9.5" fill="none" stroke="#ff9f0a" strokeWidth="3" strokeLinecap="round" />
      <path d="M14 25a11 11 0 0 1-9.5-5.5" fill="none" stroke="#30d158" strokeWidth="3" strokeLinecap="round" />
      <path d="M3 14a11 11 0 0 1 5.5-9.5" fill="none" stroke="#0a84ff" strokeWidth="3" strokeLinecap="round" />
      <circle cx="14" cy="14" r="3" fill="currentColor" />
    </svg>
  )
}

/** Logo mit Schriftzug, z. B. oben in der Seitenleiste. */
export function LogoZeile({ groesse = 28, klasse = 'text-[17px]' }: { groesse?: number; klasse?: string }) {
  return (
    <span className="flex items-center gap-2.5">
      <Logo groesse={groesse} />
      <span className={`font-bold ${klasse}`}>Life Dashboard</span>
    </span>
  )
}
