// Grensstrook (tools/graaf/grensstrook.mjs): welke blokken over de grens in de graaf komen, de polygoon voor osmium,
// de regio voor bouw.mjs en de strook als dertiende "provincie" in samenvoeg.mjs. Met een bedacht land: "NL" is een
// rechthoek, het "buitenland" ligt er alleen ten oosten van; ten westen is "zee".
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { naarRd } from '../public/kern.js'
import { tegelXY } from '../public/osmtegels.js'
import { strookBlokken, strookPoly, strookRegio, maakAfstand, blokPunten, tegelHoek } from '../tools/graaf/grensstrook.mjs'
import { leesPoly, inGebied, voegSamen, blokMidden } from '../tools/graaf/samenvoeg.mjs'
import { laadRegio } from '../tools/graaf/bouw.mjs'

const ring = (w, z, o, n) => [{ gat: false, ring: [[w, z], [o, z], [o, n], [w, n], [w, z]] }]
const NL = [ring(5.0, 52.0, 5.5, 52.3)]
const BUITEN = [ring(5.5, 51.5, 6.5, 52.8)]
const afstandKm = (lon, lat) => maakAfstand(NL, 50000)(...naarRd(lon, lat)) / 1000

test('afstand tot de grens: binnen de rechthoek en ernaast, tot de grens van het raster', () => {
  const d = maakAfstand(NL, 20000)
  const [x, y] = naarRd(5.5, 52.15)
  assert.ok(d(x, y) < 1)
  const [x2, y2] = naarRd(5.5 + 10 / 68.5, 52.15) // ~10 km oost (1° lon ≈ 68,5 km op 52°)
  assert.ok(Math.abs(d(x2, y2) - 10000) < 300, String(d(x2, y2)))
  const [x3, y3] = naarRd(6.2, 52.15)
  assert.equal(d(x3, y3), Infinity) // verder dan 20 km
})

test('strookblokken: alleen over de landgrens, binnen de breedte, randblokken inbegrepen', () => {
  const blokken = strookBlokken(NL, { km: 10, buitenland: BUITEN })
  const set = new Set(blokken.map((b) => b.join('/')))
  assert.ok(blokken.length > 5)
  for (const [x, y] of blokken) {
    const punten = blokPunten(x, y)
    // elk blok heeft een meetpunt buiten NL, in het buitenland en binnen 10 km
    assert.ok(punten.some(([lon, lat]) => !inGebied(lon, lat, NL) && inGebied(lon, lat, BUITEN) && afstandKm(lon, lat) <= 10), `blok ${x}/${y}`)
  }
  // het randblok op de oostgrens (deels NL) zit erin; een blok midden in NL en een in "zee" niet
  assert.ok(set.has(tegelXY(52.15, 5.5, 12).join('/')))
  assert.ok(!set.has(tegelXY(52.15, 5.25, 12).join('/')))
  assert.ok(!set.has(tegelXY(52.15, 4.98, 12).join('/')))
  // ver over de grens niet meer
  assert.ok(!set.has(tegelXY(52.15, 5.5 + 25 / 68.5, 12).join('/')))
  // zonder buitenland telt de zee wel mee
  const metZee = new Set(strookBlokken(NL, { km: 10 }).map((b) => b.join('/')))
  assert.ok(metZee.has(tegelXY(52.15, 4.98, 12).join('/')))
  // breder = meer blokken, en de smalle strook zit in de brede
  const breed = strookBlokken(NL, { km: 15, buitenland: BUITEN })
  assert.ok(breed.length > blokken.length)
  const breedSet = new Set(breed.map((b) => b.join('/')))
  for (const k of set) assert.ok(breedSet.has(k))
})

test('strookpolygoon dekt precies de strookblokken', () => {
  const blokken = strookBlokken(NL, { km: 10, buitenland: BUITEN })
  const poly = leesPoly(strookPoly(blokken))
  assert.ok(poly.length >= 1 && poly.length <= blokken.length) // per kolom samengevoegd
  const set = new Set(blokken.map((b) => b.join('/')))
  const xs = blokken.map((b) => b[0])
  const ys = blokken.map((b) => b[1])
  for (let x = Math.min(...xs) - 1; x <= Math.max(...xs) + 1; x++) for (let y = Math.min(...ys) - 1; y <= Math.max(...ys) + 1; y++) {
    // even-oneven over losse rechthoeken: per kolom geen overlap, dus elk midden zit in hooguit één rechthoek
    const binnen = poly.some((r) => inGebied(...blokMidden(x, y), [[r]]))
    assert.equal(binnen, set.has(x + '/' + y), `blok ${x}/${y}`)
  }
})

test('regio voor bouw.mjs: laadRegio leest de losse lijst blokken, niet de rechthoek', () => {
  const blokken = strookBlokken(NL, { km: 10, buitenland: BUITEN })
  const regio = strookRegio(blokken, 10)
  const pad = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'strook-')), 'regio.json')
  fs.writeFileSync(pad, JSON.stringify(regio))
  const r = laadRegio(pad)
  assert.equal(r.blokken.length, blokken.length)
  assert.deepEqual(new Set(r.blokken.map((b) => b.join('/'))), new Set(blokken.map((b) => b.join('/'))))
  assert.equal(r.strookKm, 10)
  // de bbox omsluit alle blokken
  const [w, z, o, n] = r.bbox_lonlat
  for (const [x, y] of blokken) {
    const [la0, lo0] = tegelHoek(x, y)
    const [la1, lo1] = tegelHoek(x + 1, y + 1)
    assert.ok(lo0 >= w - 1e-3 && lo1 <= o + 1e-3 && la1 >= z - 1e-3 && la0 <= n + 1e-3)
  }
})

test('samenvoegen met een grensstrook: manifestveld grensstrook, bronnen van een provincie', () => {
  const leeg = { lat: new Int32Array(0), lon: new Int32Array(0), hoogte: new Int16Array(0), van: [], naar: [], m: 0, n: 0, tag: [], klasse: [], vlag: [], op: [], af: [], osm: [], rleBegin: [0], rleN: [], rleOordeel: [], extraBegin: [0], extra: new Int16Array(0), rand: [], buren: [], tags: [], oordelen: [], pois: [] }
  const blok = (x, y, poi) => ({ x, y, blok: { ...leeg, blok: [x, y], pois: [poi] } })
  const manifest = (naam, extra = {}) => ({ versie: 'v', regio: { naam, bbox: [5, 52, 5.5, 52.3], ...extra }, bronnen: [{ soort: 'osm', naam }], totaal: { wegstukken: 0 }, stations: [] })
  const prov = { manifest: manifest('provincie'), blokken: [blok(2110, 1350, ['water', 'a', 52.1, 5.2])], leeg: [] }
  const strook = { manifest: manifest('grensstrook', { strookKm: 10 }), blokken: [blok(2110, 1350, ['water', 'b', 52.1, 5.21]), blok(2111, 1350, ['water', 'c', 52.1, 5.6])], leeg: [[2112, 1350]] }
  // strook eerst (zoals graaf-grensstrook alfabetisch vóór graaf-groningen komt): de bronnen blijven die van een provincie
  const { manifest: m } = voegSamen([strook, prov], 'proef', NL)
  assert.deepEqual(m.bronnen, [{ soort: 'osm', naam: 'provincie' }])
  assert.equal(m.grensstrook.km, 10)
  assert.equal(m.grensstrook.blokken, 2)
  const blokken = new Map(m.blokken.map((b) => [b.x + '/' + b.y, b]))
  assert.equal(blokken.get('2110/1350').pois, 2) // randblok: beide bronnen
  assert.equal(blokken.get('2110/1350').bronnen, 2)
  assert.ok(blokken.has('2111/1350'))
  assert.ok(!blokken.has('2112/1350')) // leeg strookblok buiten de provincies valt weg
})
