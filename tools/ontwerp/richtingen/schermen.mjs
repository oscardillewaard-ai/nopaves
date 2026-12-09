// Schermafbeeldingen van de ECHTE app met een richting erin geladen (C1), naar docs/ui-richtingen/.
//   python3 tools/serve.py 8790 &   en dan   node tools/ontwerp/richtingen/schermen.mjs [huidig,veldboek-af,overdruk,kaarthouder]
// De css komt ná styles.css (zelfde effect als addStyleTag, maar vóór de app start, zodat app.js de
// klassekleuren uit de tokens leest); <naam>.kaart.mjs wordt over KAART/ROUTE uit kaarttokens.js gelegd.
// public/ verandert niet. Telefoon 390 × 844 en pc 1440 × 900, deviceScaleFactor 2.
import { chromium } from 'playwright'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HIER = path.dirname(fileURLToPath(import.meta.url))
const BASIS = process.env.NOPAVES_URL || 'http://localhost:8790/nopaves/'
const UIT = path.resolve(HIER, '../../../docs/ui-richtingen')
fs.mkdirSync(UIT, { recursive: true })
const namen = (process.argv[2] || 'huidig,veldboek-af,overdruk,kaarthouder').split(',')
const START = '#p=52.0116,4.3571&rondje=10'
const browser = await chromium.launch()

const klaar = (page) => page.waitForFunction(() => (!document.getElementById('resultaat').hidden && !window.onverhard.bezig()) || !document.getElementById('fout').hidden, null, { timeout: 180000 })
const rust = (page, ms = 1500) => page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {}).then(() => page.waitForTimeout(ms))

async function richtingLaden(ctx, naam) {
  if (naam === 'huidig') return
  const css = fs.readFileSync(path.join(HIER, '_basis.css'), 'utf8') + '\n' + fs.readFileSync(path.join(HIER, `${naam}.css`), 'utf8')
  await ctx.route('**/nopaves/styles.css', async (route) => {
    const r = await route.fetch()
    await route.fulfill({ response: r, body: (await r.text()) + '\n/* richting */\n' + css, headers: { ...r.headers(), 'content-type': 'text/css' } })
  })
  const kaart = path.join(HIER, `${naam}.kaart.mjs`)
  if (fs.existsSync(kaart)) {
    const over = await import(kaart)
    const code = `\n;(() => { const over = ${JSON.stringify({ KAART: over.KAART || {}, ROUTE: over.ROUTE || {} })}
      const meng = (doel, bron) => { for (const [k, v] of Object.entries(bron)) { if (v && typeof v === 'object' && !Array.isArray(v) && doel[k] && typeof doel[k] === 'object') meng(doel[k], v); else doel[k] = v } }
      for (const t of ['licht', 'donker']) { if (over.KAART[t]) meng(KAART[t], over.KAART[t]); if (over.ROUTE[t]) meng(ROUTE[t], over.ROUTE[t]) } })()\n`
    await ctx.route('**/nopaves/kaarttokens.js', async (route) => {
      const r = await route.fetch()
      await route.fulfill({ response: r, body: (await r.text()) + code, headers: { ...r.headers(), 'content-type': 'text/javascript' } })
    })
  }
}

/** De route (en de alternatieven) passend in het stuk kaart dat je ziet. */
async function routeInBeeld(page, pc) {
  await page.evaluate((pc) => {
    const k = window.onverhard.kaart
    let b = null
    k.eachLayer((l) => { if (l.getLatLngs && l.getBounds && !l.options.fill) { const g = l.getBounds(); if (g.isValid()) b = b ? b.extend(g) : L.latLngBounds(g.getSouthWest(), g.getNorthEast()) } })
    if (b) k.fitBounds(b, pc ? { paddingTopLeft: [440, 30], paddingBottomRight: [80, 30], animate: false } : { padding: [24, 24], animate: false })
  }, pc)
}
async function winkelsUit(page) {
  const knop = page.getByRole('button', { name: /^Winkel/ })
  if (await knop.count()) { if ((await knop.getAttribute('aria-pressed')) === 'true') await knop.click() }
}

async function telefoon(naam, thema) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: thema === 'donker' ? 'dark' : 'light', locale: 'nl-NL' })
  await richtingLaden(ctx, naam)
  const page = await ctx.newPage()
  const beelden = []
  if (thema === 'licht') {
    await page.goto(BASIS)
    await page.waitForSelector('.maplibregl-canvas', { timeout: 20000 })
    await rust(page, 2500)
    beelden.push(await page.screenshot())
  }
  await page.goto(BASIS + START + '&plan=1')
  await klaar(page)
  await rust(page, 1500)
  await winkelsUit(page)
  if (thema === 'licht') {
    await routeInBeeld(page, false)
    await rust(page, 2000)
    beelden.push(await page.screenshot())
  }
  await page.evaluate(() => window.onverhard.sheet.zet('half'))
  await page.waitForTimeout(600)
  await routeInBeeld(page, false)
  await rust(page, 2000)
  beelden.push(await page.screenshot())
  await ctx.close()
  return beelden
}
async function pc(naam) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, colorScheme: 'light', locale: 'nl-NL' })
  await richtingLaden(ctx, naam)
  const page = await ctx.newPage()
  await page.goto(BASIS + START + '&plan=1')
  await klaar(page)
  await rust(page, 1500)
  await winkelsUit(page)
  await routeInBeeld(page, naam !== 'huidig')
  await rust(page, 2500)
  const b = await page.screenshot()
  await ctx.close()
  return b
}
/** Een paar telefoonbeelden naast elkaar op één vel. */
async function vel(beelden, onderschriften, uit) {
  const page = await browser.newPage({ viewport: { width: beelden.length * 406 + 16, height: 844 + 56 }, deviceScaleFactor: 2 })
  const html = `<body style="margin:0;background:#D7D9CE;font:600 14px system-ui,sans-serif;color:#26291F;display:flex;gap:16px;padding:16px 16px 0">
    ${beelden.map((b, i) => `<figure style="margin:0;width:390px"><img src="data:image/png;base64,${b.toString('base64')}" style="width:390px;height:844px;display:block;border-radius:6px"><figcaption style="padding:8px 2px">${onderschriften[i]}</figcaption></figure>`).join('')}</body>`
  await page.setContent(html)
  await page.waitForTimeout(300)
  await page.screenshot({ path: uit })
  await page.close()
}

for (const naam of namen) {
  const licht = await telefoon(naam, 'licht')
  const donker = await telefoon(naam, 'donker')
  await vel([...licht, ...donker], ['Begin, nog geen start', 'Rondje gepland (piek)', 'Rondje (half)', 'Rondje (half), donker'], path.join(UIT, `${naam}-telefoon.png`))
  fs.writeFileSync(path.join(UIT, `${naam}-pc.png`), await pc(naam))
  console.log('klaar', naam)
}
await browser.close()
