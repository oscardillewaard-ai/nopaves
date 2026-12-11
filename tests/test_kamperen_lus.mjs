// Kampeerplanner B2/B4/B5: lus vanaf de auto, vaste camping, parkeren, dubbel lopen, groene omweg, varianten.
// Met een nep-router (rechte lijnen langs de opgegeven punten), zonder netwerk.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as Geo from '../public/kamperen/geo.js'
import * as Model from '../public/kamperen/model.js'
import { lusVoorstellen, vastEtappes, parkeerSuggesties, ring, dagDoelen } from '../public/kamperen/lus.js'
import { rekenEtappes, groeneOmweg, variantenVan, overlapTocht } from '../public/kamperen/planner.js'

/** Nep-router: rechte stukken langs alle punten, 1,25 × hemelsbreed; rondje = vierkant. 'kort' is 10% korter. */
function maakNep({ zacht = () => 0.5, log = [] } = {}) {
  return async function routeer(punten, o = {}) {
    log.push({ punten, ...o })
    if (o.rondjeKm && punten.length === 1) {
      const zijde = (o.rondjeKm * 1000) / 4
      const maak = (peil0) => {
        const p0 = punten[0]
        const hoeken = [p0]
        for (let k = 0; k < 4; k++) hoeken.push(Geo.verplaats(hoeken[hoeken.length - 1], peil0 + 90 * k, zijde))
        return lijnRoute(hoeken, 1, zacht(hoeken))
      }
      const r = maak(0)
      r.andere = Array.from({ length: (o.alternatieven || 1) - 1 }, (_, k) => maak(90 * (k + 1)))
      return r
    }
    const r = lijnRoute(punten, o.variant === 'kort' ? 1.1 : 1.25, zacht(punten))
    if ((o.alternatieven || 1) > 1) {
      // een alternatief dat ver opzij gaat
      const [a, b] = [punten[0], punten[punten.length - 1]]
      const opzij = Geo.verplaats(Geo.puntLangs([a, b], Geo.afstand(a, b) / 2), Geo.peiling(a, b) + 90, Geo.afstand(a, b) / 2)
      r.andere = [lijnRoute([a, opzij, b], 1.25, 0.7)]
    }
    return r
  }
}
function lijnRoute(punten, factor, zacht) {
  const coords = []
  for (let i = 1; i < punten.length; i++) {
    const [a, b] = [punten[i - 1], punten[i]]
    for (let k = 0; k < 20; k++) coords.push([a[0] + ((b[0] - a[0]) * k) / 20, a[1] + ((b[1] - a[1]) * k) / 20])
  }
  coords.push(punten[punten.length - 1])
  const cum = Geo.opgeteld(coords)
  return { coords, km: (cum[cum.length - 1] * factor) / 1000, zacht, stijgen: 0, dalen: 0, stukken: [] }
}

const AUTO = { naam: 'Parkeerplaats', coords: [52.1, 5.8] }

/** Plekken op een raster rond de auto, elke ~3 km. */
function raster() {
  const uit = []
  for (let i = -8; i <= 8; i++) {
    for (let j = -8; j <= 8; j++) {
      if (!i && !j) continue
      uit.push({ id: `p${i}_${j}`, naam: `Plek ${i},${j}`, categorie: 'Trekkersveld', coords: [52.1 + i * 0.027, 5.8 + j * 0.044], open: 'ja' })
    }
  }
  return uit
}

test('lus: de ring gaat door de start en is zo lang als de tocht', () => {
  const rg = ring(AUTO.coords, 60, 45, 1)
  assert.ok(Geo.afstand(rg.op(0), AUTO.coords) < 5, 'begint bij de auto')
  assert.ok(Geo.afstand(rg.op(60), AUTO.coords) < 5, 'eindigt bij de auto')
  const half = rg.op(30)
  assert.ok(Math.abs(Geo.afstand(half, AUTO.coords) - 2 * rg.r) < 20, 'halverwege aan de overkant')
  assert.deepEqual(dagDoelen(3, 20, 0.1).map((x) => Math.round(x * 10) / 10), [20, 18, 16.2])
})

test('lus: drie verschillende voorstellen met tussenpunten, nachten op ongeveer een dag lopen', () => {
  const trip = Model.nieuweTocht({ modus: 'lus', start: AUTO, nachten: 2, dagKm: 18, vermoeidheid: 0, startdatum: '2027-06-10' })
  assert.deepEqual(trip.eind, trip.start, 'lus: eind = start')
  const r = lusVoorstellen(trip, { plekken: raster(), openOp: (p) => (p.open === 'ja' ? 'open' : 'dicht') })
  assert.equal(r.voorstellen.length, 3)
  const sleutels = r.voorstellen.map((v) => [...v.ids].sort().join())
  assert.equal(new Set(sleutels).size, 3, 'drie verschillende')
  for (const v of r.voorstellen) {
    assert.equal(v.etappes.length, 3)
    assert.equal(v.etappes[2].slaapplek, null, 'laatste dag terug naar de auto')
    assert.ok(v.etappes.every((e) => e.via && e.via.length === 1))
    for (const e of v.etappes) assert.ok(e.kmGeschat > 12 && e.kmGeschat < 26, `dag ${e.dag}: ${e.kmGeschat} km`)
    assert.ok(v.schets.length >= 6)
  }
})

test('lus: dichte plekken vallen af en zonder plekken komt er een eerlijke melding', () => {
  const trip = Model.nieuweTocht({ modus: 'lus', start: AUTO, nachten: 1, dagKm: 15, startdatum: '2027-06-10' })
  const dicht = raster().map((p) => ({ ...p, open: 'nee' }))
  const r = lusVoorstellen(trip, { plekken: dicht, openOp: (p) => (p.open === 'ja' ? 'open' : 'dicht') })
  assert.equal(r.voorstellen.length, 0)
  assert.match(r.meldingen[0], /Geen ring van \d+ km met een slaapplek/)
  const leeg = lusVoorstellen(trip, { plekken: [] })
  assert.match(leeg.meldingen[0], /Geen slaapplek binnen \d+ km van je start/)
})

test('lus: rekenEtappes gaat via de tussenpunten, terug naar de auto, en meet het dubbel lopen', async () => {
  const trip = Model.nieuweTocht({ modus: 'lus', start: AUTO, nachten: 2, dagKm: 18, vermoeidheid: 0 })
  const v = lusVoorstellen(trip, { plekken: raster() }).voorstellen[0]
  const log = []
  const et = await rekenEtappes(trip, v.etappes, { routeer: maakNep({ log }) })
  assert.equal(log.length, 3)
  assert.ok(log.every((l) => l.punten.length === 3), 'van, tussenpunt, naar')
  assert.deepEqual(et[2].naar.coords, AUTO.coords)
  const ov = overlapTocht(et)
  assert.ok(ov.aandeel < 0.1, `ring loopt nauwelijks dubbel: ${ov.aandeel}`)
  // heen en terug over dezelfde lijn = de helft dubbel
  const heen = [[52, 5], [52, 5.1]]
  const heenTerug = Geo.overlapAandeel([heen, [...heen].reverse()])
  assert.ok(heenTerug.aandeel > 0.4 && heenTerug.aandeel < 0.6, `${heenTerug.aandeel}`)
})

test('lus: tussenpunt zonder pad, dan zonder tussenpunt en met een melding', async () => {
  const trip = Model.nieuweTocht({ modus: 'lus', start: AUTO, nachten: 1, dagKm: 15, vermoeidheid: 0 })
  const v = lusVoorstellen(trip, { plekken: raster() }).voorstellen[0]
  const nep = maakNep()
  const kieskeurig = async (p, o) => { if (p.length > 2) throw new Error('geen pad'); return nep(p, o) }
  const et = await rekenEtappes(trip, v.etappes, { routeer: kieskeurig })
  assert.ok(et[0].route.meldingen.some((m) => /tussenpunt/.test(m)))
})

test('vaste camping: elke dag een ander rondje, één keer gerekend', async () => {
  const plek = { id: 'c1', naam: 'Camping De Vaste', categorie: 'Trekkersveld', coords: [52.2, 5.9] }
  const trip = Model.nieuweTocht({ modus: 'vast', vast: plek, nachten: 3, dagKm: 12 })
  assert.deepEqual(trip.start.coords, plek.coords)
  assert.deepEqual(trip.eind.coords, plek.coords)
  assert.equal(trip.vast.id, 'c1')
  const et0 = vastEtappes(trip, plek)
  assert.equal(et0.length, 3)
  const log = []
  const et = await rekenEtappes(trip, et0, { routeer: maakNep({ log }) })
  assert.equal(log.filter((l) => l.rondjeKm).length, 1, 'alle rondjes in één keer')
  assert.equal(log[0].alternatieven, 3)
  assert.notDeepEqual(et[0].route.coords, et[1].route.coords, 'dag 1 en 2 een ander rondje')
  assert.ok(et.every((e) => Math.abs(e.route.km - 12) < 0.5))
  assert.ok(et.every((e) => e.slaapplek.id === 'c1'))
  // model: rondje en keuze blijven bewaard in de link
  const t2 = Model.uitLink(Model.naarLink({ ...trip, etappes: [{ slaapplek: 'c1', rondje: true, keuze: 2 }] }))
  assert.equal(t2.etappes[0].rondje, true)
  assert.equal(t2.etappes[0].keuze, 2)
})

test('parkeren: dichtstbij eerst, gratis iets voor, privé valt af', () => {
  const laag = { velden: ['lat', 'lon', 'osm', 'naam', 'parking', 'access', 'fee', 'capacity'], items: [
    [52.101, 5.8, 'way/1', 'P betaald', 'surface', null, 'yes', null],
    [52.1015, 5.8, 'way/2', 'P gratis', 'surface', null, 'no', null],
    [52.1001, 5.8, 'node/3', 'P privé', 'surface', 'private', null, null],
    [52.2, 5.8, 'way/4', 'P ver', 'surface', null, null, null],
  ] }
  const s = parkeerSuggesties(laag, AUTO.coords)
  assert.deepEqual(s.map((x) => x.naam), ['P gratis', 'P betaald'])
  assert.equal(parkeerSuggesties(null, AUTO.coords).length, 0)
})

test('groene omweg: ongeveer +50%, kiest de kant met meer onverhard', async () => {
  const a = [52.0, 5.0]
  const b = [52.0, 5.15]
  // links (noord) van de lijn is het groener
  const zacht = (punten) => (punten.some((p) => p[0] > 52.01) ? 0.9 : 0.3)
  const routeer = maakNep({ zacht })
  const basis = await routeer([a, b], {})
  const r = await groeneOmweg(a, b, basis, 0.5, { routeer })
  assert.ok(r.omweg, 'een omweg')
  assert.ok(r.omweg.via[0] > 52.0, 'via de groene kant')
  assert.ok(Math.abs(r.km / basis.km - 1.5) < 0.2, `${r.km} tegen ${basis.km}`)
  // geen groenere kant: gewone route met melding
  const grijs = maakNep({ zacht: () => 0.2 })
  const b2 = { ...(await grijs([a, b], {})), zacht: 0.5 }
  const r2 = await groeneOmweg(a, b, b2, 0.5, { routeer: grijs })
  assert.equal(r2.omweg, undefined)
  assert.ok(r2.meldingen.some((m) => /Geen groene omweg/.test(m)))
})

test('varianten: drie, de tweede en derde verschillen minstens 30% of zeggen eerlijk van niet', async () => {
  const trip = Model.nieuweTocht({ start: { naam: 'A', coords: [52, 5] }, eind: { naam: 'B', coords: [52, 5.15] } })
  const zacht = (punten) => (punten.some((p) => p[0] > 52.01) ? 0.9 : 0.3)
  const routeer = maakNep({ zacht })
  const e = { van: trip.start, naar: trip.eind }
  const vs = await variantenVan(trip, e, { routeer })
  assert.equal(vs.length, 3)
  assert.equal(vs[0].variant, 'standaard')
  // kort is in de nep-router dezelfde lijn: die wordt vervangen door het alternatief van de router
  const tweede = vs[1]
  assert.equal(tweede.variant, 'anders')
  assert.equal(tweede.inPlaatsVan, 'kort')
  assert.ok(tweede.verschil >= 0.3)
  assert.equal(vs[2].variant, 'groen')
  assert.ok(vs[2].verschil >= 0.3, `groen verschilt ${vs[2].verschil}`)
  // 'anders' rekent rekenEtappes ook uit, met de keuze
  const et = await rekenEtappes(trip, [{ slaapplek: null, variant: 'anders', keuze: 0 }], { routeer })
  assert.ok(et[0].route.zacht === 0.7, 'het alternatief van de router')
})
