// Kampeerplanner: zonsopkomst en zonsondergang, lokaal berekend (geen API). Algoritme van NOAA
// (vereenvoudigde zonnestand, nauwkeurig tot ~1 minuut in Nederland), met de standaard-refractie van
// -0,833° (bovenrand van de zon op de horizon). Framework-vrij, geen DOM.

const rad = (g) => (g * Math.PI) / 180
const gr = (r) => (r * 180) / Math.PI

/** Juliaanse dag van een Date (UTC). */
function juliaans(datum) {
  return datum.getTime() / 86400000 + 2440587.5
}

/**
 * Zonsopkomst en -ondergang op een kalenderdag ('JJJJ-MM-DD' of Date; de dag in Nederlandse tijd telt
 * niet, alleen de datum) op [lat, lon]. Geeft { op: Date, onder: Date } (UTC-momenten), of null-waarden
 * als de zon die dag niet op- of ondergaat.
 */
export function zonOpOnder(dag, [lat, lon], hoek = -0.833) {
  const d = typeof dag === 'string' ? new Date(dag + 'T12:00:00Z') : new Date(Date.UTC(dag.getFullYear(), dag.getMonth(), dag.getDate(), 12))
  // zonne-middag bij benadering, daarna één keer verfijnen
  const n = Math.round(juliaans(d) - 2451545.0 + 0.0008)
  const jStar = n - lon / 360
  const M = (357.5291 + 0.98560028 * jStar) % 360
  const C = 1.9148 * Math.sin(rad(M)) + 0.02 * Math.sin(rad(2 * M)) + 0.0003 * Math.sin(rad(3 * M))
  const lambda = (M + C + 180 + 102.9372) % 360
  const jTransit = 2451545.0 + jStar + 0.0053 * Math.sin(rad(M)) - 0.0069 * Math.sin(rad(2 * lambda))
  const sinDecl = Math.sin(rad(lambda)) * Math.sin(rad(23.4397))
  const cosDecl = Math.cos(Math.asin(sinDecl))
  const cosH = (Math.sin(rad(hoek)) - Math.sin(rad(lat)) * sinDecl) / (Math.cos(rad(lat)) * cosDecl)
  if (cosH > 1 || cosH < -1) return { op: null, onder: null }
  const H = gr(Math.acos(cosH))
  const naarDate = (j) => new Date((j - 2440587.5) * 86400000)
  return { op: naarDate(jTransit - H / 360), onder: naarDate(jTransit + H / 360) }
}

/** Tijd als "21:43" in Nederlandse tijd (zomer- en wintertijd via Intl). */
export function klok(datum, tijdzone = 'Europe/Amsterdam') {
  if (!datum) return '–'
  return datum.toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit', timeZone: tijdzone })
}

/**
 * Een moment op een kalenderdag in Nederlandse tijd: momentOp('2027-06-12', 9, 30) = 9:30 lokale tijd.
 * Nodig om "vertrek 9:30 + 6 uur lopen" te vergelijken met de zonsondergang.
 */
export function momentOp(dag, uur, minuut = 0, tijdzone = 'Europe/Amsterdam') {
  // probeer UTC+1 en UTC+2 en kies de verschuiving die terug de gevraagde klok geeft
  for (const verschil of [1, 2]) {
    const m = new Date(Date.parse(`${dag}T00:00:00Z`) + ((uur - verschil) * 60 + minuut) * 60000)
    const [h, mi] = m.toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: tijdzone }).split(':').map(Number)
    if (h === uur && mi === minuut) return m
  }
  return new Date(Date.parse(`${dag}T00:00:00Z`) + ((uur - 1) * 60 + minuut) * 60000)
}
