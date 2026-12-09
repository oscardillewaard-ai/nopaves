// Kampeerplanner: losse stukjes HTML uit paneel.js (puur, zonder DOM).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { winterHtml } from '../public/kamperen/paneel.js'

const voorstel = (status) => ({ voorstellen: [{ etappes: [{ slaapplek: { id: 'a' }, status }, { slaapplek: { id: 'b' }, status }, { slaapplek: null, status: null }] }] })

test('winter: melding van november tot en met maart als openingen onbekend zijn (testtocht 4)', () => {
  assert.match(winterHtml({ startdatum: '2027-11-12' }, voorstel('onbekend')), /In november zijn veel campings dicht\. Van 2 slaapplekken in deze voorstellen weten we niet of ze dan open zijn\./)
  assert.match(winterHtml({ startdatum: '2028-03-02' }, { voorstellen: [{ etappes: [{ slaapplek: { id: 'a' }, status: 'onbekend' }] }] }), /Van één slaapplek .* of hij dan open is/)
  assert.equal(winterHtml({ startdatum: '2027-11-12' }, voorstel('open')), '', 'alles bekend open')
  assert.equal(winterHtml({ startdatum: '2027-06-12' }, voorstel('onbekend')), '', 'zomer')
  assert.equal(winterHtml({ startdatum: null }, voorstel('onbekend')), '', 'zonder datum')
})
