// Herkomst: huttenkaart/public/js/profielgrafiek.js@f8ab18c3192cf64dfa6933a6260797fadf3f110c (MIT, zelfde eigenaar).
// Aangepast: schaal voor Nederland (AHN, vaak maar 5–40 m verschil: assen op 5 m in plaats van 50 m en minstens
// 10 m bereik in plaats van 150 m, zoals tekenProfiel() in public/app.js); invoer ook in de Nopav.es-vorm
// { afstand: [m], hoogte: [m] }; ondergrond-stukken (onverhard … onbekend) in plaats van ferrata, en
// nachtgrenzen als markering voor een profiel over de hele tocht. Geen losse kleuren: alleen klassen, de kleuren
// komen uit tokens.css (.profielvlak in styles.css, of de stijl van de reisgids).
//
// Hoogteprofiel als SVG-tekst. Puur: geen DOM.

import { esc, kmTekst, nl } from './opmaak.js'

export const KLASSEN = Object.freeze(['onverhard', 'half', 'open', 'gesloten', 'onbekend'])

/**
 * Zet elke invoer om naar { d: [m], h: [m] } en laat punten zonder hoogte weg (gaten in de AHN).
 * Invoer: { afstand, hoogte } (Nopav.es), [{ d, h }] (Huttenkaart) of [[d, h]].
 */
export function leesProfiel(profiel) {
  const d = []
  const h = []
  const neem = (x, y) => { if (Number.isFinite(x) && Number.isFinite(y)) { d.push(x); h.push(y) } }
  if (Array.isArray(profiel)) for (const p of profiel) neem(Array.isArray(p) ? p[0] : p?.d, Array.isArray(p) ? p[1] : p?.h)
  else if (profiel?.afstand && profiel?.hoogte) profiel.afstand.forEach((x, i) => neem(x, profiel.hoogte[i]))
  return { d, h }
}

/** Een mooie stap (1, 2, 5 × 10^n) voor ongeveer `doel` streepjes over `totaal`. */
export function mooieStap(totaal, doel) {
  const ruw = totaal / doel
  if (!(ruw > 0)) return 1
  const macht = 10 ** Math.floor(Math.log10(ruw))
  return [1, 2, 5, 10].map((f) => f * macht).find((s) => s >= ruw - 1e-9) || 10 * macht
}

/**
 * Profielen van etappes achter elkaar, met een markering op elke nachtgrens ("Nacht 1" …).
 * etappes: [{ hoogte: { afstand, hoogte } | [{d,h}], slaapplek? }] → { profiel: { afstand, hoogte }, markeringen }
 */
export function tochtProfiel(etappes) {
  const afstand = []
  const hoogte = []
  const markeringen = []
  let verschuiving = 0
  etappes.forEach((e, i) => {
    const { d, h } = leesProfiel(e.hoogte)
    if (d.length) {
      const begin = d[0]
      d.forEach((x, k) => { afstand.push(verschuiving + x - begin); hoogte.push(h[k]) })
      verschuiving += d.at(-1) - begin
    } else if (Number.isFinite(e.km)) verschuiving += e.km * 1000 // geen hoogtes: wel de afstand, zodat de grenzen kloppen
    if (i < etappes.length - 1) markeringen.push({ d: verschuiving, label: e.slaapplek ? `Nacht ${i + 1}` : `Dag ${i + 2}` })
  })
  return { profiel: { afstand, hoogte }, markeringen }
}

/**
 * Hoogteprofiel als SVG-tekst.
 * @param profiel     { afstand, hoogte } | [{d,h}] | [[d,h]], afstand en hoogte in meters
 * @param o.breedte   viewBox-breedte (de SVG schaalt mee); o.hoogte viewBox-hoogte
 * @param o.label     begin van de toegankelijke naam
 * @param o.stukken   [{ van, tot, klasse }] in meters langs het profiel: lijn in de kleur van de ondergrond
 * @param o.markeringen [{ d, label }] in meters: verticale streep met tekst (nachtgrens)
 * @param o.klasse    klasse op de <svg> (standaard 'profiel')
 */
export function profielSvg(profiel, { breedte = 340, hoogte = 132, label = 'Hoogteprofiel', stukken = [], markeringen = [], klasse = 'profiel' } = {}) {
  const { d, h } = leesProfiel(profiel)
  if (d.length < 2 || d.at(-1) - d[0] <= 0) return '<p class="leeg">Geen hoogteprofiel beschikbaar.</p>'
  const begin = d[0]
  const totaal = d.at(-1) - begin
  const m = { l: 36, r: 6, t: markeringen.length ? 16 : 8, b: 18 }
  const lo = Math.min(...h)
  const hi = Math.max(...h)
  const span = Math.max(10, hi - lo)
  const yMin = Math.floor((lo - 0.08 * span) / 5) * 5
  const yMax = Math.ceil((lo + 1.08 * span) / 5) * 5
  const sx = (x) => m.l + ((breedte - m.l - m.r) * (x - begin)) / totaal
  const sy = (z) => m.t + ((hoogte - m.t - m.b) * (yMax - z)) / (yMax - yMin)
  const f = (n) => n.toFixed(1)
  // niet meer punten dan pixels: elke n-de, en altijd het laatste
  const stap = Math.max(1, Math.ceil(d.length / ((breedte - m.l) * 1.5)))
  const idx = []
  for (let i = 0; i < d.length; i += stap) idx.push(i)
  if (idx.at(-1) !== d.length - 1) idx.push(d.length - 1)
  const pad = idx.map((i, k) => `${k ? 'L' : 'M'}${f(sx(d[i]))},${f(sy(h[i]))}`).join('')
  const vlak = `${pad}L${f(sx(d.at(-1)))},${f(sy(yMin))}L${f(sx(begin))},${f(sy(yMin))}Z`
  let assen = ''
  const yStap = mooieStap(yMax - yMin, 3)
  for (let z = Math.ceil(yMin / yStap) * yStap; z <= yMax + 1e-9; z += yStap) {
    assen += `<line class="raster" x1="${m.l}" x2="${breedte - m.r}" y1="${f(sy(z))}" y2="${f(sy(z))}"/><text class="as-tekst" x="${m.l - 5}" y="${f(sy(z) + 3.5)}" text-anchor="end">${nl(z)}</text>`
  }
  const kmStap = mooieStap(totaal / 1000, 5)
  for (let k = 0; k <= totaal / 1000 + 1e-9; k += kmStap) {
    assen += `<text class="as-tekst" x="${f(sx(begin + k * 1000))}" y="${hoogte - 4}" text-anchor="middle">${k === 0 ? 0 : nl(k, kmStap < 1 ? 1 : 0)}</text>`
  }
  const stuk = (s) => {
    if (!KLASSEN.includes(s.klasse)) return ''
    const binnen = idx.filter((i) => d[i] - begin >= s.van && d[i] - begin <= s.tot)
    if (binnen.length < 2) return ''
    return `<path class="lijn lijn--${s.klasse}" d="${binnen.map((i, k) => `${k ? 'L' : 'M'}${f(sx(d[i]))},${f(sy(h[i]))}`).join('')}"/>`
  }
  const markering = (x) => {
    if (!(x.d > 0 && x.d < totaal)) return ''
    const px = f(sx(begin + x.d))
    return `<line class="markering" x1="${px}" x2="${px}" y1="${m.t}" y2="${f(sy(yMin))}"/><text class="markering-tekst" x="${px}" y="${m.t - 4}" text-anchor="middle">${esc(x.label)}</text>`
  }
  const naam = `${label}: ${kmTekst(totaal / 1000)}, van ${nl(lo)} tot ${nl(hi)} meter hoogte`
  return `<svg class="${esc(klasse)}" viewBox="0 0 ${breedte} ${hoogte}" role="img" aria-label="${esc(naam)}">
  ${assen}<line class="as" x1="${m.l}" x2="${breedte - m.r}" y1="${f(sy(yMin))}" y2="${f(sy(yMin))}"/>
  <path class="vlak" d="${vlak}"/><path class="lijn" d="${pad}"/>
  ${stukken.map(stuk).join('')}${markeringen.map(markering).join('')}
  <text class="as-tekst" x="${breedte - m.r}" y="${hoogte - 4}" text-anchor="end">km</text>
</svg>`
}

/** Het profielpunt bij een x-positie (0–1), met helling in %: voor een draad onder de muis of vinger. */
export function puntOp(profiel, fractie) {
  const { d, h } = leesProfiel(profiel)
  if (d.length < 2) return null
  const doel = d[0] + Math.min(1, Math.max(0, fractie)) * (d.at(-1) - d[0])
  let lo = 0
  let hi = d.length - 1
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (d[mid] <= doel) lo = mid; else hi = mid }
  const i = Math.abs(d[lo] - doel) <= Math.abs(d[hi] - doel) ? lo : hi
  const a = Math.max(0, i - 2)
  const b = Math.min(d.length - 1, i + 2)
  const helling = d[b] > d[a] ? ((h[b] - h[a]) / (d[b] - d[a])) * 100 : 0
  return { d: d[i], h: h[i], helling }
}
