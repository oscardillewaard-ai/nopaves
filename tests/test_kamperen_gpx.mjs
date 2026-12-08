// Unit-tests voor public/kamperen/gpx.js. Draaien: npm run test:kamperen
import test from 'node:test'
import assert from 'node:assert/strict'
import { gpxBestandsnaam, maakTochtGpx } from '../public/kamperen/gpx.js'

// Verzonnen testplekken; punten [lat, lon], lijnen [lon, lat, hoogte] zoals traject.coords in Nopav.es
const gb = { id: 'gb', naam: 'De <Boshoek> & co', categorie: 'Groene Boekje', coords: [52.1, 5.8], open: '15/03 - 31/10', openBron: 'Groene Boekje 2027', website: 'https://boshoek.example', telefoon: '0577-123456', natuurkampeerkaart: true }
const tv = { id: 'tv', naam: 'Trekkersveld Heideveld', categorie: 'Trekkersveld', coords: [52.15, 5.9], open: '', trekkersveld: 'ja' }
const trip = {
  naam: 'Veluwe: 4 dagen!', startdatum: '2027-06-11', personen: 2, hond: false,
  etappes: [
    { dag: 1, datum: '2027-06-11', van: { naam: 'Ede-Wageningen', coords: [52.03, 5.67] }, naar: { naam: gb.naam, coords: gb.coords }, slaapplek: gb, lijn: [[5.67, 52.03, 12.34], [5.8, 52.1, null]] },
    { dag: 2, datum: '2027-06-12', van: { naam: gb.naam, coords: gb.coords }, naar: { naam: gb.naam, coords: gb.coords }, slaapplek: gb, lijn: [[5.8, 52.1], [5.82, 52.12], [5.8, 52.1]] },
    { dag: 3, datum: '2027-06-13', van: { naam: gb.naam, coords: gb.coords }, naar: { naam: tv.naam, coords: tv.coords }, slaapplek: tv }, // geen lijn
    { dag: 4, datum: '2027-06-14', van: { naam: tv.naam, coords: tv.coords }, naar: { naam: 'Apeldoorn', coords: [52.21, 5.97] }, slaapplek: null, lijn: [[5.9, 52.15], [5.97, 52.21]] },
  ],
}
const tel = (x, re) => (x.match(re) || []).length

test('hele tocht: een track per dag met nummer, slaapplekken één keer als waypoint', () => {
  const x = maakTochtGpx(trip)
  assert.match(x, /^<\?xml version="1.0" encoding="UTF-8"\?>\n<gpx version="1.1" creator="nopaves-planner"/)
  assert.equal(tel(x, /<trk>/g), 3) // dag 3 heeft geen lijn
  assert.match(x, /<trk><name>Dag 1: Ede-Wageningen → De &lt;Boshoek&gt; &amp; co<\/name><number>1<\/number>/)
  assert.match(x, /<!-- Dag 3: De &lt;Boshoek&gt; &amp; co → Trekkersveld Heideveld: geen lijn beschikbaar -->/)
  assert.equal(tel(x, /<sym>Campground<\/sym>/g), 2)
  assert.match(x, /<wpt lat="52.100000" lon="5.800000"><name>De &lt;Boshoek&gt; &amp; co<\/name><desc>Nachten 1 en 2 · Groene Boekje · open volgens Groene Boekje 2027 · open 15 maart – 31 oktober · Natuurkampeerkaart verplicht · tel. 0577-123456<\/desc><link href="https:\/\/boshoek.example">/)
  assert.match(x, /<name>Trekkersveld Heideveld<\/name><desc>Nacht 3 · Trekkersveld · openingsperiode onbekend<\/desc>/)
  assert.match(x, /<name>Start: Ede-Wageningen<\/name>/)
  assert.match(x, /<name>Eind: Apeldoorn<\/name>/)
  assert.match(x, /<trkpt lat="52.030000" lon="5.670000"><ele>12.3<\/ele><\/trkpt><trkpt lat="52.100000" lon="5.800000"><\/trkpt>/)
  assert.doesNotMatch(x, /<time>/) // net als maakGpx: geen tijden, anders ziet Strava het als activiteit
})

test('één dag: alleen die track, de start en de slaapplek van die nacht', () => {
  const x = maakTochtGpx(trip, { dag: 0 })
  assert.equal(tel(x, /<trk>/g), 1)
  assert.match(x, /<metadata><name>Veluwe: 4 dagen!: dag 1<\/name>/)
  assert.match(x, /<desc>Nacht 1 · Groene Boekje/)
  assert.doesNotMatch(x, /Heideveld|Eind:/)
  const laatste = maakTochtGpx(trip, { dag: 3 })
  assert.match(laatste, /<name>Eind: Apeldoorn<\/name>/)
  assert.throws(() => maakTochtGpx(trip, { dag: 9 }), RangeError)
})

test('lijnen mogen ook los worden meegegeven, en dicht volgens de bron komt in de beschrijving', () => {
  const x = maakTochtGpx({ ...trip, etappes: trip.etappes.map((e) => ({ ...e, datum: e.datum.replace('06', '11') })) }, { lijnen: [null, null, [[5.8, 52.1], [5.9, 52.15]]] })
  assert.equal(tel(x, /<trk>/g), 4)
  assert.match(x, /dicht volgens Groene Boekje 2027 op een van deze nachten/)
})

test('veilige bestandsnamen', () => {
  assert.equal(gpxBestandsnaam('Veluwe: 4 dagen!'), 'veluwe-4-dagen.gpx')
  assert.equal(gpxBestandsnaam('Tocht', 2), 'tocht-dag-3.gpx')
  assert.equal(gpxBestandsnaam('???'), 'tocht.gpx')
  assert.equal(gpxBestandsnaam('Ommen–Hardenberg é'), 'ommenhardenberg-e.gpx')
})
