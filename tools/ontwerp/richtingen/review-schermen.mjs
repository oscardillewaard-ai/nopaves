// Eén ronde schermafbeeldingen van de huidige app voor docs/UI-REVIEW.md (C1).
//   python3 tools/serve.py 8790 &   en dan   node tools/ontwerp/richtingen/review-schermen.mjs
// Telefoon 390 × 844 en pc 1440 × 900, deviceScaleFactor 1 (alleen voor de review).
// Schrijft naar docs/ui-review/voor/ (of UITVOER=docs/ui-review/na) en meet tegelijk een paar dingen
// (toegankelijke namen, maten, rekentijd) naar metingen.json in die map. CHROMIUM_PAD: eigen Chromium.
import { chromium } from 'playwright'
import fs from 'node:fs'
import path from 'node:path'

const BASIS = process.env.NOPAVES_URL || 'http://localhost:8790/nopaves/'
const MAP = path.resolve(process.env.UITVOER || 'docs/ui-review/voor')
fs.mkdirSync(MAP, { recursive: true })
const metingen = {}
const browser = await chromium.launch(process.env.CHROMIUM_PAD ? { executablePath: process.env.CHROMIUM_PAD } : {})

const klaar = (page, timeout = 180000) => page.waitForFunction(() => (!document.getElementById('resultaat').hidden && !window.onverhard.bezig()) || !document.getElementById('fout').hidden, null, { timeout })
const rust = (page, ms = 1500) => page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {}).then(() => page.waitForTimeout(ms))

async function context(toestel, thema) {
  const telefoon = toestel === 'telefoon'
  const ctx = await browser.newContext({
    viewport: telefoon ? { width: 390, height: 844 } : { width: 1440, height: 900 },
    deviceScaleFactor: 1, isMobile: telefoon, hasTouch: telefoon, colorScheme: thema === 'donker' ? 'dark' : 'light', locale: 'nl-NL',
  })
  const page = await ctx.newPage()
  const foto = async (naam) => {
    await page.screenshot({ path: path.join(MAP, `${toestel}-${naam}.png`) })
    console.log('foto', toestel, naam)
  }
  return { ctx, page, foto, telefoon }
}
const stap = async (naam, fn) => {
  try { await fn() } catch (e) { console.log('MIS', naam, e.message.split('\n')[0]); metingen[`fout ${naam}`] = e.message.split('\n')[0] }
}
/** Tik op de kaart op deze plek (zoals een gebruiker). */
async function tikOpKaart(page, lat, lon) {
  const p = await page.evaluate(([a, b]) => { const pt = window.onverhard.kaart.latLngToContainerPoint([a, b]); const r = document.getElementById('kaart').getBoundingClientRect(); return { x: pt.x + r.left, y: pt.y + r.top } }, [lat, lon])
  await page.mouse.click(p.x, p.y)
}

// ---------------- telefoon, licht ----------------
{
  const { ctx, page, foto } = await context('telefoon', 'licht')
  await stap('begin', async () => {
    await page.goto(BASIS)
    await page.waitForSelector('.maplibregl-canvas', { timeout: 20000 })
    await rust(page, 2500)
    await foto('01-begin-licht')
    metingen.sheetBegin = await page.evaluate(() => ({ venster: innerHeight, sheet: Math.round(document.getElementById('paneel').getBoundingClientRect().height) }))
    // toegankelijke namen van de kop en de bediening
    metingen.aria = await page.locator('body').ariaSnapshot()
    metingen.knopVraagteken = await page.getByRole('button', { name: '?', exact: true }).count()
    metingen.knopUitleg = await page.getByRole('button', { name: 'Uitleg' }).count()
    metingen.planknop = await page.evaluate(() => { const b = document.getElementById('planKnop'); const s = getComputedStyle(b); return { tekst: b.textContent, disabled: b.disabled, kleur: s.color, achtergrond: s.backgroundColor, rand: s.borderColor, title: b.title, describedby: b.getAttribute('aria-describedby') } })
    metingen.zoom = await page.evaluate(() => [window.onverhard.kaart.getZoom(), window.onverhard.kaart.getCenter()])
  })
  await stap('water', async () => {
    // start midden in het IJsselmeer, met een echte tik
    await page.waitForTimeout(500)
    await tikOpKaart(page, 52.78, 5.33)
    await page.waitForTimeout(1200)
    await foto('02-start-in-ijsselmeer')
    metingen.waterStart = await page.evaluate(() => ({ fout: document.getElementById('fout').hidden ? null : document.getElementById('fout').textContent, start: document.getElementById('startregel').innerText, plan: document.getElementById('planKnop').disabled }))
    const t0 = Date.now()
    // sinds C3 weigert de app een start in het water meteen; dan valt er niets te plannen
    if (!(await page.locator('#planKnop').isDisabled())) {
      await page.click('#planKnop')
      await klaar(page, 120000).catch(() => {})
    }
    metingen.waterFoutNaMs = Date.now() - t0
    await rust(page, 800)
    metingen.waterFout = await page.evaluate(() => document.getElementById('fout').textContent)
    await foto('03-fout-water')
  })
  await stap('delft', async () => {
    await page.goto(BASIS + '#p=52.0116,4.3571&rondje=10')
    await rust(page, 2000)
    await foto('04-start-delft')
    metingen.sheetMetStart = await page.evaluate(() => Math.round(document.getElementById('paneel').getBoundingClientRect().height))
  })
  await stap('meer', async () => {
    await page.click('#soortkeuze [data-soort="meer"]')
    await page.waitForTimeout(500)
    await foto('05-meer')
    await page.click('#soortkeuze [data-soort="rondje"]')
  })
  await stap('voorkeuren', async () => {
    await page.click('#voorkeurregel')
    await page.waitForTimeout(600)
    await foto('06-instellingen')
    await page.click('#voorkeurenDicht')
  })
  await stap('rondje', async () => {
    const t0 = Date.now()
    await page.click('#planKnop')
    await page.waitForTimeout(400)
    await foto('07-rekenen-delft')
    await klaar(page)
    metingen.rondjeDelftMs = Date.now() - t0
    await rust(page, 2500)
    await foto('08-rondje-piek')
    await page.evaluate(() => window.onverhard.sheet.zet('half'))
    await rust(page, 1500)
    await foto('09-rondje-half')
    await page.evaluate(() => window.onverhard.sheet.zet('vol'))
    await rust(page, 1000)
    await foto('10-rondje-vol')
  })
  await stap('ab', async () => {
    await page.goto(BASIS + '#p=52.0116,4.3571;52.0175,4.3925&plan=1')
    await klaar(page)
    await rust(page, 2500)
    await page.evaluate(() => window.onverhard.sheet.zet('half'))
    await rust(page, 1500)
    await foto('11-a-naar-b-half')
  })
  await stap('station', async () => {
    await page.goto(BASIS + '#p=52.0116,4.3571&station=12&plan=1')
    await klaar(page)
    await rust(page, 2500)
    await foto('12-station-piek')
  })
  await stap('lange naam', async () => {
    await page.goto(BASIS + '#p=52.0116,4.3571&rondje=10')
    await rust(page, 1200)
    await page.click('[data-start="zoek"]')
    await page.fill('#zoek', 'Nationaal Park Utrechtse Heuvelrug')
    await page.waitForSelector('#zoekresultaten button', { timeout: 15000 })
    await page.waitForTimeout(600)
    await foto('13-zoeken')
    await page.click('#zoekresultaten button')
    await rust(page, 1500)
    await foto('14-lange-naam')
  })
  await stap('lang rekenen buiten de graaf', async () => {
    // buiten de vooraf bewerkte graaf: tegels, BGT en BRouter; hoe lang zie je alleen het poppetje?
    await page.goto(BASIS + '#p=52.0890,5.1640&rondje=10')
    await rust(page, 1500)
    const t0 = Date.now()
    await page.click('#planKnop')
    await page.waitForTimeout(3000)
    await foto('15-rekenen-3s')
    metingen.rekenTekstZichtbaar = await page.evaluate(() => ({ piekbalk: document.getElementById('piekbalk').innerText, status: document.getElementById('status').textContent, statusZichtbaar: getComputedStyle(document.getElementById('status')).clip }))
    await page.waitForTimeout(9000)
    await foto('16-rekenen-12s')
    await klaar(page, 240000).catch(() => {})
    metingen.rondjeUtrechtMs = Date.now() - t0
    metingen.eersteUtrechtMs = await page.evaluate(() => window.onverhard.eersteMs())
  })
  await stap('offline', async () => {
    await page.goto(BASIS + '#p=52.3600,4.8800&rondje=10')
    await rust(page, 1500)
    await ctx.setOffline(true)
    await page.click('#planKnop')
    await klaar(page, 60000).catch(() => {})
    await page.waitForTimeout(800)
    await foto('17-offline')
    metingen.offline = await page.evaluate(() => document.getElementById('fout').hidden ? '(geen fout)' : document.getElementById('fout').textContent)
    await ctx.setOffline(false)
  })
  await stap('uitleg', async () => {
    await page.goto(BASIS + '#p=52.0116,4.3571&rondje=10')
    await rust(page, 1000)
    await page.click('#uitleg')
    await page.waitForTimeout(500)
    await foto('18-uitleg')
  })
  await ctx.close()
}

// ---------------- telefoon, donker ----------------
{
  const { ctx, page, foto } = await context('telefoon', 'donker')
  await stap('donker', async () => {
    await page.goto(BASIS)
    await page.waitForSelector('.maplibregl-canvas', { timeout: 20000 })
    await rust(page, 2500)
    await foto('19-begin-donker')
    await page.goto(BASIS + '#p=52.0116,4.3571&rondje=10&plan=1')
    await klaar(page)
    await rust(page, 2500)
    await page.evaluate(() => window.onverhard.sheet.zet('half'))
    await rust(page, 1500)
    await foto('20-rondje-half-donker')
  })
  await ctx.close()
}

// ---------------- pc ----------------
for (const thema of ['licht', 'donker']) {
  const { ctx, page, foto } = await context('pc', thema)
  await stap(`pc ${thema}`, async () => {
    if (thema === 'licht') {
      await page.goto(BASIS)
      await page.waitForSelector('.maplibregl-canvas', { timeout: 20000 })
      await rust(page, 2500)
      await foto('01-begin-licht')
      metingen.pcPaneel = await page.evaluate(() => { const m = document.getElementById('paneel'); const kinderen = [...m.children].filter((c) => c.offsetParent); const onder = Math.max(...kinderen.map((c) => c.getBoundingClientRect().bottom)); return { paneelHoogte: Math.round(m.getBoundingClientRect().height), inhoudTot: Math.round(onder) } })
      // toetsenbord: tab door de eerste elementen en kijk waar de focus is
      const focus = []
      for (let i = 0; i < 12; i++) {
        await page.keyboard.press('Tab')
        focus.push(await page.evaluate(() => { const a = document.activeElement; return `${a.tagName.toLowerCase()}${a.id ? '#' + a.id : ''} "${(a.getAttribute('aria-label') || a.textContent || '').trim().slice(0, 30)}"` }))
        if (i === 5) await foto('02-toetsenbord-focus')
      }
      metingen.tabvolgorde = focus
      await page.goto(BASIS + '#p=52.0116,4.3571&rondje=10')
      await rust(page, 2000)
      await foto('03-start-delft')
      await page.click('#soortkeuze [data-soort="meer"]')
      await page.waitForTimeout(500)
      await foto('04-meer')
      await page.click('#soortkeuze [data-soort="rondje"]')
      await page.click('#planKnop')
      await page.waitForTimeout(300)
      await foto('05-rekenen')
      await klaar(page)
      await rust(page, 2500)
      await foto('06-rondje-licht')
      await page.goto(BASIS + '#p=52.0116,4.3571;52.0175,4.3925&plan=1')
      await klaar(page)
      await rust(page, 2500)
      await foto('07-a-naar-b')
    } else {
      await page.goto(BASIS + '#p=52.0116,4.3571&station=12&plan=1')
      await klaar(page)
      await rust(page, 2500)
      await foto('08-station-donker')
    }
  })
  await ctx.close()
}
await browser.close()
fs.writeFileSync(path.join(MAP, 'metingen.json'), JSON.stringify(metingen, null, 2))
console.log('klaar')
