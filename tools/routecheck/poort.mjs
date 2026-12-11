// Routecheck: harde poort voor tochten met een 'poort' in tochten.json (nu het Brabant-geval uit de routegids).
// Toetst elke dag tegen de criteria van de gids (afstand, natuur, verhard, bebouwing, drukke wegen) en de tocht als
// geheel (gemiddelde natuur, door welke natuurgebieden). Alleen de criteria staan in de repo, niet de route uit de gids.
// Faalt een poort, dan stopt dit script met code 1: dan gaat de PR niet door.
//
//   node tools/routecheck/poort.mjs <uitmap van draai.mjs>
import fs from 'node:fs'
import path from 'node:path'

const map = process.argv[2] || 'routecheck-uit'
const TOCHTEN = JSON.parse(fs.readFileSync(new URL('tochten.json', import.meta.url), 'utf8'))
const pct = (x) => `${Math.round(x * 100)}%`
const km = (x) => x.toFixed(1).replace('.', ',')
let alles = true
for (const def of TOCHTEN.filter((t) => t.poort)) {
  const c = def.poort
  const bestand = path.join(map, `${def.id}.json`)
  if (!fs.existsSync(bestand)) {
    console.log(`${def.id}: geen uitkomst in ${map}`)
    alles = false
    continue
  }
  const t = JSON.parse(fs.readFileSync(bestand, 'utf8'))
  const regels = []
  const toets = (ok, tekst) => { regels.push(`${ok ? 'goed' : 'FOUT'}  ${tekst}`); if (!ok) alles = false; return ok }
  let natuurKm = 0
  let totaalKm = 0
  const gebiedKm = {}
  for (const d of t.dagen) {
    if (!d.route) { toets(false, `dag ${d.dag}: geen route`); continue }
    const r = d.rapport || {}
    const n = d.route.natuur || {}
    const k = d.route.km
    totaalKm += k
    natuurKm += k * (r.natuur ?? 0)
    for (const [g, x] of Object.entries(n.gebiedKm || {})) gebiedKm[g] = (gebiedKm[g] || 0) + x
    const naar = d.naar ? d.naar.naam : ''
    toets(k >= c.km[0] && k <= c.km[1], `dag ${d.dag} (${naar}): ${km(k)} km (${c.km[0]}–${c.km[1]})`)
    toets((r.natuur ?? 0) >= c.natuurMin, `dag ${d.dag}: natuur ${pct(r.natuur ?? 0)} (minstens ${pct(c.natuurMin)})`)
    toets((r.verhard ?? 1) <= c.verhardMax, `dag ${d.dag}: verhard ${pct(r.verhard ?? 1)} (hooguit ${pct(c.verhardMax)})`)
    toets((r.bebouwd ?? 1) <= c.bebouwdMax, `dag ${d.dag}: bebouwd ${pct(r.bebouwd ?? 1)} (hooguit ${pct(c.bebouwdMax)})`)
    toets((r.drukKm ?? 0) <= c.drukMax, `dag ${d.dag}: drukke wegen ${km(r.drukKm ?? 0)} km (hooguit ${c.drukMax})`)
  }
  toets(totaalKm > 0 && natuurKm / totaalKm >= c.natuurGemMin, `hele tocht: natuur ${pct(natuurKm / Math.max(1, totaalKm))} (minstens ${pct(c.natuurGemMin)})`)
  for (const [g, min] of Object.entries(c.doorGebieden || {})) toets((gebiedKm[g] || 0) >= min, `door ${g}: ${km(gebiedKm[g] || 0)} km (minstens ${min})`)
  console.log(`${def.id}: ${def.naam}`)
  for (const r of regels) console.log('  ' + r)
}
console.log(alles ? 'poort: goed' : 'poort: FOUT')
process.exit(alles ? 0 : 1)
