// Unit-tests voor public/kamperen/profielgrafiek.js. Draaien: npm run test:kamperen
import test from 'node:test'
import assert from 'node:assert/strict'
import { leesProfiel, mooieStap, profielSvg, puntOp, tochtProfiel } from '../public/kamperen/profielgrafiek.js'

// Een vlak Nederlands profiel: 0 tot 4 km, 2 tot 14 m (AHN-achtig)
const afstand = Array.from({ length: 41 }, (_, i) => i * 100)
const hoogte = afstand.map((d) => 2 + 12 * Math.sin((d / 4000) * Math.PI))

test('invoer in drie vormen, gaten in de hoogte vallen weg', () => {
  assert.deepEqual(leesProfiel({ afstand: [0, 10, 20], hoogte: [1, null, 3] }), { d: [0, 20], h: [1, 3] })
  assert.deepEqual(leesProfiel([{ d: 0, h: 5 }, { d: 50, h: 6 }]), { d: [0, 50], h: [5, 6] })
  assert.deepEqual(leesProfiel([[0, 5], [50, Number.NaN], [80, 7]]), { d: [0, 80], h: [5, 7] })
  assert.deepEqual(leesProfiel(null), { d: [], h: [] })
})

test('mooie stappen: 1, 2, 5 × 10^n', () => {
  assert.equal(mooieStap(4, 5), 1)
  assert.equal(mooieStap(20, 3), 10)
  assert.equal(mooieStap(14, 3), 5)
  assert.equal(mooieStap(0.6, 5), 0.2)
  assert.equal(mooieStap(0, 5), 1)
})

test('SVG: schaal voor Nederland (assen op meters, niet op 50 m), km-as, toegankelijke naam', () => {
  const svg = profielSvg({ afstand, hoogte }, { label: 'Hoogteprofiel dag 1' })
  assert.match(svg, /^<svg class="profiel" viewBox="0 0 340 132" role="img" aria-label="Hoogteprofiel dag 1: 4,0 km, van 2 tot 14 meter hoogte">/)
  const yLabels = [...svg.matchAll(/text-anchor="end">(−?\d+)<\/text>/g)].map((m) => Number(m[1]))
  assert.ok(yLabels.length >= 2 && yLabels.length <= 6, `y-as: ${yLabels}`)
  assert.ok(yLabels.every((y) => y % 5 === 0) && Math.max(...yLabels) - Math.min(...yLabels) <= 20, `y-as: ${yLabels}`)
  const kmLabels = [...svg.matchAll(/text-anchor="middle">([\d,]+)<\/text>/g)].map((m) => m[1])
  assert.deepEqual(kmLabels, ['0', '1', '2', '3', '4'])
  assert.match(svg, /<path class="vlak" d="M/)
  assert.match(svg, /<path class="lijn" d="M/)
  assert.doesNotMatch(svg, /#[0-9a-f]{3,6}\b|style=/i) // geen losse kleuren: alles via klassen en tokens
})

test('SVG: onder NAP met een min-teken, en een kort profiel met decimale km', () => {
  const svg = profielSvg({ afstand: [0, 400, 800], hoogte: [-5, -2, -4] })
  assert.match(svg, />−10</)
  assert.match(svg, /text-anchor="middle">0</)
  assert.match(svg, />0,2</)
})

test('ondergrond-stukken en nachtgrenzen; onbekende klassen en labels worden niet ingevoegd', () => {
  const svg = profielSvg({ afstand, hoogte }, {
    stukken: [{ van: 0, tot: 1500, klasse: 'onverhard' }, { van: 1500, tot: 4000, klasse: 'half' }, { van: 0, tot: 4000, klasse: 'x" onload="y' }],
    markeringen: [{ d: 2000, label: 'Nacht <1>' }, { d: 9999, label: 'buiten beeld' }],
  })
  assert.match(svg, /class="lijn lijn--onverhard"/)
  assert.match(svg, /class="lijn lijn--half"/)
  assert.doesNotMatch(svg, /onload/)
  assert.match(svg, /class="markering-tekst"[^>]*>Nacht &lt;1&gt;<\/text>/)
  assert.doesNotMatch(svg, /buiten beeld/)
})

test('te weinig punten: eerlijk geen profiel', () => {
  assert.equal(profielSvg({ afstand: [0], hoogte: [3] }), '<p class="leeg">Geen hoogteprofiel beschikbaar.</p>')
  assert.equal(profielSvg(null), '<p class="leeg">Geen hoogteprofiel beschikbaar.</p>')
  assert.equal(profielSvg({ afstand: [5, 5], hoogte: [1, 2] }), '<p class="leeg">Geen hoogteprofiel beschikbaar.</p>')
})

test('veel punten worden uitgedund, het laatste punt blijft', () => {
  const n = 5000
  const d = Array.from({ length: n }, (_, i) => i * 2)
  const svg = profielSvg({ afstand: d, hoogte: d.map((x) => x / 1000) })
  const lijn = /<path class="lijn" d="([^"]+)"/.exec(svg)[1]
  const punten = lijn.split(/[ML]/).filter(Boolean)
  assert.ok(punten.length < 600, `${punten.length} punten`)
  assert.equal(punten.at(-1).split(',')[0], '334.0') // breedte 340 − rechtermarge 6
})

test('profiel van de hele tocht: etappes achter elkaar met nachtgrenzen', () => {
  const { profiel, markeringen } = tochtProfiel([
    { hoogte: { afstand: [0, 1000, 2000], hoogte: [1, 5, 2] }, slaapplek: { id: 'a' } },
    { km: 3 }, // geen hoogtes: wel de afstand
    { hoogte: [{ d: 100, h: 2 }, { d: 1100, h: 8 }] },
  ])
  assert.deepEqual(profiel.afstand, [0, 1000, 2000, 5000, 6000])
  assert.deepEqual(profiel.hoogte, [1, 5, 2, 2, 8])
  assert.deepEqual(markeringen, [{ d: 2000, label: 'Nacht 1' }, { d: 5000, label: 'Dag 3' }])
})

test('punt onder de muis, met helling', () => {
  const p = puntOp({ afstand: [0, 100, 200, 300, 400], hoogte: [0, 1, 2, 3, 4] }, 0.5)
  assert.deepEqual(p, { d: 200, h: 2, helling: 1 })
  assert.equal(puntOp({ afstand: [0, 100], hoogte: [0, 1] }, 9).d, 100)
  assert.equal(puntOp({ afstand: [0], hoogte: [0] }, 0.5), null)
})
