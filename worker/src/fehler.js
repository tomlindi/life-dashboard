/** Fehler mit festem Kürzel: Die App macht daraus einen deutschen Satz (src/core/dienst.ts). */
export class Fehler extends Error {
  constructor(code, status) {
    super(code)
    this.status = status
  }
}
