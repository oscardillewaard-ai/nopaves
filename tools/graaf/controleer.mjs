// Een uitgepakte graaf voor heel NL controleren (haal_release.sh, na het uitpakken van de release-bijlage): het
// manifest (actueel.json) hoort bij deze versie, en elk blok en elk POI-bestand (ook de tegels van een opgedeelde
// laag en poi/stats.json) klopt met de sha256 in het manifest (eerste 16 tekens).
//
//   node tools/graaf/controleer.mjs <doelmap> <versie>
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'

const hash = (pad) => crypto.createHash('sha256').update(fs.readFileSync(pad)).digest('hex').slice(0, 16)

/** Geeft { blokken, poi: {laag: aantal}, fouten: [bestand...] }; gooit bij een verkeerd manifest. */
export function controleer(doel, versie) {
  const m = JSON.parse(fs.readFileSync(path.join(doel, 'actueel.json'), 'utf8'))
  if (m.formaat !== 'NPG1' || m.versie !== versie) throw new Error('verkeerd manifest: ' + m.formaat + ' ' + m.versie)
  const fouten = []
  const kijk = (f) => { if (!fs.existsSync(path.join(doel, f.bestand)) || hash(path.join(doel, f.bestand)) !== f.sha256) fouten.push(f.bestand) }
  for (const b of m.blokken) kijk(b)
  const poi = {}
  for (const [laag, p] of Object.entries(m.poi || {})) {
    kijk(p)
    for (const t of p.indeling?.tegels || []) kijk(t)
    poi[laag] = p.aantal
  }
  if (m.poiStats) kijk(m.poiStats)
  return { blokken: m.blokken.length, stations: (m.stations || []).length, zee: m.blokken.filter((b) => b.zee).length, poi, fouten }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [doel, versie] = process.argv.slice(2)
  const r = controleer(doel, versie)
  for (const f of r.fouten) console.log('hash klopt niet:', f)
  if (r.fouten.length) throw new Error(r.fouten.length + ' bestanden kloppen niet')
  const poi = Object.entries(r.poi).map(([l, n]) => `${l} ${n}`).join(', ')
  console.log(`Graaf ${versie}: ${r.blokken} blokken (${r.zee} zee), ${r.stations} stations${poi ? ', POI: ' + poi : ''}, hashes in orde`)
}
