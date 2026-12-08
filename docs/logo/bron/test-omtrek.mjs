// Controle van woff2.mjs: dezelfde tekst als paden en als echte letter (browser) over elkaar.
//   node docs/logo/bron/test-omtrek.mjs  → docs/logo/bron/test-omtrek.png
import { chromium } from 'playwright'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import fs from 'node:fs'
import { laadLettertype } from './woff2.mjs'

const HIER = path.dirname(fileURLToPath(import.meta.url))
const FONTS = path.resolve(HIER, '../../../public/fonts')
const regels = []
let y = 90
for (const [bestand, familie, gewichten] of [['literata-latin-variable.woff2', 'Literata', [400, 650, 800]], ['karla-latin-variable.woff2', 'Karla', [400, 700]]]) {
  const f = laadLettertype(path.join(FONTS, bestand))
  console.log(familie, 'upm', f.upm, 'assen', JSON.stringify(f.assen))
  for (const w of gewichten) {
    const schaal = 72 / f.upm
    let x = 20, d = ''
    for (const ch of 'nopav.es Rondje') { const t = f.teken(ch, { wght: w }, schaal, x, y); d += t.d; x += t.breedte }
    regels.push(`<path d="${d}" fill="rgba(200,0,0,.55)"/><text x="20" y="${y}" font-family="${familie}" font-weight="${w}" font-size="72" fill="rgba(0,0,200,.45)" style="font-variation-settings:'wght' ${w}">nopav.es Rondje</text>`)
    y += 100
  }
}
const css = `@font-face{font-family:Literata;font-weight:200 900;src:url(data:font/woff2;base64,${fs.readFileSync(FONTS + '/literata-latin-variable.woff2').toString('base64')})}@font-face{font-family:Karla;font-weight:200 800;src:url(data:font/woff2;base64,${fs.readFileSync(FONTS + '/karla-latin-variable.woff2').toString('base64')})}`
const b = await chromium.launch()
const p = await b.newPage({ viewport: { width: 760, height: y } })
await p.setContent(`<style>${css}</style><svg width="760" height="${y}">${regels.join('')}</svg>`)
await p.waitForTimeout(800)
await p.screenshot({ path: path.join(HIER, 'test-omtrek.png') })
await b.close()
