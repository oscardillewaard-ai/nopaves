// De gekozen tochten uit maak.mjs naar public/tochten/<versie>/ schrijven (docs/TOCHTEN.md, T3): een index om te
// bladeren en per tocht een bestand met de trip (model.js), de slaapplekken en de lijnen per dag.
//
//   node tools/tochten/schrijf.mjs <werkmap van maak.mjs> <versie> [--zonder id,id]
//
// Alleen tochten die door de keuring kwamen staan in <werkmap>/rijen/. Met --zonder vallen tochten af die bij het
// bekijken van de kaartbeelden niet goed bleken (zie docs/TOCHTEN.md, T6).
import fs from 'node:fs'
import path from 'node:path'
import { openOp } from '../../public/kamperen/seizoen.js'
import { laadPlekken } from '../routecheck/plekken.mjs'
import { km, aandeelInGebied } from './gebied.mjs'
import { codeerLijn } from '../../public/tochten/lijn.js'

// De gidsscore van de routekwaliteitslus (tools/routekwaliteit/score.mjs, PR 43): de lus rekent elke tocht wekelijks
// opnieuw en vergelijkt met keuring.gidsscore. Zolang die module er niet is, schrijven we geen gidsscore.
const GIDS = await import('../routekwaliteit/score.mjs').catch(() => null)
if (!GIDS) console.warn('let op: tools/routekwaliteit/score.mjs ontbreekt, dus geen keuring.gidsscore')
/** Zoals tochtScore in tools/routekwaliteit/tochten.mjs: gemiddelde van de dagen, hooguit de slechtste dag plus 15. */
function gidsTocht(t) {
  if (!GIDS) return null
  const s = t.dagen.map((d) => GIDS.gidsscore({ ...d.rapport, natuur: d.route.natuur ? d.route.natuur.natuur : d.rapport.natuur }, { doelKm: t.trip.dagKm }).score).filter((x) => x != null)
  if (!s.length) return null
  const gem = s.reduce((a, b) => a + b, 0) / s.length
  return +Math.min(gem, ...s.map((x) => x + 15)).toFixed(1)
}

const [werk = '/tmp/tochten', versie = 'tlokaal', ...rest] = process.argv.slice(2)
const zonder = new Set(((rest[rest.indexOf('--zonder') + 1] || '') && rest.includes('--zonder') ? rest[rest.indexOf('--zonder') + 1] : '').split(',').filter(Boolean))
const PUBLIC = new URL('../../public/', import.meta.url)
const GEB = JSON.parse(fs.readFileSync(new URL('tochten/gebieden.json', PUBLIC), 'utf8')).gebieden
const MANIFEST = JSON.parse(fs.readFileSync(new URL('graaf-nl/actueel.json', PUBLIC), 'utf8'))
const plekken = new Map(laadPlekken().map((p) => [p.id, p]))
const uitMap = new URL(`tochten/${versie}/`, PUBLIC)
fs.mkdirSync(uitMap, { recursive: true })

const r1 = (x) => Math.round(x * 10) / 10
const r2 = (x) => Math.round(x * 100) / 100

/** Per maand (jan..dec) 'o' open, 'd' dicht of '?' onbekend, voor alle slaapplekken samen (de 15e van de maand). */
function seizoen(ids) {
  let uit = ''
  for (let m = 1; m <= 12; m++) {
    const st = ids.map((id) => openOp(plekken.get(id)?.open || null, `2027-${String(m).padStart(2, '0')}-15`))
    uit += st.includes('dicht') ? 'd' : st.includes('onbekend') ? '?' : 'o'
  }
  return uit
}

/** Aandeel per klasse van één dag, in de volgorde van de strook: onverhard, half, open, gesloten, onbekend. */
function ondergrond(stukken) {
  const volgorde = ['onverhard', 'half', 'open', 'gesloten', 'onbekend']
  const m = [0, 0, 0, 0, 0]
  for (const [van, tot, k] of stukken) { const i = volgorde.indexOf(String(k || 'onbekend').split(' ')[0]); m[i < 0 ? 4 : i] += tot - van }
  const tot = m.reduce((a, b) => a + b, 0) || 1
  return m.map((x) => Math.round((100 * x) / tot))
}

/** Opeenvolgende stukken met dezelfde klasse samen: [[vanM, totM, klasse], ...]. */
function klassen(stukken) {
  const uit = []
  for (const [van, tot, k] of stukken) {
    const l = uit[uit.length - 1]
    if (l && l[2] === k && Math.abs(l[1] - van) < 2) l[1] = tot
    else uit.push([van, tot, k])
  }
  return uit
}

const index = { formaat: 1, versie, graaf: MANIFEST.versie, gemaakt: new Date().toISOString().slice(0, 10), gebieden: [], tochten: [] }
const rijen = fs.readdirSync(path.join(werk, 'rijen')).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(fs.readFileSync(path.join(werk, 'rijen', f), 'utf8')))
for (const t of rijen.sort((a, b) => a.id.localeCompare(b.id))) {
  if (zonder.has(t.id)) continue
  const g = GEB.find((x) => x.id === t.gebied)
  const ids = t.dagen.filter((d) => d.slaapplek).map((d) => d.slaapplek.id)
  const meldingen = (g.meldingen || []).filter((m) => t.dagen.some((d) => aandeelInGebied({ ...g, vlakken: m.vlakken, bbox: bboxVan(m.vlakken) }, d.route.coords) > 0.02)).map((m) => m.tekst)
  const begin = { naam: t.begin.naam, coords: t.begin.coords.map((x) => +x.toFixed(5)), komen: t.begin.komen }
  const eind = t.soort === 'lijn' ? { naam: t.eind.naam, coords: t.eind.coords.map((x) => +x.toFixed(5)), komen: 'ov' } : null
  const kort = {
    id: t.id, gebied: t.gebied, soort: t.soort, nachten: t.nachten,
    km: r1(t.km), dagenKm: t.dagenKm, onverhard: r2(t.zacht), natuur: r2(t.natuur || 0), inPark: r2(t.park), dubbel: r2(t.dubbel),
    begin: { naam: begin.naam, komen: begin.komen }, eind: eind ? { naam: eind.naam } : null,
    seizoen: seizoen(ids), ondergrond: t.dagen.map((d) => ondergrond(d.route.stukken)), waarschuwing: t.keuring.waarschuwing ? t.keuring.waarschuwing.replace(/^dag (\d+): /, 'Dag $1: ') : null,
    meldingen, bestand: `${t.id}.json`,
  }
  const vol = {
    formaat: 1, id: t.id, versie, graaf: MANIFEST.versie, ...kort,
    trip: { ...t.trip, start: { ...t.trip.start, coords: t.trip.start.coords.map((x) => +x.toFixed(5)) }, ...(t.trip.eind ? { eind: { ...t.trip.eind, coords: t.trip.eind.coords.map((x) => +x.toFixed(5)) } } : {}) },
    beginPunt: begin, eindPunt: eind,
    slaapplekken: ids.map((id) => { const p = plekken.get(id); return { id, naam: p.naam, categorie: p.categorie, coords: p.coords.map((x) => +x.toFixed(5)), website: p.website || null, open: p.open || null, natuurkampeerkaart: !!p.natuurkampeerkaart } }),
    dagen: t.dagen.map((d) => ({
      van: d.van.naam, naar: d.naar.naam, km: r1(d.route.km), onverhard: r2(d.route.zacht || 0), natuur: d.route.natuur ? r2(d.route.natuur.natuur) : null,
      gebieden: d.route.natuur ? d.route.natuur.gebieden.slice(0, 3) : [],
      lijn: codeerLijn(d.route.coords), klassen: klassen(d.route.stukken),
      waarschuwingen: (d.rapport.waarschuwingen || []).map((w) => w.tekst),
    })),
    keuring: { datum: index.gemaakt, oordeel: 'goed', score: t.keuring.score, ...(GIDS ? { gidsscore: gidsTocht(t), scoreVersie: GIDS.VERSIE, meetlat: GIDS.MEET_NAAM } : {}) },
  }
  fs.writeFileSync(new URL(kort.bestand, uitMap), JSON.stringify(vol))
  index.tochten.push(kort)
}
for (const g of GEB) {
  const n = index.tochten.filter((t) => t.gebied === g.id).length
  index.gebieden.push({ id: g.id, naam: g.naam, parken: g.parken, provincies: g.provincies, ha: g.ha, bbox: g.bbox, aantal: n })
}
fs.writeFileSync(new URL('index.json', uitMap), JSON.stringify(index))
fs.writeFileSync(new URL('tochten/actueel.json', PUBLIC), JSON.stringify({ versie, index: `${versie}/index.json` }) + '\n')
console.log(`${index.tochten.length} tochten in ${index.gebieden.filter((g) => g.aantal).length} gebieden → public/tochten/${versie}/`)

function bboxVan(vlakken) {
  let [z, w, n, o] = [90, 180, -90, -180]
  for (const v of vlakken) for (const r of v) for (const [la, lo] of r) { z = Math.min(z, la); n = Math.max(n, la); w = Math.min(w, lo); o = Math.max(o, lo) }
  return [z, w, n, o]
}
void km
