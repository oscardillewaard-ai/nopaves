// Logo van Paadjes (leidraad docs/MERK-PAADJES.md, hoofdstuk 3): een symbool (één kronkelend paadje, doorgetrokken,
// van onder naar boven) en het woordmerk "paadj.es" in Literata met de punt in de kleur van onverhard.
//   node docs/logo/paadjes/maak-paadjes.mjs          (Playwright; CHROMIUM_PAD of /opt/pw-browsers/chromium)
// Maakt drie varianten (kronkel = gekozen, zon, lijn) met per variant symbool.svg, -donker.svg en -getint.svg, een
// toetsvel (16, 29, 180 px, grijstinten, thuisscherm), en voor de gekozen variant alle iconen in gekozen/.
// Letters als paden via ../bron/woff2.mjs (geen lettertype nodig om het logo te tonen).
import { chromium } from 'playwright'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { laadLettertype } from '../bron/woff2.mjs'

const HIER = path.dirname(fileURLToPath(import.meta.url))
const FONTS = path.resolve(HIER, '../../../public/fonts')
const GEKOZEN = 'kronkel'
// Leidraad: crème op donkergroen; donkere variant groen pad op zwart; woordmerk in Veldboek-inkt met de punt
// in de kleur van onverhard (licht) of frisgroen (donker).
const K = { groen: '#1C3A2A', creme: '#F5F0E0', zwart: '#000000', mint: '#A0E0C0', veen: '#26291F', vlak: '#F7F7F1', papier: '#E9EBE1', onverhard: '#2F7D4A', bos: '#163A28', bosInkt: '#EEF3EA', frisgroen: '#C6E36A', inkt3: '#5C6250' }
const LIT = laadLettertype(path.join(FONTS, 'literata-latin-variable.woff2'))
const b64 = (f) => fs.readFileSync(path.join(FONTS, f)).toString('base64')
const FONTCSS = `@font-face{font-family:Literata;font-weight:200 900;src:url(data:font/woff2;base64,${b64('literata-latin-variable.woff2')})}@font-face{font-family:Karla;font-weight:200 800;src:url(data:font/woff2;base64,${b64('karla-latin-variable.woff2')})}`
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PAD || (fs.existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined) })
const r1 = (x) => Math.round(x * 10) / 10
const svg = (vb, inhoud, titel) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" role="img" aria-labelledby="titel"><title id="titel">${titel}</title>\n${inhoud}\n</svg>\n`

// ------------------------------------------------------------------ het paadje
/** Punt en richting op een kubische Bézier. */
function bez(p, t) {
  const u = 1 - t
  const x = u * u * u * p[0][0] + 3 * u * u * t * p[1][0] + 3 * u * t * t * p[2][0] + t * t * t * p[3][0]
  const y = u * u * u * p[0][1] + 3 * u * u * t * p[1][1] + 3 * u * t * t * p[2][1] + t * t * t * p[3][1]
  const dx = 3 * u * u * (p[1][0] - p[0][0]) + 6 * u * t * (p[2][0] - p[1][0]) + 3 * t * t * (p[3][0] - p[2][0])
  const dy = 3 * u * u * (p[1][1] - p[0][1]) + 6 * u * t * (p[2][1] - p[1][1]) + 3 * t * t * (p[3][1] - p[2][1])
  return { x, y, dx, dy }
}
/**
 * Een paadje dat de verte in kronkelt: een S van onder naar boven, breed vooraan en smal achteraan (perspectief),
 * als gevulde vorm. Onderaan loopt het van het vlak af (de weg naar je toe), bovenaan een rond eind.
 * Middellijn: twee Béziers die glad op elkaar aansluiten. Doorgetrokken: streepjes betekenen "verhard".
 */
function paadje({ breed = 158, smal = 18, schaal = 1, dx = 0, dy = 0 } = {}) {
  const A = [[196, 600], [186, 446], [388, 440], [352, 318]]
  const B = [[352, 318], [326, 228], [150, 252], [196, 128]]
  const punten = []
  const N = 60
  for (let i = 0; i <= N; i++) {
    const t = i / N
    const p = t < 0.5 ? bez(A, t * 2) : bez(B, t * 2 - 1)
    const w = smal + (breed - smal) * (1 - t) ** 1.35
    const len = Math.hypot(p.dx, p.dy) || 1
    punten.push({ x: p.x, y: p.y, nx: -p.dy / len, ny: p.dx / len, w })
  }
  const T = (x, y) => `${r1(256 + (x - 256) * schaal + dx)} ${r1(256 + (y - 256) * schaal + dy)}`
  const links = punten.map((p) => T(p.x + p.nx * p.w / 2, p.y + p.ny * p.w / 2))
  const rechts = punten.map((p) => T(p.x - p.nx * p.w / 2, p.y - p.ny * p.w / 2)).reverse()
  const eind = punten[N]
  const [ex, ey] = T(eind.x, eind.y).split(' ').map(Number)
  return { d: `M${links.join('L')}L${rechts.join('L')}Z`, kop: { cx: ex, cy: ey, r: r1(eind.w / 2 * schaal) } }
}
/** Dezelfde S als lijn van gelijke dikte (variant "lijn"). */
function lijnPad(schaal = 1) {
  const T = (x, y) => `${r1(256 + (x - 256) * schaal)} ${r1(256 + (y - 256) * schaal)}`
  return `M${T(196, 470)}C${T(188, 410)} ${T(380, 410)} ${T(352, 318)}C${T(326, 228)} ${T(150, 252)} ${T(196, 128)}`
}

/** Een symbool (512 × 512) in een kleurstelling: achter = vlak, voor = paadje. maskable: 80% (veilige cirkel). */
function symbool(variant, { achter, voor, extra }, maskable = false) {
  const s = maskable ? 0.8 : 1
  const bg = achter ? `<rect width="512" height="512" fill="${achter}"/>` : ''
  if (variant === 'lijn') {
    return svg('0 0 512 512', `${bg}<path d="${lijnPad(s)}" fill="none" stroke="${voor}" stroke-width="${r1(64 * s)}" stroke-linecap="round" stroke-linejoin="round"/>`, 'Paadjes')
  }
  // maskable: het paadje mag onderaan van het vlak af lopen (de achtergrond loopt door), de rest binnen de cirkel
  const p = paadje({ schaal: s, dy: maskable ? 30 : 0 })
  let inhoud = `${bg}<path d="${p.d}" fill="${voor}"/><circle cx="${p.kop.cx}" cy="${p.kop.cy}" r="${p.kop.r}" fill="${voor}"/>`
  if (variant === 'zon') {
    const c = (v) => r1(256 + (v - 256) * s)
    inhoud += `<circle cx="${c(392)}" cy="${c(132)}" r="${r1(44 * s)}" fill="${extra || voor}"/>`
  }
  return svg('0 0 512 512', inhoud, 'Paadjes')
}
const KLEUREN = {
  gewoon: { achter: K.groen, voor: K.creme },
  donker: { achter: K.zwart, voor: K.mint },
  // iOS getint: alleen het silhouet, wit op doorzichtig; iOS kleurt het zelf
  getint: { achter: null, voor: '#FFFFFF' },
}

// ------------------------------------------------------------------ woordmerk
async function posities(upm, gewicht, tekst) {
  const p = await browser.newPage()
  await p.setContent(`<style>${FONTCSS}</style><span id="t" style="font-family:Literata;font-size:${upm}px;font-weight:${gewicht};font-variation-settings:'wght' ${gewicht};white-space:pre">${tekst}</span>`)
  await p.evaluate(() => document.fonts.ready)
  await p.waitForTimeout(200)
  const xs = await p.evaluate(() => {
    const s = document.getElementById('t'), n = s.firstChild, links = s.getBoundingClientRect().left, r = document.createRange()
    return [...n.textContent].map((_, i) => { r.setStart(n, i); r.setEnd(n, i + 1); return r.getBoundingClientRect().left - links })
  })
  await p.close()
  return xs
}
function grenzen(...ds) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (const d of ds) { const n = d.match(/-?\d+(\.\d+)?/g).map(Number); for (let i = 0; i < n.length; i += 2) { x0 = Math.min(x0, n[i]); x1 = Math.max(x1, n[i]); y0 = Math.min(y0, n[i + 1]); y1 = Math.max(y1, n[i + 1]) } }
  return { x0, y0, x1, y1, b: x1 - x0, h: y1 - y0 }
}
/** "paadj.es" als paden; de punt in de kleur van onverhard (licht) of frisgroen (donker). */
async function woordmerk(donker = false) {
  const tekst = 'paadj.es', gewicht = 700, spatie = -10
  const xs = await posities(LIT.upm, gewicht, tekst)
  const w = [...tekst].map((ch, i) => ({ ch, ...LIT.teken(ch, { wght: gewicht }, 1, xs[i] + i * spatie, 0) }))
  const alles = grenzen(...w.map((c) => c.d))
  const inkt = donker ? K.bosInkt : K.veen, punt = donker ? K.frisgroen : K.onverhard
  const inhoud = `<g fill="${inkt}">${w.filter((c) => c.ch !== '.').map((c) => `<path d="${c.d}"/>`).join('')}</g>
<path d="${w.find((c) => c.ch === '.').d}" fill="${punt}"/>`
  return svg(`${r1(alles.x0 - 20)} ${r1(alles.y0 - 20)} ${r1(alles.b + 40)} ${r1(alles.h + 40)}`, inhoud, 'Paadjes')
}

// ------------------------------------------------------------------ uitvoer
async function png(svgTekst, maat, uit, grijs = false) {
  const p = await browser.newPage({ viewport: { width: maat, height: maat } })
  await p.setContent(`<html><body style="margin:0;background:transparent${grijs ? ';filter:grayscale(1)' : ''}">${svgTekst.replace('<svg ', `<svg width="${maat}" height="${maat}" `)}</body></html>`)
  await p.waitForTimeout(80)
  const buf = await p.screenshot({ path: uit, omitBackground: true })
  await p.close()
  return buf
}
function ico(bufs) {
  const kop = Buffer.alloc(6 + 16 * bufs.length)
  kop.writeUInt16LE(0, 0); kop.writeUInt16LE(1, 2); kop.writeUInt16LE(bufs.length, 4)
  let off = kop.length
  bufs.forEach(([maat, b], i) => {
    const e = 6 + 16 * i
    kop.writeUInt8(maat, e); kop.writeUInt8(maat, e + 1); kop.writeUInt16LE(1, e + 4); kop.writeUInt16LE(32, e + 6); kop.writeUInt32LE(b.length, e + 8); kop.writeUInt32LE(off, e + 12)
    off += b.length
  })
  return Buffer.concat([kop, ...bufs.map(([, b]) => b)])
}
const img = (s) => `data:image/svg+xml;base64,${Buffer.from(s).toString('base64')}`

/** Toetsvel: 16, 29, 180 px (echt gerenderd), in grijstinten, de varianten, en op een thuisscherm tussen andere iconen. */
async function toetsvel(naam, titel, symbolen, woordLicht, woordDonker) {
  const g = symbolen.gewoon
  const echt = async (m, grijs) => `data:image/png;base64,${(await png(g, m, undefined, grijs)).toString('base64')}`
  const p16 = await echt(16), p29 = await echt(29), p16g = await echt(16, true), p29g = await echt(29, true)
  // "andere outdoor-apps" als neutrale vlakken met een eenvoudige vorm (geen echte merken)
  const buur = (kleur, vorm) => `<div style="width:120px;height:120px;border-radius:27px;background:${kleur};display:grid;place-items:center">${vorm}</div>`
  const html = `<style>${FONTCSS} body{margin:0;background:${K.papier};font:500 15px Karla,sans-serif;color:${K.veen}} .rij{display:flex;gap:28px;align-items:flex-end;padding:18px 28px;flex-wrap:wrap} figure{margin:0} figcaption{margin-top:6px;color:${K.inkt3}} .px{image-rendering:pixelated;display:block} h1{font:650 26px Literata,serif;margin:0;padding:22px 28px 0}</style>
  <h1>${titel}</h1>
  <div class="rij">
    <figure><div style="background:${K.vlak};padding:20px 26px;border-radius:6px"><img src="${img(woordLicht)}" style="height:84px;display:block"></div><figcaption>Woordmerk, licht</figcaption></figure>
    <figure><div style="background:${K.bos};padding:20px 26px;border-radius:6px"><img src="${img(woordDonker)}" style="height:84px;display:block"></div><figcaption>Woordmerk, donker</figcaption></figure>
    <figure><div style="background:${K.vlak};padding:10px 14px;border-radius:6px"><img src="${img(woordLicht)}" style="height:26px;display:block"></div><figcaption>26 px, zoals in de app</figcaption></figure>
  </div>
  <div class="rij">
    <figure><img src="${img(g)}" width="180" height="180" style="display:block"><figcaption>180 px</figcaption></figure>
    <figure><img class="px" src="${p29}" width="116" height="116"><figcaption>29 px, 4× vergroot</figcaption></figure>
    <figure><img class="px" src="${p16}" width="64" height="64"><figcaption>16 px, 4× vergroot</figcaption></figure>
    <figure style="display:flex;gap:12px;align-items:flex-end"><img src="${p16}" width="16" height="16"><img src="${p29}" width="29" height="29"><figcaption>echt formaat</figcaption></figure>
    <figure><img src="${img(symbolen.donker)}" width="120" height="120" style="display:block;border-radius:27px"><figcaption>Donker</figcaption></figure>
    <figure><div style="width:120px;height:120px;border-radius:27px;background:linear-gradient(#3a3a3c,#1c1c1e);display:grid;place-items:center"><img src="${img(symbolen.getint)}" width="120" height="120" style="filter:sepia(1) saturate(3) hue-rotate(160deg)"></div><figcaption>Getint (iOS)</figcaption></figure>
    <figure style="filter:grayscale(1)"><img src="${img(g)}" width="120" height="120" style="display:block;border-radius:27px"><figcaption>Grijstinten</figcaption></figure>
    <figure style="filter:grayscale(1);display:flex;gap:8px;align-items:flex-end"><img class="px" src="${p29g}" width="58" height="58"><img class="px" src="${p16g}" width="32" height="32"><figcaption>grijs, 29 en 16 px</figcaption></figure>
  </div>
  <div class="rij" style="background:#5b6f86;padding:26px 28px;gap:26px">
    ${buur('#e8eef2', '<svg width="70" height="70" viewBox="0 0 70 70"><path d="M8 58 30 18l12 20 8-10 12 30Z" fill="#2c6e49"/></svg>')}
    ${buur('#f26b1d', '<svg width="70" height="70" viewBox="0 0 70 70"><circle cx="35" cy="35" r="22" fill="none" stroke="#fff" stroke-width="8"/></svg>')}
    <figure><img src="${img(g)}" width="120" height="120" style="display:block;border-radius:27px"><figcaption style="color:#fff">Paadjes</figcaption></figure>
    ${buur('#1d3b5c', '<svg width="70" height="70" viewBox="0 0 70 70"><path d="M35 8 60 60H10Z" fill="#9fd3ff"/></svg>')}
    ${buur('#ffffff', '<svg width="70" height="70" viewBox="0 0 70 70"><path d="M10 40h50M35 10v50" stroke="#c0392b" stroke-width="8"/></svg>')}
  </div>`
  const p = await browser.newPage({ viewport: { width: 1360, height: 900 } })
  await p.setContent(html)
  await p.evaluate(() => document.fonts.ready)
  await p.waitForTimeout(400)
  const h = await p.evaluate(() => document.body.scrollHeight)
  await p.setViewportSize({ width: 1360, height: h })
  await p.screenshot({ path: path.join(HIER, `toets-${naam}.png`) })
  await p.close()
}

const VARIANTEN = {
  kronkel: 'Kronkel (gekozen): één paadje dat de verte in kronkelt, breed vooraan en smal achteraan',
  zon: 'Zon: hetzelfde paadje met een zon erboven (de ene extra vorm die de leidraad toestaat)',
  lijn: 'Lijn: dezelfde S als lijn van gelijke dikte',
}
const woordLicht = await woordmerk(false), woordDonker = await woordmerk(true)
fs.writeFileSync(path.join(HIER, 'woordmerk.svg'), woordLicht)
fs.writeFileSync(path.join(HIER, 'woordmerk-donker.svg'), woordDonker)
for (const [naam, titel] of Object.entries(VARIANTEN)) {
  const map = path.join(HIER, naam)
  fs.mkdirSync(map, { recursive: true })
  const zonKleur = { gewoon: '#E8B54A', donker: '#E8B54A', getint: '#FFFFFF' }
  const symbolen = Object.fromEntries(Object.entries(KLEUREN).map(([k, c]) => [k, symbool(naam, { ...c, extra: zonKleur[k] })]))
  fs.writeFileSync(path.join(map, 'symbool.svg'), symbolen.gewoon)
  fs.writeFileSync(path.join(map, 'symbool-donker.svg'), symbolen.donker)
  fs.writeFileSync(path.join(map, 'symbool-getint.svg'), symbolen.getint)
  await toetsvel(naam, titel, symbolen, woordLicht, woordDonker)
  console.log('variant', naam)
}

// ------------------------------------------------------------------ iconen van de gekozen variant
{
  const uit = path.join(HIER, 'gekozen')
  fs.mkdirSync(uit, { recursive: true })
  const gewoon = symbool(GEKOZEN, KLEUREN.gewoon)
  const maskable = symbool(GEKOZEN, KLEUREN.gewoon, true)
  fs.writeFileSync(path.join(uit, 'favicon.svg'), gewoon)
  fs.writeFileSync(path.join(uit, 'icon-maskable.svg'), maskable)
  fs.writeFileSync(path.join(uit, 'symbool-donker.svg'), symbool(GEKOZEN, KLEUREN.donker))
  fs.writeFileSync(path.join(uit, 'symbool-getint.svg'), symbool(GEKOZEN, KLEUREN.getint))
  fs.copyFileSync(path.join(HIER, 'woordmerk.svg'), path.join(uit, 'woordmerk.svg'))
  fs.copyFileSync(path.join(HIER, 'woordmerk-donker.svg'), path.join(uit, 'woordmerk-donker.svg'))
  const p16 = await png(gewoon, 16), p32 = await png(gewoon, 32, path.join(uit, 'favicon-32.png')), p48 = await png(gewoon, 48)
  fs.writeFileSync(path.join(uit, 'favicon.ico'), ico([[16, p16], [32, p32], [48, p48]]))
  await png(gewoon, 192, path.join(uit, 'icon-192.png'))
  await png(gewoon, 512, path.join(uit, 'icon-512.png'))
  await png(maskable, 192, path.join(uit, 'icon-maskable-192.png'))
  await png(maskable, 512, path.join(uit, 'icon-maskable-512.png'))
  await png(gewoon, 180, path.join(uit, 'apple-touch-icon.png'))
  const p = await browser.newPage({ viewport: { width: 760, height: 250 } })
  await p.setContent(`<body style="margin:0;background:${K.papier};display:flex;gap:24px;padding:20px;font:14px sans-serif">
    ${[['cirkel (kleinste masker)', '50%'], ['afgerond vierkant', '22%'], ['druppel', '50% 50% 50% 8%'], ['volledig', '0']].map(([t, r]) => `<figure style="margin:0;text-align:center"><img src="${img(maskable)}" width="160" height="160" style="border-radius:${r};display:block"><figcaption>${t}</figcaption></figure>`).join('')}</body>`)
  await p.waitForTimeout(200)
  await p.screenshot({ path: path.join(uit, 'controle-maskable.png') })
  await p.close()
  console.log('iconen', GEKOZEN)
}
await browser.close()
