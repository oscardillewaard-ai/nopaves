// Playwright-test van de kampeerplanner (kamperen.html), via de knoppen, tegen de echte bronnen (PDOK
// Locatieserver, de vooraf bewerkte graaf van de regio Delft).
//
//   python3 tools/serve.py &
//   CHROMIUM_PAD=/opt/pw-browsers/chromium node tests/test_web_kamperen.mjs <map voor screenshots> [mobiel|desktop]
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import path from 'node:path'
import fs from 'node:fs'

const [map = 'test-uitvoer/kamperen', soort = 'desktop'] = process.argv.slice(2)
fs.mkdirSync(map, { recursive: true })
const proxy = process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: 'localhost' } : undefined
const browser = await chromium.launch({ proxy, executablePath: process.env.CHROMIUM_PAD || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const mobiel = soort === 'mobiel'
const ctx = await browser.newContext({
  ...(mobiel ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 }),
  acceptDownloads: true,
})
const page = await ctx.newPage()
const fouten = []
page.on('console', (m) => m.type() === 'error' && !/Failed to load resource/.test(m.text()) && fouten.push(m.text()))
page.on('pageerror', (e) => fouten.push('PAGEERROR ' + e.message))
const basis = process.env.ONVERHARD_URL || 'http://localhost:8765/nopaves/'
const stap = (tekst) => console.log(`✓ ${soort} kamperen: ${tekst}`)
const foto = (naam) => page.screenshot({ path: path.join(map, `kamperen_${naam}_${soort}.png`) })

// ---- de vlag in de gewone app brengt je naar de planner ----
await page.goto(`${basis}?kamperen=1&graaf=vooraf`)
await page.waitForURL(/kamperen\.html\?graaf=vooraf/, { timeout: 15000 })
await page.waitForSelector('#telling b', { timeout: 30000 })
assert.match(await page.locator('#telling').textContent(), /van 468 slaapplekken/, 'de dataset is geladen (468 plekken)')
assert.match(await page.locator('.leaflet-control-attribution').textContent(), /Staatsbosbeheer/, 'bronvermelding openingsdata')
assert.match(await page.locator('.leaflet-control-attribution').textContent(), /OSM/, 'bronvermelding OpenStreetMap')
stap('?kamperen=1 opent de planner; 468 slaapplekken en de bronvermelding')

// ---- lege toestand: de hoofdknop vraagt om start en eind ----
// aria-disabled: voor Playwright 'niet actief', maar te klikken (met uitleg), zoals een gebruiker het ziet
await page.click('[data-actie="voorstellen"]', { force: true })
assert.match(await page.locator('#toast').textContent(), /start en een eind/, 'uitleg als start en eind ontbreken')
await foto('leeg')

// ---- opzet: start en eind zoeken, datum, één nacht ----
async function kies(wat, tekst) {
  await page.fill(`#z-${wat}`, tekst)
  await page.waitForSelector(`#r-${wat} li`, { timeout: 20000 })
  await page.locator(`#r-${wat} li`).first().click()
  await page.waitForSelector(`.plaats [data-actie="wis-plaats"][data-wat="${wat}"]`)
}
await kies('start', 'Delft')
await kies('eind', 'Maassluis')
await page.fill('#v-datum', '2027-06-05')
await page.locator('#v-datum').dispatchEvent('change')
await page.click('[data-actie="stap"][data-veld="nachten"][data-d="-1"]')
assert.equal(await page.locator('#o-nachten').textContent(), '1', 'één nacht')
// filter aan en uit: de telling verandert
const voor = await page.locator('#telling b').textContent()
await page.click('[data-actie="soort"][data-soort="Trekkersveld"]')
const zonderTv = await page.locator('#telling b').textContent()
assert.notEqual(voor, zonderTv, 'filter op soort verandert de telling')
await page.click('[data-actie="soort"][data-soort="Trekkersveld"]')
await foto('opzet')
stap('start en eind via de Locatieserver, datum, nachten en filter met telling')

// ---- voorstellen ----
await page.click('[data-actie="voorstellen"]')
await page.waitForSelector('.voorstel, .melding.fout', { timeout: 180000 })
const n = await page.locator('.voorstel').count()
assert.ok(n >= 1, `minstens één voorstel (${await page.locator('#links-inhoud').innerText()})`)
await foto('voorstellen')
if (!mobiel && n > 1) {
  await page.locator('#links-inhoud .kop').blur()
  await page.keyboard.press('2')
  assert.equal(await page.locator('.voorstel[aria-current="true"]').getAttribute('data-i'), '1', 'toets 2 kiest voorstel B')
  await page.click('[data-actie="vergelijk"]')
  await page.waitForSelector('#rechts-inhoud .vergelijk')
  stap('voorstellen naast elkaar en kiezen met de toetsen')
}
stap(`${n} voorstellen`)

// ---- dagplanning ----
await page.locator('[data-actie="plan-voorstel"]').first().click()
await page.waitForFunction(() => {
  const d = [...document.querySelectorAll('.dagknop')]
  return d.length >= 2 && d.every((x) => /km/.test(x.querySelector('.dagkm').textContent) || /Geen route/.test(x.textContent))
}, null, { timeout: 180000 })
assert.equal(await page.locator('.dagknop').count(), 2, 'één nacht = twee dagen')
assert.equal(await page.locator('.dagknop', { hasText: 'Geen route' }).count(), 0, 'elke dag heeft een route')
await page.waitForTimeout(800)
await foto('plan')
stap('voorstel uitgewerkt: twee dagen met route')

await page.click('.dagknop[data-i="0"]')
await page.waitForSelector('#rechts-inhoud .feiten')
assert.match(await page.locator('#rechts-titel').textContent(), /^Dag 1:/)
assert.ok(await page.locator('#rechts-inhoud .profiel, #rechts-inhoud .leeg').count() >= 1, 'hoogteprofiel (of eerlijk: geen profiel)')
await foto('dag1')
stap('details van dag 1: cijfers, strook en profiel')

// boekstatus
await page.click('#rechts-inhoud [data-actie="boekstatus"][data-s="aangevraagd"]')
assert.ok(await page.locator('.nacht .status.aangevraagd').count() === 1, 'de nacht staat op aangevraagd')
// rustdag erna en ongedaan maken
await page.click('#rechts-inhoud [data-actie="rustdag"]')
await page.waitForFunction(() => document.querySelectorAll('.dagknop').length === 3)
assert.match(await page.locator('.dagknop[data-i="1"]').textContent(), /Rustdag bij/)
if (mobiel) await page.click('[data-actie="ongedaan"]')
else {
  await page.locator('body').click({ position: { x: 5, y: 870 } }).catch(() => {})
  await page.keyboard.press('Control+z')
}
await page.waitForFunction(() => document.querySelectorAll('.dagknop').length === 2)
stap('boekstatus, rustdag en ongedaan maken')

// GPX
const [dl] = await Promise.all([page.waitForEvent('download'), page.click('.werkbalk [data-actie="gpx-alles"]')])
const gpx = fs.readFileSync(await dl.path(), 'utf8')
assert.match(dl.suggestedFilename(), /\.gpx$/)
assert.equal((gpx.match(/<trk>/g) || []).length, 2, 'een track per dag')
assert.match(gpx, /<wpt /, 'de slaapplek als waypoint')
stap('GPX van de hele tocht: twee tracks en de slaapplek')

// boeken
await page.click('.werkbalk [data-actie="boeken"]')
await page.waitForSelector('#rechts-inhoud .boekkeuze')
assert.match(await page.locator('#rechts-titel').textContent(), /Boeken/)
assert.match(await page.locator('#rechts-inhoud').textContent(), /ziet niet of er plek is/, 'eerlijk: geen live beschikbaarheid')
const mail = page.locator('#rechts-inhoud a[href^="mailto:"]')
if (await mail.count()) assert.match(await mail.first().getAttribute('href'), /subject=Reservering/)
await foto('boeken')
stap('boekingen: status per nacht en een klaargezette mail')

// checklist
await page.click('.werkbalk [data-actie="checklist"]')
await page.waitForSelector('#rechts-inhoud .checklist input')
await page.locator('#rechts-inhoud .checklist input').first().check()
stap('checklist met vinkjes')

// Esc sluit de details
if (!mobiel) {
  await page.keyboard.press('Escape')
  await page.waitForFunction(() => document.getElementById('kamp').dataset.rechts === 'dicht')
  stap('Esc sluit de details')
}

// de link brengt dezelfde tocht terug
const url = page.url()
assert.match(url, /#tocht=/)
const p2 = await ctx.newPage()
await p2.goto(url)
await p2.waitForFunction(() => document.querySelectorAll('.dagknop').length === 2, null, { timeout: 120000 })
assert.match(await p2.locator('.kop').textContent(), /→/)
await p2.close()
stap('de link opent dezelfde tocht')

assert.deepEqual(fouten, [], 'geen fouten in de console')
await browser.close()
console.log(`klaar (${soort})`)
