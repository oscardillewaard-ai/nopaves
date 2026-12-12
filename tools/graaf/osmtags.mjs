// Ruwe OpenStreetMap-tags (uit het Geofabrik-extract) terugbrengen tot de tags die de app uit de
// OpenFreeMap-tegels krijgt (OpenMapTiles-schema, zie osmtegels.js highwayVan). Zo is de invoer van
// de indelingslogica (kern.js osmKlasse, kostenfactor, alleenMetKaartje) gelijk aan die van de app,
// en dus ook het oordeel. Gecontroleerd tegen de tegels (graaf-proef stap 2): access alleen "no",
// surface alleen "paved"/"unpaved", foot ongewijzigd, woonstraten als "unclassified".

// OpenMapTiles surface_value()
const VERHARD = new Set(['paved', 'asphalt', 'cobblestone', 'concrete', 'concrete:lanes', 'concrete:plates', 'metal', 'paving_stones', 'sett', 'unhewn_cobblestone', 'wood', 'grade1'])
const ONVERHARD = new Set(['unpaved', 'compacted', 'dirt', 'earth', 'fine_gravel', 'grass', 'grass_paver', 'gravel', 'gravel_turf', 'ground', 'ice', 'mud', 'pebblestone', 'salt', 'sand', 'snow', 'woodchips'])
const DOOR = new Set(['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'service', 'track', 'raceway',
  'motorway_link', 'trunk_link', 'primary_link', 'secondary_link', 'tertiary_link',
  'path', 'footway', 'cycleway', 'bridleway', 'steps', 'pedestrian'])
const MINOR = new Set(['residential', 'living_street', 'unclassified', 'road'])
const SERVICE = new Set(['spur', 'yard', 'siding', 'crossover', 'driveway', 'alley', 'parking_aisle'])

/** {highway, surface, access, foot, service, bridge, tunnel, layer} zoals uit de tegels, plus de kenmerken (KENMERK), of null (geen weg voor ons). */
export function tagsVanOsm(o) {
  if (o.natural === 'beach' && !o.highway) return { natural: 'beach' }
  let h = o.highway
  if (!h || o.area === 'yes') return null
  if (h === 'ferry') return veerTags(o)
  if (MINOR.has(h)) h = 'unclassified'
  else if (h === 'busway') h = 'bus_guideway'
  else if (!DOOR.has(h)) return null // construction, proposed, platform, corridor, elevator, ...
  const t = { highway: h }
  if (o.surface && VERHARD.has(o.surface)) t.surface = 'paved'
  else if (o.surface && ONVERHARD.has(o.surface)) t.surface = 'unpaved'
  if (o.access === 'no' || o.access === 'private') t.access = 'no'
  if (o.foot) t.foot = o.foot
  if (h === 'service' && SERVICE.has(o.service)) t.service = o.service
  if (o.bridge && o.bridge !== 'no') t.bridge = 'yes'
  else if (o.tunnel && o.tunnel !== 'no') t.tunnel = 'yes'
  if (o.layer && o.layer !== '0' && /^-?\d+$/.test(o.layer)) t.layer = String(Number(o.layer))
  // kenmerken voor later (niet in de kaarttegels, en de kosten kijken er niet naar): fiets en MTB, en of de weg in
  // een wandel- of MTB-route ligt (bron_pbf.py leest de route-relaties)
  for (const k of KENMERK) if (o[k]) t[k] = o[k]
  return t
}

const KENMERK = ['bicycle', 'mtb', 'mtb:scale', 'route_hiking_lwn', 'route_hiking_rwn', 'route_hiking_nwn', 'route_hiking_iwn', 'route_mtb']

/**
 * Een veerpont (bron_pbf.py: route=ferry als highway=ferry). Niet in de kaarttegels (de app leest daar alleen
 * wegen), wel in de graaf: highway=ferry (kosten: kern.js VEER_FACTOR), foot, en duur en seizoen voor later
 * (de planner kan ermee rekenen). Openingstijden en naam staan in de POI-laag veerponten (zelfde OSM-id).
 */
function veerTags(o) {
  const t = { highway: 'ferry' }
  if (o.foot) t.foot = o.foot
  if (o.duration) t.duration = o.duration
  if (o.seasonal && o.seasonal !== 'no') t.seasonal = o.seasonal
  return t
}
