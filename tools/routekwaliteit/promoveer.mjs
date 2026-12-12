// Slechte vondsten van de verkenner naar de vaste set (sets/gevonden.json): zo komt een fout die de verkenner
// één keer vond nooit meer ongemerkt terug. De vaste set groeit alleen; een geval eruit halen kan niet met deze
// tool (en hoort niet: zie de ratel in docs/ROUTEKWALITEIT-LUS.md, 3.5).
//
//   node tools/routekwaliteit/promoveer.mjs <verken-set.json> <uitmap> [max=5]
//
// Gepromoveerd wordt een geval zonder route, met een fout uit kwaliteit.js, via BRouter, of met een natuurgat
// boven 15%: de vijf met de hoogste prioriteit (tabel.mjs). Een op de vijf gaat naar de controleset (vast op het id).
import fs from 'node:fs'
import { lees, prioriteit } from './tabel.mjs'
import { toeval } from './maakset.mjs'

const GEVONDEN = new URL('sets/gevonden.json', import.meta.url)

export function kiesVondsten(uitslagen, max = 5) {
  return uitslagen.filter((u) => u.fout || u.oordeel === 'fout' || u.router === 'brouter' || u.natuurGat > 0.15)
    .sort((a, b) => prioriteit(b) - prioriteit(a) || (a.id < b.id ? -1 : 1)).slice(0, max)
}

const isMain = import.meta.url === `file://${process.argv[1]}`
if (isMain) {
  const [setPad, uit, max = '5'] = process.argv.slice(2)
  const set = JSON.parse(fs.readFileSync(setPad, 'utf8'))
  const perId = new Map(set.gevallen.map((g) => [g.id, g]))
  const gevonden = fs.existsSync(GEVONDEN) ? JSON.parse(fs.readFileSync(GEVONDEN, 'utf8')) : { versie: 'gevonden', gebieden: [], gevallen: [] }
  const al = new Set(gevonden.gevallen.map((g) => g.id))
  // eerst wat er al in staat (of niet in deze set zit) eruit, dan de beste kiezen: anders vullen oude vondsten de plekken
  const nieuw = kiesVondsten(lees(uit).filter((u) => !al.has(u.id) && perId.has(u.id)), +max)
  for (const u of nieuw) {
    const g = perId.get(u.id)
    const deel = toeval(u.id)() < 0.2 ? 'controle' : 'oefen'
    gevonden.gevallen.push({ ...g, deel, sinds: new Date().toISOString().slice(0, 10), reden: u.fout || u.fouten?.[0] || (u.router === 'brouter' ? 'via BRouter' : `natuurgat ${Math.round(u.natuurGat * 100)}%`) })
  }
  fs.writeFileSync(GEVONDEN, JSON.stringify(gevonden, null, 1))
  console.log(`${nieuw.length} nieuw in de vaste set (nu ${gevonden.gevallen.length}): ${nieuw.map((u) => u.id).join(', ') || 'geen'}`)
}
