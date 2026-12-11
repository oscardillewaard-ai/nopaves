// Routecheck: voor/na-tabel van twee runs van draai.mjs, als Markdown (voor docs/KAMPEERPLANNER.md, Ronde 2).
//
//   node tools/routecheck/tabel.mjs <map voor> <map na>     (zonder 'voor': alleen de na-kolommen)
import fs from 'node:fs'
import path from 'node:path'

const [voorMap, naMap] = process.argv.slice(2).length === 1 ? [null, process.argv[2]] : process.argv.slice(2)
const lees = (map) => (map && fs.existsSync(map)
  ? Object.fromEntries(fs.readdirSync(map).filter((f) => f.endsWith('.json') && f !== 'samenvatting.json').map((f) => {
    const t = JSON.parse(fs.readFileSync(path.join(map, f), 'utf8'))
    return [t.id, t]
  }))
  : {})
const voor = lees(voorMap)
const na = lees(naMap)
const nl = (x, d = 1) => x.toFixed(d).replace('.', ',')

/** Samenvatting van één tocht: km per dag, oordeel, fouten, uitstulpingen, grootste omweg, verhard, drukke wegen. */
export function samenvatting(t) {
  if (!t) return null
  const R = t.dagen.map((d) => d.rapport).filter(Boolean)
  const km = R.reduce((a, r) => a + r.loopKm, 0)
  return {
    dagen: t.dagen.map((d) => (d.route ? nl(d.route.km) : '–')).join(' / '),
    oordeel: t.oordeel.oordeel,
    fouten: R.reduce((a, r) => a + r.fouten.length, 0),
    uit: R.reduce((a, r) => a + r.uitstulpingen.reduce((s, u) => s + u.lengteM, 0), 0),
    omweg: Math.max(0, ...R.map((r) => r.omwegFactor || 0)),
    verhard: km ? R.reduce((a, r) => a + r.verhard * r.loopKm, 0) / km : 0,
    druk: R.reduce((a, r) => a + r.drukKm, 0),
    natuur: km && R.every((r) => r.natuur != null) ? R.reduce((a, r) => a + r.natuur * r.loopKm, 0) / km : null,
    foutTekst: R.flatMap((r, i) => r.fouten.map((f) => `dag ${i + 1}: ${f.tekst}`)),
  }
}

const isMain = import.meta.url === `file://${process.argv[1]}`
if (isMain) {
  const ids = [...new Set([...Object.keys(na), ...Object.keys(voor)])]
  // natuur die in een oude run ontbreekt: nu uit de lijnen meten (kaarttegels, zelfde maat als de planner)
  const { natuurLangs } = await import('../../public/kamperen/natuur.js')
  const { natuurTegel } = await import('../../public/bronnen.js')
  for (const t of [...Object.values(voor), ...Object.values(na)]) {
    for (const d of t.dagen) if (d.rapport && d.rapport.natuur == null && d.route && d.route.coords) d.rapport.natuur = ((await natuurLangs(d.route.coords, natuurTegel)) || {}).natuur ?? null
  }
  const regels = ['| Tocht | km per dag (voor → na) | Oordeel | Fouten | Heen en weer (m) | Grootste omweg | Verhard | Drukke wegen (km) | Natuur |', '|---|---|---|---|---|---|---|---|---|']
  const pijl = (a, b, f = (x) => x) => (a == null ? f(b) : `${f(a)} → ${f(b)}`)
  for (const id of ids) {
    const v = samenvatting(voor[id])
    const n = samenvatting(na[id])
    if (!n) continue
    regels.push(`| ${id} | ${v ? `${v.dagen} → ` : ''}${n.dagen} | ${pijl(v && v.oordeel, n.oordeel)} | ${pijl(v && v.fouten, n.fouten)} | ${pijl(v && v.uit, n.uit)} | ${pijl(v && v.omweg, n.omweg, (x) => (x ? nl(x, 2) : '–'))} | ${pijl(v && v.verhard, n.verhard, (x) => `${Math.round(100 * x)}%`)} | ${pijl(v && v.druk, n.druk, (x) => nl(x))} | ${pijl(v && v.natuur, n.natuur, (x) => (x == null ? '–' : `${Math.round(100 * x)}%`))} |`)
  }
  const fouten = ids.flatMap((id) => (samenvatting(na[id]) || { foutTekst: [] }).foutTekst.map((t) => `- ${id}, ${t}`))
  console.log(regels.join('\n'))
  if (fouten.length) console.log(`\nFouten na:\n${fouten.join('\n')}`)
}
