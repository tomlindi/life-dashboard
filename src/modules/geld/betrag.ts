// Geldbeträge lesen, wie man sie auf Deutsch tippt (ohne Datenbank, siehe scripts/test-import).

/** "12,50" · "12.5" · "1.234,50" · "1.000" (Tausenderpunkt) · "12,5 €" -> Zahl, sonst NaN */
export function leseBetrag(s: string): number {
  let t = s.replace(/[\s€]/g, '')
  if (t.includes(',') || /^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '').replace(',', '.')
  return /^\d+(\.\d*)?$|^\.\d+$/.test(t) ? Number(t) : NaN
}
