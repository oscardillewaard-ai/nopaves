// De service worker moet elk bestand van de app in zijn schil hebben, anders werkt de app offline half
// (zo ontbraken themas.css, thema.js en weergave.js bijna). Volgt de imports vanaf app.js en kamperen/ui.js,
// en de stylesheets en scripts in index.html en kamperen.html.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'

const PUBLIC = path.join(import.meta.dirname, '..', 'public')
const lees = (f) => readFileSync(path.join(PUBLIC, f), 'utf8')

function schil() {
  const sw = lees('sw.js')
  const lijst = sw.slice(sw.indexOf('const SHELL = ['), sw.indexOf(']', sw.indexOf('const SHELL = [')))
  return new Set([...lijst.matchAll(/'([^']+)'/g)].map((m) => m[1]))
}

function imports(start) {
  const gezien = new Set()
  const rij = [start]
  while (rij.length) {
    const f = rij.pop()
    if (gezien.has(f)) continue
    gezien.add(f)
    const bron = lees(f)
    for (const m of bron.matchAll(/(?:^|\n)\s*(?:import|export)\s[^'"]*?['"](\.{1,2}\/[^'"]+)['"]|(?:^|\n)\s*import\s+['"](\.{1,2}\/[^'"]+)['"]/g)) {
      const doel = path.posix.normalize(path.posix.join(path.posix.dirname(f), m[1] || m[2]))
      rij.push(doel)
    }
  }
  return gezien
}

test('service worker: elke module van de app staat in de schil', () => {
  const s = schil()
  const nodig = new Set([...imports('app.js'), ...imports('kamperen/ui.js')])
  const mist = [...nodig].filter((f) => !s.has(f) && !f.startsWith('vendor/'))
  assert.deepEqual(mist, [], `ontbreekt in sw.js: ${mist.join(', ')}`)
})

test('service worker: stylesheets en scripts uit de html staan in de schil', () => {
  const s = schil()
  for (const html of ['index.html', 'kamperen.html']) {
    const h = lees(html)
    for (const m of h.matchAll(/(?:href|src)="(?!https?:|#|data:)\.?\/?([^"?#]+\.(?:css|js))"/g)) assert.ok(s.has(m[1]), `${html}: ${m[1]} ontbreekt in sw.js`)
  }
})

test('service worker: nieuwe cachenaam begint met paadjes-, en ruimt die van Nopav.es op', () => {
  const sw = lees('sw.js')
  assert.match(sw, /const CACHE = 'paadjes-app-v\d+'/)
  assert.match(sw, /startsWith\('nopaves-app-'\)/)
  assert.doesNotMatch(sw, /startsWith\('onverhard/, 'nooit caches van Tezt opruimen')
})
