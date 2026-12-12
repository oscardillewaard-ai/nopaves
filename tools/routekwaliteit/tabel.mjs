// Samenvatting van een run van de brede set (draai.mjs): per deel (oefen, controle) de mediane gidsscore,
// fouten, BRouter-terugval, en de slechtste gevallen van de oefenset. Met twee mappen: voor en na naast elkaar,
// met de ratel (docs/ROUTEKWALITEIT-LUS.md, 3.5).
//
//   node tools/routekwaliteit/tabel.mjs <uitmap> [<uitmap-na>] [--trend trend.csv]
import fs from 'node:fs'
import path from 'node:path'

export function lees(map) {
  return fs.readdirSync(map).filter((f) => /^uitslag-\d+\.jsonl$/.test(f))
    .flatMap((f) => fs.readFileSync(path.join(map, f), 'utf8').split('\n').filter(Boolean).map((r) => JSON.parse(r)))
    .sort((a, b) => (a.id < b.id ? -1 : 1))
}

const mediaan = (xs) => {
  const s = xs.filter((x) => x != null).sort((a, b) => a - b)
  if (!s.length) return null
  const m = s.length >> 1
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}
const pct = (x) => (x == null ? '–' : `${Math.round(x * 100)}%`)
const getal = (x, d = 1) => (x == null ? '–' : x.toFixed(d).replace('.', ','))

/** Kerncijfers van een lijst uitslagen. */
export function cijfers(lijst) {
  const ok = lijst.filter((u) => !u.fout)
  return {
    gevallen: lijst.length,
    geenRoute: lijst.length - ok.length,
    score: mediaan(ok.map((u) => u.score)),
    score10: (() => { const s = ok.map((u) => u.score).sort((a, b) => a - b); return s.length ? s[Math.floor(s.length * 0.1)] : null })(),
    natuur: mediaan(ok.map((u) => u.natuur)),
    // ronde 13: over een mountainbikepad (mtb.mjs), alleen ter informatie
    mtb: ok.filter((u) => u.mtbKm > 0.2).length,
    // plekken waar naar onze maatstaf geen goede onverharde route te maken is (natuuraanbod in de buurt < 10%) apart:
    // daar zegt een lage score iets over de plek, niet over de router (keurstapels, 12 dec)
    kansloos: ok.filter((u) => u.aanbod != null && u.aanbod < 0.1).length,
    scoreMetAanbod: mediaan(ok.filter((u) => u.aanbod == null || u.aanbod >= 0.1).map((u) => u.score)),
    inGebied: mediaan(ok.filter((u) => u.soort === 'etappe').map((u) => u.inGebied)),
    natuurGat: mediaan(ok.map((u) => u.natuurGat)),
    groteGaten: ok.filter((u) => u.natuurGat > 0.15).length,
    fouten: ok.filter((u) => u.oordeel === 'fout').length,
    brouter: ok.filter((u) => u.router === 'brouter').length,
    onvolledig: ok.filter((u) => !u.natuurCompleet).length,
  }
}

const RIJEN = [
  ['gevallen', 'Gevallen', (x) => String(x)],
  ['geenRoute', 'Geen route', (x) => String(x)],
  ['score', 'Gidsscore (mediaan)', (x) => getal(x)],
  ['score10', 'Gidsscore (slechtste 10%)', (x) => getal(x)],
  ['scoreMetAanbod', 'Gidsscore (mediaan) waar natuur in de buurt is (aanbod >= 10%)', (x) => getal(x)],
  ['kansloos', 'Plekken met bijna geen natuur in de buurt (aanbod < 10%)', (x) => String(x)],
  ['natuur', 'Natuur (mediaan)', pct],
  ['mtb', 'Gevallen met meer dan 200 m mountainbikepad', (x) => String(x)],
  ['inGebied', 'Etappe door het gebied zelf (mediaan)', pct],
  ['natuurGat', 'Natuurgat: referentie (of aanbod) min route (mediaan)', pct],
  ['groteGaten', 'Gevallen met een natuurgat > 15%', (x) => String(x)],
  ['fouten', 'Gevallen met een fout (kwaliteit.js)', (x) => String(x)],
  ['brouter', 'Via BRouter', (x) => String(x)],
  ['onvolledig', 'Natuurmaat onvolledig (tegel niet geladen)', (x) => String(x)],
]

export function tabel(voor, na = null) {
  // de delen die in de runs voorkomen (de verkenner heeft 'verkennen'); zonder deel: oefen en controle
  const aanwezig = ['oefen', 'controle', 'verkennen'].filter((d) => [...voor, ...(na || [])].some((u) => u.deel === d))
  const delen = aanwezig.length ? aanwezig : ['oefen', 'controle']
  const kop = na ? `| Maat | ${delen.map((d) => `${d} voor | ${d} na`).join(' | ')} |` : `| Maat | ${delen.join(' | ')} | alles |`
  const streep = `|---|${(na ? delen.flatMap(() => ['---:', '---:']) : [...delen, 'alles'].map(() => '---:')).join('|')}|`
  const c = (lijst, d) => cijfers(d ? lijst.filter((u) => u.deel === d) : lijst)
  const regels = RIJEN.map(([k, naam, f]) => (na
    ? `| ${naam} | ${delen.map((d) => `${f(c(voor, d)[k])} | ${f(c(na, d)[k])}`).join(' | ')} |`
    : `| ${naam} | ${[...delen.map((d) => f(c(voor, d)[k])), f(c(voor)[k])].join(' | ')} |`))
  return [kop, streep, ...regels].join('\n')
}

/** De ratel: wat een wijziging nooit mag (3.5). Geeft een lijst overtredingen (leeg = groen). */
export function ratel(voor0, na0) {
  // alleen gevallen die in beide runs zitten: de vaste set groeit (promoveer.mjs), en een nieuw geval is geen
  // achteruitgang
  const inVoor = new Set(voor0.map((u) => u.id))
  const inNa = new Set(na0.map((u) => u.id))
  const voor = voor0.filter((u) => inNa.has(u.id))
  const na = na0.filter((u) => inVoor.has(u.id))
  const uit = []
  for (const d of ['oefen', 'controle']) {
    const a = cijfers(voor.filter((u) => u.deel === d))
    const b = cijfers(na.filter((u) => u.deel === d))
    if (b.score < a.score) uit.push(`${d}: mediane gidsscore ${getal(a.score)} → ${getal(b.score)}`)
    if (b.fouten > a.fouten) uit.push(`${d}: dagen met een fout ${a.fouten} → ${b.fouten}`)
    if (b.geenRoute > a.geenRoute) uit.push(`${d}: geen route ${a.geenRoute} → ${b.geenRoute}`)
    if (b.brouter > a.brouter) uit.push(`${d}: via BRouter ${a.brouter} → ${b.brouter}`)
  }
  return uit
}

/**
 * Hoeveel er te winnen valt: niet alleen een lage score (een polder zonder bos scoort ook laag, en daar kan de
 * router niets aan doen), maar vooral natuur die de route laat liggen, fouten, en BRouter-terugval.
 */
export function prioriteit(u) {
  if (u.fout) return 2
  return (100 - (u.score ?? 50)) / 200 + Math.max(0, u.natuurGat ?? 0) * 1.5 + (u.oordeel === 'fout' ? 0.5 : 0) + (u.router === 'brouter' ? 0.3 : 0)
}

/** De gevallen met de meeste winst, van de oefenset en de verkenner (nooit de controleset: daar kijken we niet naar). */
export function slechtste(lijst, n = 15) {
  return lijst.filter((u) => u.deel !== 'controle').sort((a, b) => prioriteit(b) - prioriteit(a) || (a.id < b.id ? -1 : 1)).slice(0, n)
    .map((u) => `| ${u.id} | ${u.gebiedNaam || u.gebied || '–'} | ${u.soort} | ${u.fout ? 'geen route' : `${getal(u.km)} km`} | ${getal(u.score)} | ${pct(u.natuur)} | ${pct(u.aanbod)} | ${pct(u.verhard)} | ${u.router || '–'} | ${(u.fouten || []).concat(u.waarschuwingen || []).slice(0, 2).join('; ') || u.fout || ''} |`)
}

const isMain = import.meta.url === `file://${process.argv[1]}`
if (isMain) {
  const args = process.argv.slice(2)
  const ti = args.indexOf('--trend')
  const trend = ti >= 0 ? args.splice(ti, 2)[1] : null
  const [a, b] = args
  const voor = lees(a)
  const na = b ? lees(b) : null
  console.log(tabel(voor, na))
  if (na) {
    const r = ratel(voor, na)
    console.log(`\nRatel: ${r.length ? 'ROOD\n- ' + r.join('\n- ') : 'groen'}`)
  }
  console.log('\nMeeste winst (oefenset en verkenner):\n\n| Geval | Gebied | Soort | Lengte | Score | Natuur | Aanbod | Verhard | Router | Melding |\n|---|---|---|---:|---:|---:|---:|---:|---|---|')
  console.log(slechtste(na || voor).join('\n'))
  if (trend) {
    const c = (d) => cijfers((na || voor).filter((u) => u.deel === d))
    const o = c('oefen')
    const k = c('controle')
    if (!fs.existsSync(trend)) fs.writeFileSync(trend, 'datum,set,score_oefen,score_controle,fouten_oefen,fouten_controle,natuur_oefen,brouter,geen_route\n')
    const u = (na || voor)[0]
    fs.appendFileSync(trend, [new Date().toISOString().slice(0, 10), u && u.set, o.score, k.score, o.fouten, k.fouten, o.natuur, o.brouter + k.brouter, o.geenRoute + k.geenRoute].join(',') + '\n')
  }
}
