// Herkomst: huttenkaart/public/js/tijd.js en gpx.js@f8ab18c3192cf64dfa6933a6260797fadf3f110c (MIT, zelfde eigenaar).
// Aangepast: tijd in minuten in plaats van uren, km als getal (Etappe.km) in plaats van meters; datums zonder
// Date-tijdzones (JJJJ-MM-DD als tekst, weekdag via UTC), Nederlandse namen in de code zelf (geen Intl nodig, zodat
// Node en elke browser hetzelfde geven); escapen ook van de apostrof.
//
// Opmaak voor de kampeerplanner: getallen, datums en tekst voor HTML en XML. Puur: geen DOM, geen netwerk.

export const MAANDEN = ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december']
export const MAANDEN_KORT = ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec']
export const WEEKDAGEN = ['zondag', 'maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag']
export const WEEKDAGEN_KORT = ['zo', 'ma', 'di', 'wo', 'do', 'vr', 'za']

/** Tekst veilig in HTML of XML (ook in attributen). null en undefined worden een lege tekst. */
export const esc = (s) => String(s ?? '').replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' })[c])

/** 1234.5 → "1.234,5" (Nederlandse notatie, vast aantal decimalen; min-teken − onder nul, bv. −4 m NAP). */
export function nl(getal, decimalen = 0) {
  const t = Math.abs(getal).toFixed(decimalen)
  const [heel, deel] = t.split('.')
  const teken = getal < 0 && Number(t) !== 0 ? '−' : ''
  return `${teken}${heel.replace(/\B(?=(\d{3})+(?!\d))/g, '.')}${deel ? `,${deel}` : ''}`
}

/** 21.43 → "21,4 km" (altijd één decimaal: wandelaars en hardlopers rekenen per 100 m). */
export const kmTekst = (km) => `${nl(km, 1)} km`

/** 245 → "4 u 05 min"; 40 → "40 min". Afgerond op 5 minuten: het is een schatting. */
export function tijdTekst(minuten) {
  const min = Math.round(minuten / 5) * 5
  const u = Math.floor(min / 60)
  const m = min % 60
  if (u === 0) return `${m} min`
  return m === 0 ? `${u} u` : `${u} u ${String(m).padStart(2, '0')} min`
}

export const isSchrikkeljaar = (j) => (j % 4 === 0 && j % 100 !== 0) || j % 400 === 0
export const dagenInMaand = (j, m) => [31, isSchrikkeljaar(j) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1]

/**
 * 'JJJJ-MM-DD' of een Date → { j, m, d }. Een Date telt in de lokale tijd (de kalenderdag die de gebruiker ziet).
 * Gooit een TypeError bij een onleesbare tekst en een RangeError bij een datum die niet bestaat (2027-02-29).
 */
export function leesDatum(datum) {
  if (datum instanceof Date) {
    if (Number.isNaN(datum.getTime())) throw new RangeError('ongeldige Date')
    return { j: datum.getFullYear(), m: datum.getMonth() + 1, d: datum.getDate() }
  }
  const t = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(datum ?? '').trim())
  if (!t) throw new TypeError(`geen datum (JJJJ-MM-DD): ${datum}`)
  const [j, m, d] = [Number(t[1]), Number(t[2]), Number(t[3])]
  if (m < 1 || m > 12 || d < 1 || d > dagenInMaand(j, m)) throw new RangeError(`datum bestaat niet: ${datum}`)
  return { j, m, d }
}

const twee = (n) => String(n).padStart(2, '0')
/** { j, m, d } of Date → 'JJJJ-MM-DD'. */
export function isoDatum(datum) {
  const { j, m, d } = datum instanceof Date ? leesDatum(datum) : datum
  return `${j}-${twee(m)}-${twee(d)}`
}

/** '2028-02-28' + 1 → '2028-02-29'; werkt over maand- en jaargrenzen en met negatieve n. */
export function plusDagen(iso, n) {
  const { j, m, d } = leesDatum(iso)
  const t = new Date(Date.UTC(j, m - 1, d + n))
  return `${t.getUTCFullYear()}-${twee(t.getUTCMonth() + 1)}-${twee(t.getUTCDate())}`
}

/** Aantal dagen van a naar b (b − a), voor 'JJJJ-MM-DD'. */
export function dagenTussen(a, b) {
  const x = leesDatum(a)
  const y = leesDatum(b)
  return Math.round((Date.UTC(y.j, y.m - 1, y.d) - Date.UTC(x.j, x.m - 1, x.d)) / 864e5)
}

export const weekdag = (iso) => { const { j, m, d } = leesDatum(iso); return new Date(Date.UTC(j, m - 1, d)).getUTCDay() }

/** '2027-06-12' → 'zaterdag 12 juni 2027'; kort: 'za 12 jun'; zonderJaar: 'zaterdag 12 juni'. */
export function datumTekst(iso, { kort = false, jaar = !kort } = {}) {
  const { j, m, d } = leesDatum(iso)
  const w = weekdag(iso)
  return kort
    ? `${WEEKDAGEN_KORT[w]} ${d} ${MAANDEN_KORT[m - 1]}${jaar ? ` ${j}` : ''}`
    : `${WEEKDAGEN[w]} ${d} ${MAANDEN[m - 1]}${jaar ? ` ${j}` : ''}`
}

/** Twee datums als bereik: '12 – 14 juni 2027', '30 juni – 2 juli 2027', '30 december 2027 – 2 januari 2028'. */
export function bereikTekst(van, tot) {
  const a = leesDatum(van)
  const b = leesDatum(tot)
  if (a.j !== b.j) return `${a.d} ${MAANDEN[a.m - 1]} ${a.j} – ${b.d} ${MAANDEN[b.m - 1]} ${b.j}`
  if (a.m !== b.m) return `${a.d} ${MAANDEN[a.m - 1]} – ${b.d} ${MAANDEN[b.m - 1]} ${b.j}`
  if (a.d !== b.d) return `${a.d} – ${b.d} ${MAANDEN[b.m - 1]} ${b.j}`
  return `${a.d} ${MAANDEN[a.m - 1]} ${a.j}`
}
