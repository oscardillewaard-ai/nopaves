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

// ---- varianten van dag 1 naast elkaar (B4), GPX per variant ----
if (mobiel && await page.locator('[data-actie="sluit-details"]').isVisible()) await page.click('[data-actie="sluit-details"]')
await page.click('.dagknop[data-i="0"]')
await page.waitForSelector('#rechts-inhoud [data-actie="vergelijk-varianten"]')
await page.click('#rechts-inhoud [data-actie="vergelijk-varianten"]')
await page.waitForSelector('#rechts-inhoud .varianten li, #rechts-inhoud .melding.fout', { timeout: 180000 })
const nVar = await page.locator('#rechts-inhoud .varianten li').count()
assert.equal(nVar, 3, 'drie varianten')
assert.match(await page.locator('#rechts-inhoud .varianten').textContent(), /anders dan A/, 'verschil met A staat erbij')
const [dlV] = await Promise.all([page.waitForEvent('download'), page.click('#rechts-inhoud [data-actie="gpx-variant"][data-k="1"]')])
assert.match(fs.readFileSync(await dlV.path(), 'utf8'), /<trk>/, 'GPX van variant B')
await page.click('#rechts-inhoud [data-actie="kies-variant"][data-k="2"]')
await page.waitForSelector('#rechts-inhoud [data-actie="kies-variant"][data-k="2"][aria-pressed="true"]', { timeout: 60000 })
await foto('varianten')
stap('varianten van een dag: drie naast elkaar, GPX van B, C gekozen')

// ---- verslepen (B10): de greep op dag 2 verlegt de route, weghalen zet hem terug ----
if (mobiel && await page.locator('[data-actie="sluit-details"]').isVisible()) await page.click('[data-actie="sluit-details"]')
await page.click('.dagknop[data-i="1"]')
if (mobiel && await page.locator('[data-actie="sluit-details"]').isVisible()) await page.click('[data-actie="sluit-details"]')
const greep = page.locator('.routegreep')
await greep.waitFor({ timeout: 10000 })
const kmVoor = await page.locator('.dagknop[data-i="1"] .dagkm').textContent()
const gb = await greep.boundingBox()
await page.mouse.move(gb.x + gb.width / 2, gb.y + gb.height / 2)
await page.mouse.down()
for (let k = 1; k <= 8; k++) await page.mouse.move(gb.x + gb.width / 2 + k * 8, gb.y + gb.height / 2 - k * 10)
await page.mouse.up()
await page.waitForFunction((voor) => {
  const el = document.querySelector('.dagknop[data-i="1"] .dagkm')
  return el && /km/.test(el.textContent) && el.textContent !== voor
}, kmVoor, { timeout: 120000 })
// na het slepen opent de app de dag zelf (op de telefoon over het blad heen); anders de dag aantikken
if (!await page.locator('#rechts-inhoud [data-actie="weg-via"]').isVisible()) await page.click('.dagknop[data-i="1"]')
await page.waitForSelector('#rechts-inhoud [data-actie="weg-via"]')
await page.click('#rechts-inhoud [data-actie="weg-via"]')
await page.waitForFunction((voor) => document.querySelector('.dagknop[data-i="1"] .dagkm').textContent === voor, kmVoor, { timeout: 120000 })
stap(`verslepen: de route van dag 2 via een gesleept punt (${kmVoor.trim()} werd anders) en weer terug`)

// ---- offline klaarzetten (B9): de tocht opent zonder te rekenen ----
if (mobiel && await page.locator('[data-actie="sluit-details"]').isVisible()) await page.click('[data-actie="sluit-details"]')
await page.click('#links-inhoud [data-actie="offline"]')
await page.waitForSelector('#links-inhoud .offline', { timeout: 10000 })
assert.match(await page.locator('#links-inhoud .offline').textContent(), /Offline klaar sinds/)
const pOff = await ctx.newPage()
let gerouteerd = 0
await pOff.route(/\.npg\.gz|brouter|actueel\.json|api\.pdok\.nl\/lv\/bgt/, (r) => { gerouteerd++; return r.abort() })
await pOff.goto(page.url())
await pOff.waitForFunction(() => {
  const d = [...document.querySelectorAll('.dagknop')]
  return d.length === 2 && d.every((x) => /km/.test(x.querySelector('.dagkm').textContent))
}, null, { timeout: 60000 })
assert.match(await pOff.locator('#links-inhoud .offline').textContent(), /Offline klaar/)
await pOff.close()
stap(`offline klaargezet: de tocht opent met routes zonder router of graaf (${gerouteerd} verzoeken tegengehouden)`)

// ---- lus vanaf de auto (B2) ----
async function nieuwePagina() {
  const c = await browser.newContext({
    ...(mobiel ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 }),
    acceptDownloads: true,
  })
  const p = await c.newPage()
  p.on('console', (m) => m.type() === 'error' && !/Failed to load resource/.test(m.text()) && fouten.push(m.text()))
  p.on('pageerror', (e) => fouten.push('PAGEERROR ' + e.message))
  await p.goto(`${basis}kamperen.html?graaf=vooraf`)
  await p.waitForSelector('#telling b', { timeout: 30000 })
  return p
}
const dagenKlaar = (p) => p.waitForFunction(() => {
  const d = [...document.querySelectorAll('.dagknop')]
  return d.length >= 1 && d.every((x) => /km/.test(x.querySelector('.dagkm').textContent) || /Geen route/.test(x.textContent))
}, null, { timeout: 240000 })
const pl = await nieuwePagina()
await pl.click('[data-actie="modus"][data-modus="lus"]')
assert.match(await pl.locator('#k-waar').textContent(), /auto/, 'lus: vraagt waar de auto staat')
await pl.click('[data-actie="voorstellen"]', { force: true })
assert.match(await pl.locator('#toast').textContent(), /auto/, 'uitleg als de auto ontbreekt')
await pl.fill('#z-start', 'Delft')
await pl.waitForSelector('#r-start li', { timeout: 20000 })
await pl.locator('#r-start li').first().click()
await pl.waitForSelector('[data-actie="stap"][data-veld="dagKm"]')
assert.match(await pl.locator('#links-inhoud').textContent(), /Parkeer/, 'parkeersuggestie of eerlijk: niet geladen')
await pl.click('[data-actie="stap"][data-veld="nachten"][data-d="-1"]')
await pl.click('[data-actie="voorstellen"]')
await pl.waitForSelector('.voorstel', { timeout: 60000 })
assert.match(await pl.locator('#links-inhoud .uitleg').first().textContent(), /Rondje vanaf/)
const nachtNaam = (await pl.locator('.nachtlijst li span:nth-child(2)').first().textContent()).split(/\s{2,}|Trekkersveld|Groene Boekje|Camping/)[0].trim()
await pl.locator('[data-actie="plan-voorstel"]').first().click()
await dagenKlaar(pl)
assert.equal(await pl.locator('.dagknop').count(), 2, 'lus met één nacht: twee dagen')
assert.equal(await pl.locator('.dagknop', { hasText: 'Geen route' }).count(), 0)
assert.match(await pl.locator('.kop').textContent(), /Rondje vanaf/)
assert.match(await pl.locator('.dagknop[data-i="1"] .dagtitel').textContent(), /Delft$/, 'de laatste dag eindigt bij de auto')
assert.match(await pl.locator('#links-inhoud').textContent(), /dubbel gelopen/, 'hoeveel je dubbel loopt')
await pl.waitForTimeout(600)
await pl.screenshot({ path: path.join(map, `kamperen_lus_${soort}.png`) })
stap(`lus vanaf de auto: voorstel, twee dagen terug naar de auto (nacht bij ${nachtNaam})`)

// ---- vaste camping met dagrondjes (B2) ----
await pl.click('[data-actie="naar-voorstellen"]')
await pl.click('[data-actie="naar-opzet"]')
await pl.click('[data-actie="modus"][data-modus="vast"]')
await pl.fill('#z-vast', nachtNaam.slice(0, 8))
await pl.waitForSelector('#r-vast [data-actie="kies-vast"]', { timeout: 10000 })
await pl.locator('#r-vast [data-actie="kies-vast"]').first().click()
await pl.waitForSelector('[data-actie="wis-vast"]')
assert.equal(await pl.locator('[data-actie="voorstellen"]').textContent(), 'Rondjes plannen')
await pl.click('[data-actie="stap"][data-veld="dagKm"][data-d="-2"]')
await pl.click('[data-actie="stap"][data-veld="dagKm"][data-d="-2"]')
assert.equal(await pl.locator('#o-dagKm').textContent(), '14 km')
await pl.click('[data-actie="stap"][data-veld="nachten"][data-d="1"]')
await pl.click('[data-actie="voorstellen"]')
await dagenKlaar(pl)
assert.equal(await pl.locator('.dagknop').count(), 2, 'twee nachten: twee dagrondjes')
assert.equal(await pl.locator('.dagknop', { hasText: 'Geen route' }).count(), 0)
assert.match(await pl.locator('.kop').textContent(), /Rondjes vanuit/)
for (const km of await pl.locator('.dagkm').allTextContents()) {
  const n = parseFloat(km.replace(',', '.'))
  assert.ok(n > 9 && n < 20, `rondje van ongeveer 14 km: ${km}`)
}
await pl.click('.dagknop[data-i="1"]')
await pl.waitForSelector('#rechts-inhoud [data-actie="ander-rondje"]')
await pl.click('#rechts-inhoud [data-actie="ander-rondje"]')
await dagenKlaar(pl)
await pl.waitForTimeout(600)
await pl.screenshot({ path: path.join(map, `kamperen_vast_${soort}.png`) })
stap('vaste camping: twee dagrondjes van ~14 km, een ander rondje op dag 2')
await pl.context().close()

assert.deepEqual(fouten, [], 'geen fouten in de console')
await browser.close()
console.log(`klaar (${soort})`)
