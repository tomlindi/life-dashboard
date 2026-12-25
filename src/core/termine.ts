// Termine speichern und löschen, egal auf welchem Weg sie zu Apple kommen:
// direkt über den Life-Worker (core/icloud.ts) oder, wenn der nicht verbunden ist, über den Kurzbefehl (core/apple.ts).
import type { Termin } from './db'
import * as kurzbefehl from './apple'
import { icloudAn, loescheICloudTermin, speichereICloudTermin } from './icloud'

export const speichereTermin = async (neu: Omit<Termin, 'id' | 'quelle'>, alt?: Termin) => ((await icloudAn()) ? speichereICloudTermin(neu, alt) : kurzbefehl.speichereTermin(neu, alt))
export const loescheTermin = async (t: Termin) => ((await icloudAn()) ? loescheICloudTermin(t) : kurzbefehl.loescheTermin(t))
