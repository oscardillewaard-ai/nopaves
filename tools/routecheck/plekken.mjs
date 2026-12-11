// Slaapplekken laden in Node zoals de kampeerplanner dat in de browser doet (ui.js laadData): de eigen dataset
// plus de OSM-campings uit de POI-laag van de graaf van heel NL, met het dichtstbijzijnde station.
import fs from 'node:fs'
import * as S from '../../public/kamperen/slaapplekken.js'

const PUBLIC = new URL('../../public/', import.meta.url)

export function laadPlekken() {
  const ds = JSON.parse(fs.readFileSync(new URL('data/kampeerplekken.geojson', PUBLIC), 'utf8'))
  let lijst = ds.features.map(S.uitDataset)
  const m = JSON.parse(fs.readFileSync(new URL('graaf-nl/actueel.json', PUBLIC), 'utf8'))
  const map = new URL('graaf-nl/', PUBLIC)
  const p = m.poi && m.poi.campings
  if (p) {
    const kop = JSON.parse(fs.readFileSync(new URL(p.bestand, map), 'utf8'))
    let laag = kop
    const indeling = p.indeling || kop.indeling
    if (indeling) {
      const items = indeling.tegels.flatMap((t) => JSON.parse(fs.readFileSync(new URL(t.bestand, map), 'utf8')).items)
      laag = { ...kop, indeling: undefined, items }
    }
    lijst = S.voegSamen(lijst, S.uitOsmLaag(laag))
  }
  const stations = m.stations.filter((s) => s.trein !== false)
  return S.metStations(lijst, stations)
}

/** Een station uit het manifest op naam (exact). */
export function station(naam) {
  const m = JSON.parse(fs.readFileSync(new URL('graaf-nl/actueel.json', PUBLIC), 'utf8'))
  const s = m.stations.find((x) => x.naam === naam)
  if (!s) throw new Error(`station ${naam} niet gevonden`)
  return { naam: s.naam, coords: [s.lat, s.lon] }
}
