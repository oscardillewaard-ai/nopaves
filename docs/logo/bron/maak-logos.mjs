// Drie logovarianten voor Nopav.es (C2): woordmerk.svg (tekst als paden) en beeldmerk.svg per variant, een
// voorbeeldvel per variant, en voor de gekozen variant favicon, PWA- en apple-touch-iconen in docs/logo/gekozen/.
//   node docs/logo/bron/maak-logos.mjs
// Letters: Literata en Karla uit public/fonts, omgezet naar paden met woff2.mjs; de letterposities (met kerning)
// komen uit de browser. Kleuren uit de huisstijl Veldboek (public/tokens.css).
import { chromium } from 'playwright'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { laadLettertype } from './woff2.mjs'

const HIER = path.dirname(fileURLToPath(import.meta.url))
const LOGO = path.resolve(HIER, '..')
const FONTS = path.resolve(HIER, '../../../public/fonts')
const GEKOZEN = 'streep'
const K = { veen: '#26291F', mos: '#3E5A24', heide: '#8E4A73', heideLicht: '#E3A8CB', papier: '#E9EBE1', vlak: '#F7F7F1', zand: '#EADCB8', inkt3: '#5C6250', bos: '#163A28', bosInkt: '#EEF3EA', bosInkt3: '#A5BCA9', frisgroen: '#C6E36A' }
const LIT = laadLettertype(path.join(FONTS, 'literata-latin-variable.woff2'))
const KAR = laadLettertype(path.join(FONTS, 'karla-latin-variable.woff2'))
const b64 = (f) => fs.readFileSync(path.join(FONTS, f)).toString('base64')
const FONTCSS = `@font-face{font-family:Literata;font-weight:200 900;src:url(data:font/woff2;base64,${b64('literata-latin-variable.woff2')})}@font-face{font-family:Karla;font-weight:200 800;src:url(data:font/woff2;base64,${b64('karla-latin-variable.woff2')})}`
const browser = await chromium.launch()

/** x-posities van elk teken (letter-eenheden, met kerning), gemeten in de browser. */
async function posities(familie, upm, gewicht, tekst) {
  const p = await browser.newPage()
  await p.setContent(`<style>${FONTCSS}</style><span id="t" style="font-family:${familie};font-size:${upm}px;font-weight:${gewicht};font-variation-settings:'wght' ${gewicht};white-space:pre">${tekst}</span>`)
  await p.evaluate(() => document.fonts.ready)
  await p.waitForTimeout(200)
  const xs = await p.evaluate(() => {
    const s = document.getElementById('t'), n = s.firstChild, links = s.getBoundingClientRect().left, r = document.createRange()
    return [...n.textContent].map((_, i) => { r.setStart(n, i); r.setEnd(n, i + 1); return r.getBoundingClientRect().left - links })
  })
  await p.close()
  return xs
}
/** Tekst als paden: per teken { ch, d, x, breedte } in letter-eenheden, basislijn y = 0, y omlaag. */
async function woord(f, familie, tekst, gewicht, spatie = 0) {
  const xs = await posities(familie, f.upm, gewicht, tekst)
  return [...tekst].map((ch, i) => { const x = xs[i] + i * spatie; const t = f.teken(ch, { wght: gewicht }, 1, x, 0); return { ch, d: t.d, x, breedte: t.breedte } })
}
/** Grenzen van een of meer paden (uit de getallen in d). */
function grenzen(...ds) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (const d of ds) { const n = d.match(/-?\d+(\.\d+)?/g).map(Number); for (let i = 0; i < n.length; i += 2) { x0 = Math.min(x0, n[i]); x1 = Math.max(x1, n[i]); y0 = Math.min(y0, n[i + 1]); y1 = Math.max(y1, n[i + 1]) } }
  return { x0, y0, x1, y1, b: x1 - x0, h: y1 - y0 }
}
const svg = (vb, inhoud, titel) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" role="img" aria-labelledby="titel"><title id="titel">${titel}</title>\n${inhoud}\n</svg>\n`

// ------------------------------------------------------------------ variant 1: streep
// Het idee van nu, afgemaakt: 'pav' in een zachtere inkt, doorgestreept met een pad (een licht gebogen streep
// met ronde einden) in heide. Beeldmerk: de 'p' van pav, doorgestreept, licht op mos.
async function streep(donker = false) {
  const w = await woord(LIT, 'Literata', 'nopav.es', 700, -12)
  const inkt = donker ? K.bosInkt : K.veen, zacht = donker ? K.bosInkt3 : K.inkt3, streepK = donker ? K.heideLicht : K.heide
  const pav = w.slice(2, 5)
  const gp = grenzen(...pav.map((c) => c.d))
  const xh = grenzen(w[0].d) // de n: x-hoogte
  const y = xh.y0 + xh.h * 0.52, x0 = gp.x0 - 40, x1 = gp.x1 + 40
  const pad = `M${x0} ${y + 34} Q${(x0 + x1) / 2} ${y + 6} ${x1} ${y - 44}`
  const alles = grenzen(...w.map((c) => c.d))
  const vb = `${alles.x0 - 20} ${alles.y0 - 20} ${alles.b + 40} ${alles.h + 40}`
  // de streep ligt in een uitsparing in 'pav' (masker, dus doorzichtig): ook zonder kleurverschil blijft hij los
  // van de letters zichtbaar (heide en inkt-3 zijn even licht, contrast 1,0)
  const inhoud = `<defs><mask id="snee" maskUnits="userSpaceOnUse" x="${alles.x0 - 100}" y="${alles.y0 - 100}" width="${alles.b + 200}" height="${alles.h + 200}"><rect x="${alles.x0 - 100}" y="${alles.y0 - 100}" width="${alles.b + 200}" height="${alles.h + 200}" fill="#fff"/><path d="${pad}" fill="none" stroke="#000" stroke-width="118" stroke-linecap="round"/></mask></defs>
<g fill="${inkt}">${w.filter((_, i) => i < 2 || i > 4).map((c) => `<path d="${c.d}"/>`).join('')}</g>
<g fill="${zacht}" mask="url(#snee)">${pav.map((c) => `<path d="${c.d}"/>`).join('')}</g>
<path d="${pad}" fill="none" stroke="${streepK}" stroke-width="70" stroke-linecap="round"/>`
  return svg(vb, inhoud, 'Nopav.es')
}
async function streepBeeld() {
  const p = LIT.teken('p', { wght: 800 }, 1, 0, 0)
  const g = grenzen(p.d)
  const s = 330 / g.h // de p 330 px hoog
  const tx = 256 - (g.x0 + g.b / 2) * s + 6, ty = 262 - (g.y0 + g.h / 2) * s
  const xTop = ty + g.y0 * s // bovenkant x-hoogte
  const bol = xTop + 0.27 * g.h * s // midden van de bol
  const teken = `<path transform="translate(${tx.toFixed(1)} ${ty.toFixed(1)}) scale(${s.toFixed(4)})" d="${p.d}" fill="${K.vlak}"/>
  <path d="M104 ${bol + 52} Q256 ${bol + 6} 410 ${bol - 58}" fill="none" stroke="${K.mos}" stroke-width="92" stroke-linecap="round"/>
  <path d="M104 ${bol + 52} Q256 ${bol + 6} 410 ${bol - 58}" fill="none" stroke="${K.heideLicht}" stroke-width="46" stroke-linecap="round"/>`
  return { achter: K.mos, teken }
}

// ------------------------------------------------------------------ variant 2: korrel
// 'pav' valt uit elkaar in grind: de letters zijn gevuld met korrels, en een paar korrels zijn eraf gerold.
// Beeldmerk: een zandpad van boven gezien, zoals op de kaart, met korrel.
async function korrel(donker = false) {
  const w = await woord(LIT, 'Literata', 'nopav.es', 700, -12)
  const inkt = donker ? K.bosInkt : K.veen
  const pav = w.slice(2, 5)
  const gp = grenzen(...pav.map((c) => c.d))
  const alles = grenzen(...w.map((c) => c.d))
  // korrels: een onregelmatig raster van stippen, vastgezet (geen toeval) zodat het bestand stabiel blijft
  let stip = ''
  let k = 0
  for (let y = gp.y0 - 10; y < gp.y1 + 10; y += 34) for (let x = gp.x0 - 10; x < gp.x1 + 10; x += 34) {
    k++
    const dx = ((k * 37) % 13) - 6, dy = ((k * 53) % 11) - 5, r = 11 + ((k * 29) % 7)
    stip += `<circle cx="${x + dx}" cy="${y + dy}" r="${r}"/>`
  }
  const los = [[gp.x1 + 34, -10, 14], [gp.x1 + 78, -6, 11], [gp.x1 + 58, -38, 9], [gp.x0 + gp.b * 0.62, 26, 12], [gp.x0 + gp.b * 0.8, 40, 9]]
  const vb = `${alles.x0 - 20} ${alles.y0 - 20} ${alles.b + 40} ${alles.h + 70}`
  const inhoud = `<defs><clipPath id="pav">${pav.map((c) => `<path d="${c.d}"/>`).join('')}</clipPath></defs>
<g fill="${inkt}">${w.filter((_, i) => i < 2 || i > 4).map((c) => `<path d="${c.d}"/>`).join('')}</g>
<g fill="${inkt}" clip-path="url(#pav)">${stip}</g>
<g fill="${inkt}">${los.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('')}</g>`
  return svg(vb, inhoud, 'Nopav.es')
}
function korrelBeeld() {
  const lijn = 'M176 560 C150 430 372 392 334 262 C300 150 196 120 262 -48'
  const korrels = [[190, 470, 10], [228, 430, 8], [262, 398, 11], [306, 360, 8], [318, 300, 10], [300, 240, 8], [282, 192, 11], [246, 150, 8], [244, 96, 10], [250, 40, 8], [214, 512, 9], [330, 330, 7]]
  const teken = `<path d="${lijn}" fill="none" stroke="${K.veen}" stroke-width="150"/>
  <path d="${lijn}" fill="none" stroke="${K.zand}" stroke-width="128"/>
  <g fill="#7A6446">${korrels.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('')}</g>`
  return { achter: K.mos, teken }
}

// ------------------------------------------------------------------ variant 3: lus
// Het rondje vanaf de start: de 'o' van no is een lus met een startpunt (een kraal op de lijn). Karla, 'pav' in een zachtere inkt.
// Beeldmerk: dezelfde lus, groot, met korrel op de lijn.
const LUS = 'M256 112 C356 106 410 178 400 258 C390 340 326 402 246 398 C162 394 106 334 114 254 C122 176 170 116 256 112 Z'
async function lus(donker = false) {
  const w = await woord(KAR, 'Karla', 'nopav.es', 700, -30)
  const inkt = donker ? K.bosInkt : K.veen, zacht = donker ? K.bosInkt3 : K.inkt3, start = donker ? K.frisgroen : K.mos
  const o = w[1]
  const go = grenzen(o.d)
  // dikte van de stok van de o: buiten- min binnenomtrek, gemeten op de middellijn
  const dikte = go.b * 0.2
  const s = (go.b - dikte) / 290, cx = go.x0 + go.b / 2, cy = go.y0 + go.h / 2
  const lusPad = `<path transform="translate(${cx - 256 * s} ${cy - 255 * s}) scale(${s})" d="${LUS}" fill="none" stroke="${inkt}" stroke-width="${dikte / s}" stroke-linejoin="round"/>`
  const sx = cx - 256 * s + 128 * s, sy = cy - 255 * s + 330 * s
  const alles = grenzen(...w.map((c) => c.d))
  const vb = `${alles.x0 - 30} ${alles.y0 - 30} ${alles.b + 60} ${alles.h + 60}`
  const inhoud = `<g fill="${inkt}">${w.filter((_, i) => i === 0 || i > 4).map((c) => `<path d="${c.d}"/>`).join('')}</g>
${lusPad}
<circle cx="${sx}" cy="${sy}" r="${dikte * 0.8}" fill="${start}" stroke="${inkt}" stroke-width="${dikte * 0.3}"/>
<g fill="${zacht}">${w.slice(2, 5).map((c) => `<path d="${c.d}"/>`).join('')}</g>`
  return svg(vb, inhoud, 'Nopav.es')
}
function lusBeeld() {
  const teken = `<path d="${LUS}" fill="none" stroke="${K.vlak}" stroke-width="58" stroke-linejoin="round"/>
  <path d="${LUS}" fill="none" stroke="${K.mos}" stroke-width="12" stroke-linecap="round" pathLength="36" stroke-dasharray="0 1" opacity=".85"/>
  <circle cx="136" cy="338" r="46" fill="${K.veen}" stroke="${K.vlak}" stroke-width="16"/>`
  return { achter: K.mos, teken }
}

/** Beeldmerk als svg: vierkant, volle achtergrond (het platform rondt zelf af). Met schaal < 1 voor maskable. */
function beeldSvg({ achter, teken }, schaal = 1, titel = 'Nopav.es') {
  const t = schaal === 1 ? teken : `<g transform="translate(${256 - 256 * schaal} ${256 - 256 * schaal}) scale(${schaal})">${teken}</g>`
  return svg('0 0 512 512', `<rect width="512" height="512" fill="${achter}"/>\n<clipPath id="vak"><rect width="512" height="512"/></clipPath><g clip-path="url(#vak)">${t}</g>`, titel)
}

async function png(svgTekst, maat, uit) {
  const p = await browser.newPage({ viewport: { width: maat, height: maat } })
  await p.setContent(`<html><body style="margin:0">${svgTekst.replace('<svg ', `<svg width="${maat}" height="${maat}" `)}</body></html>`)
  await p.waitForTimeout(100)
  const buf = await p.screenshot({ path: uit })
  await p.close()
  return buf
}
/** .ico met PNG-plaatjes erin (16, 32, 48). */
function ico(bufs) {
  const kop = Buffer.alloc(6 + 16 * bufs.length)
  kop.writeUInt16LE(0, 0); kop.writeUInt16LE(1, 2); kop.writeUInt16LE(bufs.length, 4)
  let off = kop.length
  bufs.forEach(([maat, b], i) => {
    const e = 6 + 16 * i
    kop.writeUInt8(maat >= 256 ? 0 : maat, e); kop.writeUInt8(maat >= 256 ? 0 : maat, e + 1); kop.writeUInt8(0, e + 2); kop.writeUInt8(0, e + 3)
    kop.writeUInt16LE(1, e + 4); kop.writeUInt16LE(32, e + 6); kop.writeUInt32LE(b.length, e + 8); kop.writeUInt32LE(off, e + 12)
    off += b.length
  })
  return Buffer.concat([kop, ...bufs.map(([, b]) => b)])
}

async function voorbeeldvel(naam, titel, woordLicht, woordDonker, beeld) {
  const b = beeldSvg(beeld)
  const img = (s) => `data:image/svg+xml;base64,${Buffer.from(s).toString('base64')}`
  const maten = [16, 32, 180, 512]
  const html = `<style>${FONTCSS} body{margin:0;background:${K.papier};font:500 15px Karla,sans-serif;color:${K.veen}} .rij{display:flex;gap:28px;align-items:flex-end;padding:20px 28px} figure{margin:0} figcaption{margin-top:6px;color:${K.inkt3}} .vergroot{image-rendering:pixelated} h1{font:650 26px Literata,serif;margin:0;padding:22px 28px 0}</style>
  <h1>${titel}</h1>
  <div class="rij">
    <figure><div style="background:${K.vlak};padding:22px 28px;border-radius:6px"><img src="${img(woordLicht)}" style="height:96px"></div><figcaption>Woordmerk, licht</figcaption></figure>
    <figure><div style="background:${K.bos};padding:22px 28px;border-radius:6px"><img src="${img(woordDonker)}" style="height:96px"></div><figcaption>Woordmerk, donker (Bosgroen)</figcaption></figure>
    <figure><div style="background:${K.vlak};padding:10px 14px;border-radius:6px"><img src="${img(woordLicht)}" style="height:26px"></div><figcaption>Zo groot als in de app (26 px)</figcaption></figure>
  </div>
  <div class="rij">
    ${maten.map((m) => `<figure><img src="${img(b)}" width="${m}" height="${m}" style="display:block"><figcaption>${m} px</figcaption></figure>`).join('')}
    <figure><div style="display:flex;gap:10px;align-items:flex-end">${[16, 32].map((m) => `<img class="vergroot" src="__PNG${m}__" width="${m * 4}" height="${m * 4}" style="display:block">`).join('')}</div><figcaption>16 en 32 px, 4× vergroot (echte pixels)</figcaption></figure>
    <figure><img src="${img(b)}" width="120" height="120" style="display:block;border-radius:27px"><figcaption>Thuisscherm (afgerond)</figcaption></figure>
  </div>`
  // de echte 16- en 32-pixelversies, vergroot, om te zien of het klein nog werkt
  const p16 = await png(b, 16), p32 = await png(b, 32)
  const vol = html.replace('__PNG16__', `data:image/png;base64,${p16.toString('base64')}`).replace('__PNG32__', `data:image/png;base64,${p32.toString('base64')}`)
  const p = await browser.newPage({ viewport: { width: 1480, height: 900 } })
  await p.setContent(vol)
  await p.evaluate(() => document.fonts.ready)
  await p.waitForTimeout(400)
  const hoogte = await p.evaluate(() => document.body.scrollHeight)
  await p.setViewportSize({ width: 1480, height: hoogte + 10 })
  await p.screenshot({ path: path.join(LOGO, `voorbeeld-${naam}.png`) })
  await p.close()
}

const VARIANTEN = {
  streep: { titel: 'Variant 1: streep. "pav" doorgestreept met een pad; beeldmerk: de p, doorgestreept', woord: streep, beeld: streepBeeld },
  korrel: { titel: 'Variant 2: korrel. "pav" valt uit elkaar in grind; beeldmerk: een zandpad van boven', woord: korrel, beeld: korrelBeeld },
  lus: { titel: 'Variant 3: lus. De o is een rondje met een startpunt', woord: lus, beeld: lusBeeld },
}
for (const [naam, v] of Object.entries(VARIANTEN)) {
  const map = path.join(LOGO, naam)
  fs.mkdirSync(map, { recursive: true })
  const licht = await v.woord(false), donker = await v.woord(true), beeld = await v.beeld()
  fs.writeFileSync(path.join(map, 'woordmerk.svg'), licht)
  fs.writeFileSync(path.join(map, 'woordmerk-donker.svg'), donker)
  fs.writeFileSync(path.join(map, 'beeldmerk.svg'), beeldSvg(beeld))
  await voorbeeldvel(naam, v.titel, licht, donker, beeld)
  console.log('variant', naam)
}

// ------------------------------------------------------------------ iconen van de gekozen variant
{
  const uit = path.join(LOGO, 'gekozen')
  fs.mkdirSync(uit, { recursive: true })
  const beeld = await VARIANTEN[GEKOZEN].beeld()
  const gewoon = beeldSvg(beeld)
  const maskable = beeldSvg(beeld, 0.8) // alles binnen de veilige cirkel (r = 40%)
  fs.writeFileSync(path.join(uit, 'favicon.svg'), gewoon)
  fs.writeFileSync(path.join(uit, 'icon-maskable.svg'), maskable)
  fs.copyFileSync(path.join(LOGO, GEKOZEN, 'woordmerk.svg'), path.join(uit, 'woordmerk.svg'))
  fs.copyFileSync(path.join(LOGO, GEKOZEN, 'woordmerk-donker.svg'), path.join(uit, 'woordmerk-donker.svg'))
  const p16 = await png(gewoon, 16), p32 = await png(gewoon, 32, path.join(uit, 'favicon-32.png')), p48 = await png(gewoon, 48)
  fs.writeFileSync(path.join(uit, 'favicon.ico'), ico([[16, p16], [32, p32], [48, p48]]))
  await png(gewoon, 192, path.join(uit, 'icon-192.png'))
  await png(gewoon, 512, path.join(uit, 'icon-512.png'))
  await png(maskable, 192, path.join(uit, 'icon-maskable-192.png'))
  await png(maskable, 512, path.join(uit, 'icon-maskable-512.png'))
  await png(gewoon, 180, path.join(uit, 'apple-touch-icon.png'))
  // controle maskable: het icoon met de kleinste (cirkel) en een afgeronde maskervorm
  const img = (s) => `data:image/svg+xml;base64,${Buffer.from(s).toString('base64')}`
  const p = await browser.newPage({ viewport: { width: 760, height: 250 } })
  await p.setContent(`<body style="margin:0;background:${K.papier};display:flex;gap:24px;padding:20px;font:14px sans-serif">
    ${[['cirkel (kleinste masker)', '50%'], ['afgerond vierkant', '22%'], ['druppel', '50% 50% 50% 8%'], ['volledig', '0']].map(([t, r]) => `<figure style="margin:0;text-align:center"><img src="${img(maskable)}" width="160" height="160" style="border-radius:${r};display:block"><figcaption>${t}</figcaption></figure>`).join('')}</body>`)
  await p.waitForTimeout(200)
  await p.screenshot({ path: path.join(uit, 'controle-maskable.png') })
  await p.close()
  console.log('iconen', GEKOZEN)
}
await browser.close()
