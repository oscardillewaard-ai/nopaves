// Contrast en kleurenblindheid voor de zes thema's van Paadjes (docs/MERK-PAADJES.md, hoofdstuk 2).
//   node tools/ontwerp/themacontrast.mjs               alle thema's, overzicht in de terminal
//   node tools/ontwerp/themacontrast.mjs --md <bestand> ook een tabel in Markdown (voor docs/PAADJES.md)
//   node tools/ontwerp/themacontrast.mjs --streng      afsluiten met code 1 als iets niet haalt
// Leest de echte tokens: tokens.css (Veldboek en Bos), themas.css (Heide, Duin, Tent, Zon) en de
// kaartkleuren uit kaarttokens.js. Meet volgens WCAG 2.1: tekst >= 4,5:1; lijnen, randen en focus >= 3:1;
// een routelijn haalt het als hij zelf >= 3:1 tegen elk kaartvlak heeft, of zijn rand (casing) dat heeft.
// De rand kiest kiesRand() uit KAART[variant].routeRand, zodat hij ook klopt bij "Kaart donker: altijd".
// Kleurenblindheid: kleinste verschil (CIEDE2000) tussen de vijf klassen, >= 12 (Tent: bewuste uitzondering).
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { contrast, deltaE, simuleer } from './kleurcheck.mjs'
import { KAART, KAARTVLAKKEN, kiesRand } from '../../public/kaarttokens.js'

const hier = path.dirname(fileURLToPath(import.meta.url))
const pub = path.join(hier, '../../public')

/** Alle `--naam: waarde` uit een CSS-blok. */
function variabelen(blok) {
  const uit = {}
  for (const m of blok.matchAll(/--([\w-]+)\s*:\s*([^;]+);/g)) uit[m[1]] = m[2].trim()
  return uit
}
/** Het blok na een selector (eerste `{` tot de bijbehorende `}`), zonder geneste blokken. */
function blokNa(css, selector) {
  const i = css.indexOf(selector)
  if (i < 0) throw new Error(`niet gevonden: ${selector}`)
  const begin = css.indexOf('{', i)
  let diepte = 0
  for (let j = begin; j < css.length; j++) {
    if (css[j] === '{') diepte++
    else if (css[j] === '}' && --diepte === 0) return css.slice(begin + 1, j)
  }
  throw new Error(`blok niet gesloten: ${selector}`)
}

export function leesThemas() {
  const tokens = fs.readFileSync(path.join(pub, 'tokens.css'), 'utf8')
  const themas = fs.readFileSync(path.join(pub, 'themas.css'), 'utf8')
  const basis = variabelen(blokNa(tokens, ':root {'))
  const uit = {
    veldboek: { ...basis },
    bos: { ...basis, ...variabelen(blokNa(tokens, ':root[data-theme="dark"]')) },
  }
  for (const naam of ['heide', 'duin', 'tent', 'zon']) uit[naam] = { ...basis, ...variabelen(blokNa(themas, `:root[data-thema="${naam}"]`)) }
  return uit
}

const KLASSEN = ['onverhard', 'half', 'open', 'gesloten', 'onbekend']
/** Kaartvlakken waar een route overheen loopt (bos, heide, water, bebouwing, en de rest). */
const VLAKKEN = KAARTVLAKKEN
/** Welke kaarten bij een thema kunnen horen ("Kaart donker: automatisch / altijd / nooit"). */
const KAARTEN = { veldboek: ['licht', 'donker'], bos: ['donker', 'licht'], heide: ['licht', 'donker'], duin: ['licht', 'donker'], tent: ['nacht'], zon: ['helder'] }

export function meet(naam, t) {
  const tekst = [
    ['inkt', 'pagina'], ['inkt', 'vlak'], ['inkt', 'vlak-2'], ['inkt', 'knop'],
    ['inkt-2', 'pagina'], ['inkt-2', 'vlak'], ['inkt-2', 'vlak-2'], ['inkt-3', 'pagina'], ['inkt-3', 'vlak'],
    ['balk-tekst', 'balk'], ['balk-tekst-2', 'balk'], ['route-inkt', 'route'], ['accent-tekst', 'accent'],
    ['score-cijfer', 'score-vlak'], ['score-tekst', 'score-vlak'], ['score-laag-tekst', 'score-laag'],
    ['fout-inkt', 'fout-vlak'], ['inkt', 'let-op-vlak'], ['omweg-tekst', 'omweg'],
  ].map(([v, a]) => ({ naam: `${v} op ${a}`, c: contrast(t[v], t[a]), eis: 4.5 }))
  const waarschuwing = t.waarschuwing || t.twijfel
  tekst.push({ naam: 'waarschuwing op pagina', c: contrast(waarschuwing, t.pagina), eis: 4.5 })
  tekst.push({ naam: 'waarschuwing op vlak', c: contrast(waarschuwing, t.vlak), eis: 4.5 })
  const vorm = [
    ['lijn-kleur', 'vlak', 'rand van invoervelden'], ['heide', 'pagina', 'focus en tekenen'], ['heide', 'vlak', 'focus op een vlak'],
    ['route', 'pagina', 'hoofdknop tegen papier'], ['rand', 'pagina', 'scheidingslijn (sier, geen eis)'],
  ].map(([v, a, uitleg]) => ({ naam: `${v} op ${a}: ${uitleg}`, c: contrast(t[v], t[a]), eis: uitleg.includes('geen eis') ? 0 : 3 }))
  const lijnen = []
  for (const kaart of KAARTEN[naam]) {
    const k = KAART[kaart]
    for (const klasse of [...KLASSEN, 'twijfel']) {
      const kleur = t[klasse]
      const rand = kiesRand(kleur, k)
      const tegen = VLAKKEN.map((v) => ({ v, c: contrast(kleur, k[v]) }))
      const randTegen = VLAKKEN.map((v) => ({ v, c: contrast(rand, k[v]) }))
      const slechtst = tegen.reduce((a, b) => (b.c < a.c ? b : a))
      const randSlechtst = randTegen.reduce((a, b) => (b.c < a.c ? b : a))
      lijnen.push({
        kaart, klasse, kleur, randKleur: rand, min: slechtst.c, minVlak: slechtst.v, rand: contrast(kleur, rand), randKaart: randSlechtst.c, randVlak: randSlechtst.v,
        ok: slechtst.c >= 3 || randSlechtst.c >= 3,
      })
    }
  }
  const kl = Object.fromEntries(KLASSEN.map((k) => [k, t[k]]))
  const cvd = {}
  for (const soort of ['normaal', 'deuteranopie', 'protanopie', 'tritanopie']) {
    const kleuren = soort === 'normaal' ? kl : Object.fromEntries(Object.entries(kl).map(([k, v]) => [k, simuleer(v, soort)]))
    let min = { d: Infinity }
    for (let i = 0; i < KLASSEN.length; i++) for (let j = i + 1; j < KLASSEN.length; j++) {
      const d = deltaE(kleuren[KLASSEN[i]], kleuren[KLASSEN[j]])
      if (d < min.d) min = { d, paar: `${KLASSEN[i]}/${KLASSEN[j]}` }
    }
    cvd[soort] = min
  }
  const cvdEis = naam === 'tent' ? 0 : 12
  const fouten = [
    ...tekst.filter((x) => x.c < x.eis).map((x) => `tekst ${x.naam} ${x.c.toFixed(2)}`),
    ...vorm.filter((x) => x.c < x.eis).map((x) => `vorm ${x.naam} ${x.c.toFixed(2)}`),
    ...lijnen.filter((x) => !x.ok).map((x) => `lijn ${x.klasse} op kaart ${x.kaart}: ${x.min.toFixed(2)} (${x.minVlak}), rand ${x.randKaart.toFixed(2)} (${x.randVlak})`),
    ...Object.entries(cvd).filter(([, v]) => v.d < cvdEis).map(([s, v]) => `klassen ${s} ΔE ${v.d.toFixed(1)} (${v.paar})`),
  ]
  return { naam, tekst, vorm, lijnen, cvd, fouten }
}

const f2 = (x) => x.toFixed(2).replace('.', ',')
const f1 = (x) => x.toFixed(1).replace('.', ',')

export function markdown(uitslagen) {
  const r = []
  r.push('| Thema | Tekst (laagste) | Focus | Route onverhard (laagste tegen kaart) | Route verhard | Rand tegen kaart | Lijn tegen rand (onverhard) | ΔE klassen (slechtste simulatie) | Haalt alles |')
  r.push('|---|---|---|---|---|---|---|---|---|')
  for (const u of uitslagen) {
    const tekstMin = u.tekst.reduce((a, b) => (b.c < a.c ? b : a))
    const focus = u.vorm.find((x) => x.naam.startsWith('heide op pagina'))
    const eerste = u.lijnen.filter((l) => l.kaart === u.lijnen[0].kaart)
    const onv = eerste.find((l) => l.klasse === 'onverhard')
    const ges = eerste.find((l) => l.klasse === 'gesloten')
    const cvdMin = Object.entries(u.cvd).filter(([s]) => s !== 'normaal').reduce((a, b) => (b[1].d < a[1].d ? b : a))
    r.push(`| ${u.naam} (kaart ${onv.kaart}) | ${f2(tekstMin.c)} (${tekstMin.naam}) | ${f2(focus.c)} | ${f2(onv.min)} (${onv.minVlak}) | ${f2(ges.min)} (${ges.minVlak}) | ${f2(onv.randKaart)} (${onv.randVlak}) | ${f2(onv.rand)} | ${f1(cvdMin[1].d)} (${cvdMin[0]}) | ${u.fouten.length ? `nee: ${u.fouten.length}` : 'ja'} |`)
  }
  return r.join('\n')
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2)
  const uitslagen = Object.entries(leesThemas()).map(([n, t]) => meet(n, t))
  for (const u of uitslagen) {
    console.log(`\n== ${u.naam}: ${u.fouten.length ? `${u.fouten.length} punt(en)` : 'alles ok'}`)
    for (const x of u.fouten) console.log('   ' + x)
    for (const [s, v] of Object.entries(u.cvd)) console.log(`   ΔE ${s.padEnd(13)} ${f1(v.d).padStart(5)}  ${v.paar}`)
  }
  const md = args.indexOf('--md')
  if (md >= 0) fs.writeFileSync(args[md + 1], markdown(uitslagen) + '\n')
  if (args.includes('--streng') && uitslagen.some((u) => u.fouten.length)) process.exit(1)
}
