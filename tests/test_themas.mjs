// De zes thema's van Paadjes halen de contrasteisen (WCAG 2.1) en blijven uit elkaar bij kleurenblindheid.
// Meetscript: tools/ontwerp/themacontrast.mjs; leidraad: docs/MERK-PAADJES.md, hoofdstuk 2.
import test from 'node:test'
import assert from 'node:assert/strict'
import { leesThemas, meet } from '../tools/ontwerp/themacontrast.mjs'
import { KAART, kiesRand, contrastTussen } from '../public/kaarttokens.js'

const themas = leesThemas()

test('zes thema\'s, elk met een kaart die bestaat', () => {
  assert.deepEqual(Object.keys(themas).sort(), ['bos', 'duin', 'heide', 'tent', 'veldboek', 'zon'])
  for (const [naam, t] of Object.entries(themas)) assert.ok(KAART[t['kaart-variant']], `${naam}: kaart ${t['kaart-variant']}`)
})

for (const [naam, t] of Object.entries(themas)) {
  test(`${naam}: tekst, focus, routelijnen en klassen halen de eisen`, () => {
    const u = meet(naam, t)
    assert.deepEqual(u.fouten, [], u.fouten.join('\n'))
  })
}

test('kiesRand: licht om een donkere lijn, donker om een lichte, op de lichte kaart', () => {
  assert.equal(kiesRand('#5A2A6E', KAART.licht), '#FFFFFF')
  assert.equal(kiesRand('#C98A12', KAART.licht), '#26291F')
  assert.ok(contrastTussen('#000000', '#FFFFFF') > 20)
})
