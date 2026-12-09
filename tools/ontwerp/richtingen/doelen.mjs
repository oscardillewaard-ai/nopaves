// Aanraakdoelen per richting (C1): alles wat je in het paneel en op de kaart aantikt, kleiner dan 44 × 44 px?
// En de hoogte van het paneel in de begintoestand op de telefoon.
//   python3 tools/serve.py 8790 &   en dan   node tools/ontwerp/richtingen/doelen.mjs
// RICHTINGEN=huidig meet alleen de app zoals hij is (sinds C3 is veldboek-af daarin verwerkt); CHROMIUM_PAD: eigen Chromium.
import { chromium } from 'playwright'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HIER = path.dirname(fileURLToPath(import.meta.url))
const BASIS = process.env.NOPAVES_URL || 'http://localhost:8790/nopaves/'
const browser = await chromium.launch(process.env.CHROMIUM_PAD ? { executablePath: process.env.CHROMIUM_PAD } : {})
const meet = (page) => page.evaluate(() => [...document.querySelectorAll('#paneel button, #paneel input, #paneel select, #paneel summary, .leaflet-control a, .kaartlagen button')]
  .filter((e) => e.offsetParent && e.getBoundingClientRect().width > 0 && !e.closest('details:not([open]) > :not(summary)'))
  .map((e) => { const r = e.getBoundingClientRect(); return `${(e.id || e.getAttribute('aria-label') || e.textContent.trim() || e.className).toString().slice(0, 24)} ${Math.round(r.width)}×${Math.round(r.height)}` })
  .filter((x) => { const [b, h] = x.split(' ').pop().split('×').map(Number); return b < 44 || h < 44 }))
for (const naam of (process.env.RICHTINGEN || 'huidig,veldboek-af,overdruk,kaarthouder').split(',')) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
  if (naam !== 'huidig') {
    const css = fs.readFileSync(path.join(HIER, '_basis.css'), 'utf8') + fs.readFileSync(path.join(HIER, `${naam}.css`), 'utf8')
    await ctx.route('**/nopaves/styles.css', async (route) => { const r = await route.fetch(); await route.fulfill({ response: r, body: (await r.text()) + css }) })
  }
  const page = await ctx.newPage()
  await page.goto(BASIS)
  await page.waitForTimeout(2500)
  const sheet = await page.evaluate(() => Math.round(document.getElementById('paneel').getBoundingClientRect().height))
  const begin = await meet(page)
  await page.goto(BASIS + '#p=52.0116,4.3571&rondje=10&plan=1')
  await page.waitForFunction(() => !document.getElementById('resultaat').hidden && !window.onverhard.bezig(), null, { timeout: 120000 })
  await page.evaluate(() => window.onverhard.sheet.zet('vol'))
  await page.waitForTimeout(800)
  const resultaat = await meet(page)
  console.log(`${naam}: paneel ${sheet}/844 px (${Math.round((100 * sheet) / 844)}%)\n  begin < 44: ${begin.join(', ') || 'geen'}\n  resultaat < 44: ${resultaat.join(', ') || 'geen'}`)
  await ctx.close()
}
await browser.close()
