// Unit-tests voor public/kamperen/boeking.js. Draaien: npm run test:kamperen
import test from 'node:test'
import assert from 'node:assert/strict'
import { aanvraagTekst, BOEKSTATUS, boekingslijst, mailtoLink, nachten, telLink, telStatus, zetStatus } from '../public/kamperen/boeking.js'

// Verzonnen testplekken (geen echte terreinen)
const boshoek = { id: 'gb-12', naam: 'De Boshoek', categorie: 'Groene Boekje', coords: [52.1, 5.8], open: '15/03 - 31/10', openBron: 'Groene Boekje 2027', openUrl: null, website: 'www.boshoek.example', telefoon: '0577-123456', email: 'info@boshoek.example', station: 'Ede-Wageningen', stationKm: 6.2, trekkersveld: 'onbekend', natuurkampeerkaart: true, boekstatus: 'bevestigd' }
const heideveld = { id: 'tv-3', naam: 'Trekkersveld Heideveld', categorie: 'Trekkersveld', coords: [52.15, 5.9], open: '', openBron: null, openUrl: null, website: null, telefoon: null, station: null, stationKm: null, trekkersveld: 'ja', natuurkampeerkaart: false, boekstatus: 'aangevraagd' }
const punt = (s) => ({ naam: s.naam, coords: s.coords })
const trip = {
  startdatum: '2027-06-11', personen: 2, hond: true,
  etappes: [
    { dag: 1, datum: '2027-06-11', van: { naam: 'Ede-Wageningen', coords: [52.03, 5.67] }, naar: punt(boshoek), km: 21.4, onverhardPct: 78, stijgen: 85, dalen: 40, tijdMin: 270, slaapplek: boshoek, waarschuwingen: [] },
    { dag: 2, datum: '2027-06-12', van: punt(boshoek), naar: punt(boshoek), km: 12, onverhardPct: 90, stijgen: 20, dalen: 20, tijdMin: 150, slaapplek: boshoek, waarschuwingen: [] },
    { dag: 3, datum: '2027-06-13', van: punt(boshoek), naar: punt(heideveld), km: 18.2, onverhardPct: 64, stijgen: 60, dalen: 70, tijdMin: 230, slaapplek: heideveld, waarschuwingen: [] },
    { dag: 4, datum: '2027-06-14', van: punt(heideveld), naar: { naam: 'Apeldoorn', coords: [52.21, 5.97] }, km: 16, onverhardPct: 55, stijgen: 30, dalen: 50, tijdMin: 200, slaapplek: null, waarschuwingen: [] },
  ],
}

test('telefoonnummers: NL internationaal, buitenland blijft, onzin is null', () => {
  assert.deepEqual(telLink('0577-123456'), { href: 'tel:+31577123456', tekst: '0577-123456' })
  assert.equal(telLink('06 12 34 56 78').href, 'tel:+31612345678')
  assert.equal(telLink('+31 (0)6 1234 5678').href, 'tel:+31612345678')
  assert.equal(telLink('0031 15 212 3456').href, 'tel:+31152123456')
  assert.equal(telLink('+31 015 212 3456').href, 'tel:+31152123456')
  assert.equal(telLink('015 212 3456; 06 1234 5678').href, 'tel:+31152123456') // OSM: eerste nummer
  assert.equal(telLink('0800-1234').href, 'tel:+318001234')
  assert.equal(telLink('+32 2 123 45 67').href, 'tel:+3221234567')
  for (const x of [null, '', 'bel ons', '112', '0577-12345', '06 1234 56789']) assert.equal(telLink(x), null, String(x))
})

test('nachten: alleen dagen met een slaapplek, datum uit de etappe of de startdatum', () => {
  const n = nachten(trip)
  assert.deepEqual(n.map((x) => [x.nacht, x.datum, x.slaapplek.id]), [[1, '2027-06-11', 'gb-12'], [2, '2027-06-12', 'gb-12'], [3, '2027-06-13', 'tv-3']])
  const zonderDatum = { ...trip, etappes: trip.etappes.map(({ datum: _d, ...e }) => e) }
  assert.deepEqual(nachten(zonderDatum).map((x) => x.datum), ['2027-06-11', '2027-06-12', '2027-06-13'])
})

test('boekingslijst: opeenvolgende nachten op dezelfde plek zijn één verblijf', () => {
  const rijen = boekingslijst(trip)
  assert.equal(rijen.length, 2)
  const [a, b] = rijen
  assert.deepEqual(a.nachten, [1, 2])
  assert.equal(a.aankomst, '2027-06-11')
  assert.equal(a.vertrek, '2027-06-13')
  assert.equal(a.aantalNachten, 2)
  assert.equal(a.status, 'bevestigd')
  assert.equal(a.open, 'open')
  assert.equal(a.openTekst, 'open 15 maart – 31 oktober')
  assert.equal(a.tel.href, 'tel:+31577123456')
  assert.equal(a.website, 'https://www.boshoek.example')
  assert.deepEqual(a.ontbreekt, [])
  assert.ok(a.aandacht.some((x) => /Natuurkampeerkaart verplicht/.test(x)))
  assert.match(a.mailto, /^mailto:info@boshoek\.example\?subject=/)
  // de trekkersplek: eerlijk wat er ontbreekt
  assert.equal(b.status, 'aangevraagd')
  assert.equal(b.open, 'onbekend')
  assert.equal(b.tel, null)
  assert.deepEqual(b.ontbreekt, ['telefoonnummer onbekend', 'e-mailadres onbekend', 'website onbekend', 'openingsperiode onbekend: vraag het na'])
  assert.ok(b.aandacht.some((x) => /Geen contactgegevens/.test(x)))
  assert.match(b.mailto, /^mailto:\?subject=/) // lege ontvanger, wel een kant-en-klare tekst
})

test('boekingslijst: dicht volgens de bron wordt gemeld, met de bron erbij', () => {
  const laat = { ...trip, startdatum: '2027-10-31', etappes: trip.etappes.map((e, i) => ({ ...e, datum: ['2027-10-31', '2027-11-01', '2027-11-02', '2027-11-03'][i] })) }
  const [a] = boekingslijst(laat)
  assert.equal(a.open, 'dicht')
  assert.ok(a.aandacht.some((x) => /Volgens Groene Boekje 2027 dicht op een of meer van deze nachten/.test(x)))
})

test('aanvraag: beleefd, kort, met datums, personen, tent, te voet, hond en trekkersveld', () => {
  const { onderwerp, tekst } = aanvraagTekst(heideveld, { aankomst: '2027-06-13', vertrek: '2027-06-14', aantalNachten: 1 }, { personen: 2, hond: true, naam: 'Oscar' })
  assert.equal(onderwerp, 'Reservering 13 – 14 juni 2027: 2 personen, 1 tent, hond (te voet)')
  assert.match(tekst, /^Beste beheerder,/)
  assert.match(tekst, /voor 1 nacht: aankomst zondag 13 juni 2027, vertrek maandag 14 juni 2027\./)
  assert.match(tekst, /We zijn met 2 personen en hebben 1 kleine tent\. We komen te voet, als trektocht en hebben een hond bij ons \(aangelijnd\)\./)
  assert.match(tekst, /graag op het trekkersveld/)
  assert.match(tekst, /Is er plek, is de hond welkom en wat kost het\?/)
  assert.match(tekst, /Met vriendelijke groet,\nOscar$/)
  const fiets = aanvraagTekst(boshoek, { aankomst: '2027-06-11', vertrek: '2027-06-13', aantalNachten: 2 }, { personen: 1, tenten: 1, vervoer: 'fiets', natuurkampeerkaart: true })
  assert.match(fiets.onderwerp, /1 persoon, 1 tent \(per fiets\)$/)
  assert.match(fiets.tekst, /voor 2 nachten/)
  assert.match(fiets.tekst, /We komen op de fiets\./)
  assert.match(fiets.tekst, /We hebben een geldige Natuurkampeerkaart\./)
  assert.doesNotMatch(fiets.tekst, /hond|trekkersveld/)
})

test('mailto: onderwerp en tekst gecodeerd, regeleinde als CRLF, geen ongeldig adres', () => {
  const v = { aankomst: '2027-06-11', vertrek: '2027-06-12', aantalNachten: 1 }
  const link = mailtoLink(boshoek, v, { personen: 2 })
  const url = new URL(link)
  assert.equal(url.protocol, 'mailto:')
  assert.equal(url.pathname, 'info@boshoek.example')
  assert.match(link, /%0D%0A/)
  assert.doesNotMatch(link, /[^%]0A|\n| /)
  assert.match(decodeURIComponent(url.searchParams.get('body') ?? ''), /De Boshoek/)
  assert.match(mailtoLink({ ...boshoek, email: 'geen adres' }, v), /^mailto:\?/)
  assert.match(mailtoLink({ ...boshoek, email: 'a@b.example?cc=x@y.example' }, v), /^mailto:\?/) // geen kopie via een kapot adres
})

test('status: drie waarden, onbekend wordt "nog boeken", zetten maakt een nieuw object', () => {
  assert.deepEqual([...BOEKSTATUS], ['nog boeken', 'aangevraagd', 'bevestigd'])
  const nieuw = zetStatus(heideveld, 'bevestigd')
  assert.equal(nieuw.boekstatus, 'bevestigd')
  assert.equal(heideveld.boekstatus, 'aangevraagd')
  assert.throws(() => zetStatus(heideveld, 'geboekt'), RangeError)
  const rijen = boekingslijst({ ...trip, etappes: [{ ...trip.etappes[2], slaapplek: { ...heideveld, boekstatus: 'raar' } }] })
  assert.equal(rijen[0].status, 'nog boeken')
  assert.deepEqual(telStatus(boekingslijst(trip)), { 'nog boeken': 0, aangevraagd: 1, bevestigd: 1 })
})

test('zonder datum: geen mailto, wel eerlijk dat de datum ontbreekt', () => {
  const t = { personen: 2, etappes: [{ dag: 1, van: { naam: 'A' }, naar: punt(heideveld), km: 10, slaapplek: heideveld }] }
  const [r] = boekingslijst(t)
  assert.equal(r.aankomst, null)
  assert.equal(r.mailto, null)
  assert.ok(r.ontbreekt.includes('datum onbekend: kies een startdatum'))
})
