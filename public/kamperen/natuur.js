// Ronde 2 (R5): de natuurmaat. Hoeveel van een route loopt door natuur? De routegids die Oscar als leidraad gaf
// vraagt zoveel mogelijk natuur en zo weinig mogelijk bewoonde wereld; de graaf weet dat niet (alleen wegsoort en
// ondergrond), de kaarttegels wel: natuurgebieden (laag park: nationaal park, natuurreservaat, beschermd gebied)
// en landbedekking (bos, heide, duin, moeras). Puur rekenwerk; de tegels haalt de aanroeper (bronnen.js
// natuurTegel), zodat dit ook in Node en in tests werkt.

import * as Geo from './geo.js'

export const NATUUR_ZOOM = 12 // ~6 km per tegel in Nederland; genoeg detail voor bos en heide, weinig tegels per dag
const STAP_M = 50
// Welke natuurgebieden tellen als natuur. Niet 'national_park': de nieuwe nationale parken (zoals Van Gogh) omvatten
// ook boerenland en dorpen; daar telt alleen het bos, de heide of het natuurreservaat erbinnen. Ook niet de
// landgoederen van de Natuurschoonwet: daar telt het bos (landbedekking).
export const NATUURGEBIED = new Set(['nature_reserve', 'protected_area', 'wildlife_refuge'])
// De ruime maat (routekwaliteitslus): ook Natura 2000, het Natuurnetwerk, nationale parken en 'conservation' tellen,
// maar een gebied alleen waar geen boerenland, gewoon gras of bebouwing ligt. Zo telt open duin zonder eigen
// landbedekking in de tegels (Noordhollands Duinreservaat) mee, en een Vogelrichtlijngebied over weilanden niet.
export const RUIM_GEBIED = new Set([...NATUURGEBIED, 'Natura 2000-gebied', 'Natura 2000', 'conservation', 'national_park', 'Natuurnetwerk Nederland', 'Natuurnetwerk Nederland (NNN)'])
// Wijken (place=suburb, neighbourhood, quarter): de kaarttegels geven die als landuse, maar het is een naam voor een
// stuk gemeente, geen bebouwing. Rond Arnhem ligt zo half de zuidelijke Veluwe "in een wijk" (ronde 9: een etappe door
// bos en heide telde 53% bebouwd). Woonwijken zelf hebben hun eigen landuse=residential. De meetlat en het rapport
// (natuurLangs) tellen ze daarom niet mee. Het raster van de router en de planner (natuurRaster) wel, standaard: zonder
// werden de rondjes op de nieuwe plekken niet beter (59,2 → 59,1, meer drukke weg), de wijk werkt daar als een ruwe
// maat voor "dicht bij het dorp". wijken: true / false zet het om.
export const WIJK = new Set(['suburb', 'neighbourhood', 'quarter'])
const isBebouwd = (v, wijken) => v.type === 'bebouwd' && (wijken || !WIJK.has(v.klasse))

/** Tegel (x, y) op zoom z van een punt. */
export function tegel([lat, lon], z = NATUUR_ZOOM) {
  const n = 2 ** z
  const r = (lat * Math.PI) / 180
  return [Math.floor(((lon + 180) / 360) * n), Math.floor(((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n)]
}

/** Punten om de STAP_M meter langs een lijn [[lat, lon], ...]. */
export function monsters(coords, stap = STAP_M) {
  if (!coords || coords.length < 2) return coords ? coords.slice() : []
  const uit = [coords[0]]
  let rest = stap
  for (let i = 1; i < coords.length; i++) {
    const a = coords[i - 1]
    const b = coords[i]
    const d = Geo.afstand(a, b)
    let pos = rest
    while (pos <= d) {
      const f = pos / d
      uit.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f])
      pos += stap
    }
    rest = pos - d
  }
  return uit
}

/** Even-oneven over alle ringen van een vlak (buitenrand en gaten): ligt het punt erin? ringen: [[{lat, lon}]] */
export function inVlak([lat, lon], ringen) {
  let binnen = false
  for (const ring of ringen) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const a = ring[i]
      const b = ring[j]
      if ((a.lat > lat) !== (b.lat > lat) && lon < ((b.lon - a.lon) * (lat - a.lat)) / (b.lat - a.lat) + a.lon) binnen = !binnen
    }
  }
  return binnen
}

const omhulling = (ringen) => {
  let z = 90, w = 180, n = -90, o = -180
  for (const r of ringen) for (const p of r) { if (p.lat < z) z = p.lat; if (p.lat > n) n = p.lat; if (p.lon < w) w = p.lon; if (p.lon > o) o = p.lon }
  return [z, w, n, o]
}

/**
 * De natuurmaat van een route: { natuur, park, bebouwd, compleet, gebieden }.
 *  - natuur: deel van de route (0..1) in een natuurgebied of in bos, heide, duin of moeras
 *  - park: deel in een natuurgebied (natuurreservaat, beschermd gebied; zie NATUURGEBIED)
 *  - bebouwd: deel in een woonwijk of op een bedrijventerrein (laag landuse), buiten de natuur
 *  - compleet: false als een tegel niet te laden was
 *  - gebieden: namen van de natuurgebieden waar de route door gaat, langste eerst; gebiedKm: km per gebied
 * @param {(z: number, x: number, y: number) => Promise<Array|null>} haalTegel
 */
export async function natuurLangs(coords, haalTegel, { zoom = NATUUR_ZOOM, ruim = false, wijken = false } = {}) {
  const pts = monsters(coords)
  if (!pts.length) return null
  const perTegel = new Map()
  for (const p of pts) {
    const [x, y] = tegel(p, zoom)
    const k = `${x}/${y}`
    if (!perTegel.has(k)) perTegel.set(k, { x, y, pts: [] })
    perTegel.get(k).pts.push(p)
  }
  let compleet = true
  let inNatuur = 0
  let inPark = 0
  let inBebouwd = 0
  const namen = new Map()
  // de tegels acht tegelijk ophalen (op zoom 14 zijn het er tientallen per dag); daarna in vaste volgorde tellen
  const tegels = [...perTegel.values()]
  const geladen = new Map()
  for (let i = 0; i < tegels.length; i += 8) {
    const delen = await Promise.all(tegels.slice(i, i + 8).map((t) => haalTegel(zoom, t.x, t.y)))
    delen.forEach((v, j) => geladen.set(tegels[i + j], v))
  }
  for (const t of tegels) {
    const vlakken = geladen.get(t)
    if (!vlakken) { compleet = false; continue }
    const lijst = vlakken.filter((v) => (v.type === 'park' && NATUURGEBIED.has(v.klasse)) || v.type === 'natuurvlak').map((v) => ({ ...v, bb: omhulling(v.ringen) }))
    const bebouwd = vlakken.filter((v) => isBebouwd(v, wijken)).map((v) => ({ ...v, bb: omhulling(v.ringen) }))
    const raakt = (p, v) => !(p[0] < v.bb[0] || p[0] > v.bb[2] || p[1] < v.bb[1] || p[1] > v.bb[3]) && inVlak(p, v.ringen)
    const ruimPark = ruim ? vlakken.filter((v) => v.type === 'park' && RUIM_GEBIED.has(v.klasse)).map((v) => ({ ...v, bb: omhulling(v.ringen) })) : []
    const landbouw = ruim ? vlakken.filter((v) => v.type === 'landbouw').map((v) => ({ ...v, bb: omhulling(v.ringen) })) : []
    for (const p of t.pts) {
      let natuur = false
      let park = null
      for (const v of lijst) {
        if (!raakt(p, v)) continue
        natuur = true
        if (v.type === 'park') { park = v; break }
      }
      if (ruim) {
        const vlak = lijst.some((v) => v.type === 'natuurvlak' && raakt(p, v))
        const gebied = !!park || ruimPark.some((v) => raakt(p, v))
        natuur = vlak || (gebied && !landbouw.some((v) => raakt(p, v)) && !bebouwd.some((v) => raakt(p, v)))
      }
      if (natuur) inNatuur++
      else if (bebouwd.some((v) => raakt(p, v))) inBebouwd++
      if (park) {
        inPark++
        if (park.naam) namen.set(park.naam, (namen.get(park.naam) || 0) + 1)
      }
    }
  }
  const n = pts.length
  return {
    natuur: inNatuur / n,
    park: inPark / n,
    bebouwd: inBebouwd / n,
    compleet,
    gebieden: [...namen.entries()].sort((a, b) => b[1] - a[1]).filter(([, k]) => k * STAP_M >= 500).map(([naam]) => naam),
    // km per natuurgebied (de routecheck toetst "door de Loonse en Drunense Duinen")
    gebiedKm: Object.fromEntries([...namen.entries()].map(([naam, k]) => [naam, +((k * STAP_M) / 1000).toFixed(1)])),
  }
}

/**
 * Een snelle opzoektabel voor een heel gebied (Ronde 2): laadt de tegels van een omhullende [z, w, n, o] en geeft
 * soort([lat, lon]) → 'natuur' | 'bebouwd' | null. Voor de planner, die zo vóór het routeren al ziet of een dag
 * door een stad of door het bos zou gaan (een rechte lijn als eerste schatting).
 */
export async function natuurRaster([z0, w0, n0, o0], haalTegel, { zoom = NATUUR_ZOOM, ruim = false, water = false, wijken = true } = {}) {
  const [x0, y0] = tegel([n0, w0], zoom)
  const [x1, y1] = tegel([z0, o0], zoom)
  if ((x1 - x0 + 1) * (y1 - y0 + 1) > 120) return null // te groot gebied: zonder schatting
  const vlakken = []
  const xy = []
  for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) xy.push([x, y])
  // acht tegels tegelijk
  for (let i = 0; i < xy.length; i += 8) {
    const delen = await Promise.all(xy.slice(i, i + 8).map(([x, y]) => haalTegel(zoom, x, y)))
    for (const v of delen) if (v) for (const e of v) if ((e.type === 'park' && (ruim ? RUIM_GEBIED : NATUURGEBIED).has(e.klasse)) || e.type === 'natuurvlak' || isBebouwd(e, wijken) || (ruim && e.type === 'landbouw') || (water && e.type === 'water')) vlakken.push({ ...e, bb: omhulling(e.ringen) })
  }
  const raakt = (p, v) => !(p[0] < v.bb[0] || p[0] > v.bb[2] || p[1] < v.bb[1] || p[1] > v.bb[3]) && inVlak(p, v.ringen)
  // snel genoeg voor duizenden lijnen (de planner vraagt het voor elk paar plekken): de vlakken per vak van
  // ±2 km, en het antwoord per punt onthouden (exact: een afgerond hokje veranderde de keuze van nachten)
  const VAK = 0.02
  const vakken = new Map()
  const vakSleutel = (la, lo) => `${Math.floor(la / VAK)},${Math.floor(lo / VAK)}`
  for (const v of vlakken) {
    for (let la = Math.floor(v.bb[0] / VAK); la <= Math.floor(v.bb[2] / VAK); la++) {
      for (let lo = Math.floor(v.bb[1] / VAK); lo <= Math.floor(v.bb[3] / VAK); lo++) {
        const k = `${la},${lo}`
        if (!vakken.has(k)) vakken.set(k, [])
        vakken.get(k).push(v)
      }
    }
  }
  const hokjes = new Map()
  // natuurgebieden met een naam (uit de laag park), samengevoegd over de tegels heen: voor de groene omweg, die
  // een tussenpunt midden in een gebied kan kiezen (de routegids loopt dóór de Kampina, niet erlangs)
  let gebiedLijst = null
  const binnenPunt = (v) => {
    const [z, w, n, o] = v.bb
    const midden = [(z + n) / 2, (w + o) / 2]
    if (inVlak(midden, v.ringen)) return midden
    let beste = null
    let bd = Infinity
    for (let i = 1; i < 6; i++) {
      for (let j = 1; j < 6; j++) {
        const q = [z + ((n - z) * i) / 6, w + ((o - w) * j) / 6]
        const dd = (q[0] - midden[0]) ** 2 + (q[1] - midden[1]) ** 2
        if (dd < bd && inVlak(q, v.ringen)) { beste = q; bd = dd }
      }
    }
    return beste
  }
  return {
    /** [{ naam, punten: [[lat, lon]] (een punt binnen elk stuk), km2 (ruwe oppervlakte) }], grootste eerst. */
    gebieden() {
      if (gebiedLijst) return gebiedLijst
      const per = new Map()
      for (const v of vlakken) {
        if (v.type !== 'park' || !v.naam || !NATUURGEBIED.has(v.klasse)) continue
        const km2 = (v.bb[2] - v.bb[0]) * 111 * (v.bb[3] - v.bb[1]) * 111 * Math.cos((v.bb[0] * Math.PI) / 180)
        if (km2 < 0.5) continue
        const p = binnenPunt(v)
        if (!p) continue
        if (!per.has(v.naam)) per.set(v.naam, { naam: v.naam, punten: [], km2: 0 })
        const g = per.get(v.naam)
        g.punten.push(p)
        g.km2 += km2
      }
      gebiedLijst = [...per.values()].sort((x, y) => y.km2 - x.km2)
      return gebiedLijst
    },
    soort(p) {
      const h = `${p[0]},${p[1]}`
      if (hokjes.has(h)) return hokjes.get(h)
      let uit = null
      // met { water: true }: 'water' voor een punt in zee, wad, meer of rivier (gaat voor alles)
      if (water && (vakken.get(vakSleutel(p[0], p[1])) || []).some((v) => v.type === 'water' && raakt(p, v))) {
        hokjes.set(h, 'water')
        return 'water'
      }
      if (ruim) {
        // dezelfde maat als de meetlat (natuurLangs met ruim): een natuurvlak, of een (Natura 2000-)gebied waar op
        // dat punt geen landbouw of bebouwing ligt
        let vlak = false
        let gebied = false
        let boer = false
        let bebouwd = false
        for (const v of vakken.get(vakSleutel(p[0], p[1])) || []) {
          if (v.type === 'water' || !raakt(p, v)) continue
          if (v.type === 'natuurvlak') vlak = true
          else if (v.type === 'park') gebied = true
          else if (v.type === 'landbouw') boer = true
          else if (v.type === 'bebouwd') bebouwd = true
        }
        uit = vlak || (gebied && !boer && !bebouwd) ? 'natuur' : bebouwd ? 'bebouwd' : null
        hokjes.set(h, uit)
        return uit
      }
      for (const v of vakken.get(vakSleutel(p[0], p[1])) || []) {
        if (v.type === 'water' || !raakt(p, v)) continue
        if (v.type !== 'bebouwd') {
          uit = 'natuur'
          break
        }
        uit = 'bebouwd'
      }
      hokjes.set(h, uit)
      return uit
    },
  }
}

/** Natuur en bebouwd langs een rechte lijn van a naar b (om de stapM meter), met een raster van natuurRaster. */
export function lijnMaat(a, b, raster, stapM = 400) {
  const d = Geo.afstand(a, b)
  const n = Math.max(2, Math.ceil(d / stapM))
  let natuur = 0
  let bebouwd = 0
  for (let i = 0; i <= n; i++) {
    const s = raster.soort([a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n])
    if (s === 'natuur') natuur++
    else if (s === 'bebouwd') bebouwd++
  }
  return { natuur: natuur / (n + 1), bebouwd: bebouwd / (n + 1) }
}
