// Playwright-test van de kampeerplanner (kamperen.html), via de knoppen, tegen de echte bronnen (PDOK
// Locatieserver, de vooraf bewerkte graaf van de regio Delft).
//
//   python3 tools/serve.py &
//   CHROMIUM_PAD=/opt/pw-browsers/chromium node tests/test_web_kamperen.mjs <map voor screenshots> [mobiel|desktop]
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import path from 'node:path'
import fs from 'node:fs'
import { uitDataset } from '../public/kamperen/slaapplekken.js'
import { nieuweTocht, naarLink } from '../public/kamperen/model.js'

const [map = 'test-uitvoer/kamperen', soort = 'desktop'] = process.argv.slice(2)
fs.mkdirSync(map, { recursive: true })
const proxy = process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: 'localhost' } : undefined
const browser = await chromium.launch({ proxy, executablePath: process.env.CHROMIUM_PAD || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const mobiel = soort === 'mobiel'
const ctx = await browser.newContext({
  ...(mobiel ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 }),
  acceptDownloads: true,
})
// Overpass (bushaltes) is vanuit de testomgeving niet altijd bereikbaar: een vaste, verzonnen set haltes rond het
// gevraagde punt, zodat de test laat zien wat de planner ermee doet (niet of Overpass werkt)
await ctx.route(/overpass/, (r) => {
  const m = /around:(\d+),([\d.-]+),([\d.-]+)/.exec(decodeURIComponent(r.request().postData() || ''))
  const [lat, lon] = m ? [+m[2], +m[3]] : [52, 4.36]
  const elements = [
    { type: 'node', id: 1, lat: lat + 0.002, lon, tags: { highway: 'bus_stop', name: 'Testhalte Noord' } },
    { type: 'node', id: 2, lat: lat + 0.0021, lon: lon + 0.0002, tags: { highway: 'bus_stop', name: 'Testhalte Noord' } },
    { type: 'node', id: 3, lat, lon: lon - 0.006, tags: { railway: 'tram_stop', name: 'Testtram' } },
  ]
  return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ elements }) })
})
const tab = await ctx.newPage()
const fouten = []
tab.on('console', (m) => m.type() === 'error' && !/Failed to load resource/.test(m.text()) && fouten.push(m.text()))
tab.on('pageerror', (e) => fouten.push('PAGEERROR ' + e.message))
// Ronde 2 (R3): de planner is een modus van de app en staat in een vlak (iframe #kampvak). 'page' is dat vlak;
// toetsenbord, muis, downloads en schermafbeeldingen horen bij het tabblad.
const inVlak = (t) => new Proxy(t, {
  get(doel, k) {
    if (['keyboard', 'mouse', 'screenshot', 'waitForEvent', 'on', 'goto', 'context', 'close', 'url', 'waitForTimeout'].includes(k)) return typeof doel[k] === 'function' ? doel[k].bind(doel) : doel[k]
    const f = doel.frames().find((x) => /kamperen\.html/.test(x.url())) || doel.mainFrame()
    return typeof f[k] === 'function' ? f[k].bind(f) : f[k]
  },
})
const page = inVlak(tab)
const basis = process.env.ONVERHARD_URL || 'http://localhost:8765/nopaves/'
const stap = (tekst) => console.log(`✓ ${soort} kamperen: ${tekst}`)
const foto = (naam) => page.screenshot({ path: path.join(map, `kamperen_${naam}_${soort}.png`) })

// ---- de vlag in de gewone app brengt je naar de planner ----
await tab.goto(`${basis}?kamperen=1&graaf=vooraf`)
await tab.waitForURL(/\?graaf=vooraf&modus=kamperen/, { timeout: 15000 })
await tab.waitForSelector('#kampvak', { state: 'visible', timeout: 15000 })
await tab.frameLocator('#kampvak').locator('#telling b').waitFor({ timeout: 30000 })
assert.match(await page.locator('#telling').textContent(), /van 468 slaapplekken/, 'de dataset is geladen (468 plekken)')
assert.match(await page.locator('.leaflet-control-attribution').textContent(), /Staatsbosbeheer/, 'bronvermelding openingsdata')
assert.match(await page.locator('.leaflet-control-attribution').textContent(), /OSM/, 'bronvermelding OpenStreetMap')
stap('?kamperen=1 opent de planner als modus van de app; 468 slaapplekken en de bronvermelding')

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
// Ronde 2 (R4): ov of auto is een keuze bij begin en eind
await page.click('[data-actie="komen"][data-v="ov"]')
assert.equal(await page.locator('[data-actie="komen"][data-v="ov"]').getAttribute('aria-pressed'), 'true')
await page.waitForFunction(() => /Bij het eind/.test(document.getElementById('links-inhoud').textContent) && !/Haltes zoeken/.test(document.getElementById('links-inhoud').textContent), null, { timeout: 40000 })
const ovTekst = await page.locator('#links-inhoud').textContent()
assert.match(ovTekst, /Bij het begin/, 'haltes bij het begin')
assert.match(ovTekst, /Testhalte Noordbushalte, 2\d0 m/, 'de dichtstbijzijnde bushalte, één keer (twee kanten van de weg tellen als één)')
assert.equal((ovTekst.match(/Testhalte Noord/g) || []).length, 2, 'één keer bij het begin en één keer bij het eind')
assert.match(ovTekst, /Testtramtramhalte/, 'ook tramhaltes')
assert.equal(await page.locator('#links-inhoud a[href="https://9292.nl/"]').count(), 1, 'link naar de reisplanner')
await page.click('[data-actie="komen"][data-v="auto"]')
await page.waitForFunction(() => /Parkeer/.test(document.getElementById('links-inhoud').textContent), null, { timeout: 20000 })
assert.ok(!/Bij het eind/.test(await page.locator('#links-inhoud').textContent()), 'met de auto: geen haltes')
await page.click('[data-actie="komen"][data-v=""]')
assert.ok(!/Parkeer|Bij het begin/.test(await page.locator('#links-inhoud').textContent()), 'maakt niet uit: geen lijsten')
stap('ov of auto bij begin en eind: bus- en tramhaltes bij begin en eind met link naar 9292, parkeren met de auto')
// filter aan en uit: de telling verandert
const voor = await page.locator('#telling b').textContent()
await page.click('[data-actie="soort"][data-soort="Trekkersveld"]')
const zonderTv = await page.locator('#telling b').textContent()
assert.notEqual(voor, zonderTv, 'filter op soort verandert de telling')
await page.click('[data-actie="soort"][data-soort="Trekkersveld"]')
await foto('opzet')
stap('start en eind via de Locatieserver, datum, nachten en filter met telling')

// bevoorrading (fase 1): hoeveel dagen eten je wilt meedragen, onder Meer instellingen
await page.locator('details.meer summary').first().click()
await page.selectOption('#v-eten', '1')
assert.equal(await page.locator('#v-eten').inputValue(), '1')
assert.equal(await page.evaluate(() => [...document.querySelectorAll('#v-eten option')].map((o) => o.textContent).at(-1)), 'Alles mee, geen melding')
await page.selectOption('#v-eten', '2')
stap('eten mee voor hoogstens: de keuze onder Meer instellingen')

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
if (await page.locator('#rechts-inhoud h3', { hasText: 'Boodschappen' }).count()) {
  assert.match(await page.locator('#rechts-inhoud').innerText(), /Boodschappen\n+[^\n]+: (km \d+|[\d,]+ km van je slaapplek)/)
  stap('dag 1: boodschappen langs de route of bij de slaapplek')
}

// Ronde 2 (R4): afbreken staat rustig in het menu van een dag, niet meer als knop over de kaart
assert.equal(await page.locator('.kaartvak [data-actie="nood"]').count(), 0, 'geen noodknop over de kaart')
await page.click('#rechts-inhoud [data-actie="nood"]')
await page.waitForFunction(() => /Naar een station of bushalte/.test(document.getElementById('rechts-titel').textContent) && !/zoeken|bepalen/.test(document.getElementById('rechts-inhoud').textContent), null, { timeout: 40000 })
const noodTekst = await page.locator('#rechts-inhoud').textContent()
assert.match(noodTekst, /112/, 'bij nood: 112')
assert.match(noodTekst, /Testhalte Noordbushalte/, 'de bushalte in de buurt')
stap(`afbreken vanuit dag 1: ${await page.locator('#rechts-inhoud [data-actie="route-station"]').count()} haltes of stations in de buurt`)
if (mobiel && await page.locator('[data-actie="sluit-details"]').isVisible()) await page.click('[data-actie="sluit-details"]')
await page.click('.dagknop[data-i="0"]')
await page.waitForSelector('#rechts-inhoud [data-actie="boekstatus"]')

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
assert.match(await page.locator('#rechts-inhoud').textContent(), /Of er plek is, weet de beheerder/, 'eerlijk: geen live beschikbaarheid')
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
const p2t = await ctx.newPage()
await p2t.goto(url)
await p2t.frameLocator('#kampvak').locator('#links-inhoud').waitFor({ timeout: 30000 })
const p2 = inVlak(p2t)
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
await tab.waitForTimeout(1200) // het blad en de kaart staan stil (de kaart past zich aan als de details dichtgaan)
const gb = await greep.boundingBox()
if (mobiel) {
  // op de telefoon met de vinger: de planner staat in een vlak (iframe) en daar komen nagebootste muisbewegingen
  // in een aanraakcontext niet als sleep aan; echte aanraakgebeurtenissen wel
  const cdp = await ctx.newCDPSession(tab)
  const x0 = gb.x + gb.width / 2
  const y0 = gb.y + gb.height / 2
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y: y0 }] })
  for (let k = 1; k <= 8; k++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + k * 8, y: y0 - k * 10 }] })
    await tab.waitForTimeout(30)
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await cdp.detach()
} else {
  await page.mouse.move(gb.x + gb.width / 2, gb.y + gb.height / 2)
  await page.mouse.down()
  for (let k = 1; k <= 8; k++) await page.mouse.move(gb.x + gb.width / 2 + k * 8, gb.y + gb.height / 2 - k * 10)
  await page.mouse.up()
}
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
const vOff = inVlak(pOff)
await pOff.frameLocator('#kampvak').locator('.dagknop').first().waitFor({ timeout: 60000 })
await vOff.waitForFunction(() => {
  const d = [...document.querySelectorAll('.dagknop')]
  return d.length === 2 && d.every((x) => /km/.test(x.querySelector('.dagkm').textContent))
}, null, { timeout: 60000 })
assert.match(await vOff.locator('#links-inhoud .offline').textContent(), /Offline klaar/)
await pOff.close()
stap(`offline klaargezet: de tocht opent met routes zonder router of graaf (${gerouteerd} verzoeken tegengehouden)`)

// ---- lus vanaf de auto (B2) ----
async function nieuwePagina() {
  const c = await browser.newContext({
    ...(mobiel ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 }),
    acceptDownloads: true,
  })
  const t = await c.newPage()
  t.on('console', (m) => m.type() === 'error' && !/Failed to load resource/.test(m.text()) && fouten.push(m.text()))
  t.on('pageerror', (e) => fouten.push('PAGEERROR ' + e.message))
  // de oude losse pagina stuurt door naar de app met ?modus=kamperen
  await t.goto(`${basis}kamperen.html?graaf=vooraf`)
  await t.waitForURL(/modus=kamperen/, { timeout: 15000 })
  await t.frameLocator('#kampvak').locator('#telling b').waitFor({ timeout: 30000 })
  return inVlak(t)
}
const dagenKlaar = (p) => p.waitForFunction(() => {
  const d = [...document.querySelectorAll('.dagknop')]
  return d.length >= 1 && d.every((x) => /km/.test(x.querySelector('.dagkm').textContent) || /Geen route/.test(x.textContent))
}, null, { timeout: 240000 })
// ---- Ronde 2 (R2): zelf plannen, zonder voorstel ----
{
  const pz = await nieuwePagina()
  for (const [wat, tekst] of [['start', 'Delft'], ['eind', 'Maassluis']]) {
    await pz.fill(`#z-${wat}`, tekst)
    await pz.waitForSelector(`#r-${wat} li`, { timeout: 20000 })
    await pz.locator(`#r-${wat} li`).first().click()
    await pz.waitForSelector(`.plaats [data-actie="wis-plaats"][data-wat="${wat}"]`)
  }
  await pz.click('[data-actie="zelf"]')
  await dagenKlaar(pz)
  assert.equal(await pz.locator('.dagknop').count(), 1, 'zelf: eerst één dag van start naar eind')
  assert.match(await pz.locator('#links-inhoud').textContent(), /Nog geen nacht/, 'uitleg hoe je een nacht toevoegt')
  await pz.screenshot({ path: path.join(map, `kamperen_zelf_${soort}.png`) })
  if (mobiel && await pz.locator('[data-actie="sluit-details"]').isVisible()) await pz.click('[data-actie="sluit-details"]')
  await pz.click('.dagknop[data-i="0"]')
  await pz.waitForSelector('#rechts-inhoud [data-actie="splits"]')
  await pz.screenshot({ path: path.join(map, `kamperen_dagacties_${soort}.png`) })
  await pz.click('#rechts-inhoud [data-actie="splits"]')
  assert.match(await pz.locator('#toast').textContent(), /Nacht bij|Geen slaapplek/)
  const gesplitst = /Nacht bij/.test(await pz.locator('#toast').textContent())
  if (gesplitst) {
    await dagenKlaar(pz)
    assert.equal(await pz.locator('.dagknop').count(), 2, 'gesplitst: twee dagen')
    // samenvoegen met de dag erna
    if (mobiel && await pz.locator('[data-actie="sluit-details"]').isVisible()) await pz.click('[data-actie="sluit-details"]')
    await pz.click('.dagknop[data-i="0"]')
    await pz.waitForSelector('#rechts-inhoud [data-actie="weg-nacht"]')
    await pz.click('#rechts-inhoud [data-actie="weg-nacht"]')
    await dagenKlaar(pz)
    assert.equal(await pz.locator('.dagknop').count(), 1, 'samengevoegd: weer één dag')
    // ongedaan en opnieuw doen
    await pz.click('.werkbalk [data-actie="ongedaan"]')
    await pz.waitForFunction(() => document.querySelectorAll('.dagknop').length === 2)
    if (mobiel) await pz.click('#toast [data-actie="herhaal"]') // op de telefoon: in de melding
    else await pz.click('.werkbalk [data-actie="herhaal"]')
    await pz.waitForFunction(() => document.querySelectorAll('.dagknop').length === 1)
    assert.match(await pz.locator('#toast').textContent(), /Opnieuw gedaan/)
    // met het toetsenbord: Ctrl+Z en Ctrl+Shift+Z
    await pz.keyboard.press('Control+z')
    await pz.waitForFunction(() => document.querySelectorAll('.dagknop').length === 2)
    await pz.keyboard.press('Control+Shift+z')
    await pz.waitForFunction(() => document.querySelectorAll('.dagknop').length === 1)
    await pz.keyboard.press('Control+z')
    await pz.waitForFunction(() => document.querySelectorAll('.dagknop').length === 2)
    await dagenKlaar(pz)
    stap('zelf plannen: Ctrl+Z en Ctrl+Shift+Z')
  }
  stap(gesplitst ? 'zelf plannen: één dag, splitsen bij het midden, samenvoegen, ongedaan en opnieuw doen' : 'zelf plannen: één dag; geen plek bij het midden (eerlijk gemeld)')
  await pz.context().close()
}

// ---- Ronde 2 (R2): een nacht eerder of later, en de nachten weer op volgorde (via een link met twee nachten) ----
{
  const plekken = JSON.parse(fs.readFileSync(new URL('../public/data/kampeerplekken.geojson', import.meta.url))).features.map(uitDataset)
  const id = (naam) => plekken.find((p) => p.naam === naam).id
  const tocht = nieuweTocht({
    start: { naam: 'Rotterdam Centraal', coords: [51.9249, 4.4690] },
    eind: { naam: "'s-Gravenzande", coords: [51.9990, 4.1650] },
    nachten: 2,
    etappes: [{ slaapplek: id('De Grutto') }, { slaapplek: id('Het Zonneveld') }, { slaapplek: null }],
  })
  const tv = await ctx.newPage()
  await tv.goto(`${basis}?modus=kamperen#${naarLink(tocht)}`)
  await tv.frameLocator('#kampvak').locator('#links-inhoud').waitFor({ timeout: 30000 })
  const pv = inVlak(tv)
  await pv.waitForFunction(() => document.querySelectorAll('.dagknop').length === 3, null, { timeout: 60000 })
  await dagenKlaar(pv)
  const nachtNamen = () => pv.evaluate(() => [...document.querySelectorAll('li.dag .nacht b')].map((b) => b.textContent.replace(/^Nacht \d+[^:]*: /, '').trim()))
  assert.deepEqual(await nachtNamen(), ['De Grutto', 'Het Zonneveld'])
  const dag = async (i) => {
    if (mobiel && await pv.locator('[data-actie="sluit-details"]').isVisible()) await pv.click('[data-actie="sluit-details"]')
    await pv.click(`.dagknop[data-i="${i}"]`)
  }
  await dag(0)
  await pv.waitForSelector('#rechts-inhoud [data-actie="nacht-later"]')
  assert.equal(await pv.locator('#rechts-inhoud [data-actie="nacht-eerder"]').count(), 0, 'nacht 1 kan niet eerder')
  await pv.click('#rechts-inhoud [data-actie="nacht-later"]')
  await dagenKlaar(pv)
  assert.deepEqual(await nachtNamen(), ['Het Zonneveld', 'De Grutto'], 'een nacht later: de nachten wisselen')
  await dag(1)
  await pv.waitForSelector('#rechts-inhoud [data-actie="nacht-eerder"]')
  await pv.click('#rechts-inhoud [data-actie="nacht-eerder"]')
  await dagenKlaar(pv)
  assert.deepEqual(await nachtNamen(), ['De Grutto', 'Het Zonneveld'], 'een nacht eerder: weer terug')
  await dag(0)
  await pv.click('#rechts-inhoud [data-actie="nacht-later"]')
  await dagenKlaar(pv)
  await dag(0)
  await pv.waitForSelector('#rechts-inhoud [data-actie="op-volgorde"]')
  await pv.click('#rechts-inhoud [data-actie="op-volgorde"]')
  await dagenKlaar(pv)
  assert.deepEqual(await nachtNamen(), ['De Grutto', 'Het Zonneveld'], 'nachten op volgorde: de volgorde langs de route')
  stap('een nacht later, een nacht eerder en de nachten weer op volgorde')
  await tv.close()
}

const pl = await nieuwePagina()
await pl.click('[data-actie="modus"][data-modus="lus"]')
assert.match(await pl.locator('#k-waar').textContent(), /begin en eindig/, 'lus: vraagt waar je begint en eindigt')
await pl.click('[data-actie="voorstellen"]', { force: true })
assert.match(await pl.locator('#toast').textContent(), /begint/, 'uitleg als de start ontbreekt')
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
assert.equal(await pl.locator('[data-actie="voorstellen"]').textContent(), 'Plan rondjes')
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

// ---- kant-en-klare tochten per nationaal park (docs/TOCHTEN.md) ----
{
  const actueel = JSON.parse(fs.readFileSync(new URL('../public/tochten/actueel.json', import.meta.url), 'utf8'))
  const index = JSON.parse(fs.readFileSync(new URL(`../public/tochten/${actueel.index}`, import.meta.url), 'utf8'))
  const kp = await nieuwePagina()
  await kp.click('[data-actie="kant-open"]')
  await kp.waitForSelector('.kantlijst .gebiedknop', { timeout: 15000 })
  assert.equal(await kp.locator('.kop').textContent(), 'Kant-en-klare tochten')
  const metTocht = index.gebieden.filter((g) => g.aantal)
  assert.equal(await kp.locator('.gebiedknop').count(), metTocht.length, 'elk gebied met een tocht staat in de lijst')
  assert.match(kp.url(), /#kant$/, 'het adres zegt waar je bent')
  await kp.waitForTimeout(400)
  await kp.screenshot({ path: path.join(map, `kamperen_kant-gebieden_${soort}.png`) })
  // filter: 3 nachten laat alleen gebieden met een tocht van 3 nachten zien; nog een tik zet het filter uit
  await kp.click('[data-actie="kant-nachten"][data-n="3"]')
  const drie = new Set(index.tochten.filter((t) => t.nachten === 3).map((t) => t.gebied)).size
  assert.equal(await kp.locator('.gebiedknop').count(), drie, 'filter op 3 nachten')
  await kp.click('[data-actie="kant-nachten"][data-n="3"]')
  assert.equal(await kp.locator('.gebiedknop').count(), metTocht.length, 'filter weer uit')
  // een gebied: zijn tochten, met een letter die ook op de kaart staat
  const g = metTocht.slice().sort((a, b) => b.aantal - a.aantal)[0]
  await kp.click(`[data-actie="kant-gebied"][data-id="${g.id}"]`)
  await kp.waitForSelector('[data-actie="kant-tocht"]')
  assert.equal(await kp.locator('.kop').textContent(), g.naam)
  assert.equal(await kp.locator('[data-actie="kant-tocht"]').count(), g.aantal, 'alle tochten van het gebied')
  assert.match(kp.url(), new RegExp(`#kant=${g.id}$`))
  await kp.waitForSelector('.letterpin', { timeout: 15000 })
  await kp.waitForTimeout(400)
  await kp.screenshot({ path: path.join(map, `kamperen_kant-gebied_${soort}.png`) })
  // vorm: alleen rondtochten (heen en terug telt als rond), en weer uit
  const rond = index.tochten.filter((x) => x.gebied === g.id && x.soort !== 'lijn').length
  await kp.click('[data-actie="kant-vorm"][data-v="rond"]')
  assert.equal(await kp.locator('[data-actie="kant-tocht"]').count(), rond, 'filter op rondtocht')
  await kp.click('[data-actie="kant-vorm"][data-v="rond"]')
  assert.equal(await kp.locator('[data-actie="kant-tocht"]').count(), g.aantal, 'vormfilter weer uit')
  // een tocht: dagen, slaapplekken, GPX
  const t = index.tochten.filter((x) => x.gebied === g.id)[0]
  await kp.click(`[data-actie="kant-tocht"][data-id="${t.id}"]`)
  await kp.waitForSelector('[data-actie="kant-lopen"]')
  assert.equal(await kp.locator('.dagen > .dag').count(), t.nachten + 1, 'een dag meer dan nachten')
  assert.equal(await kp.locator('.dagen .nacht').count(), t.nachten, 'elke nacht een slaapplek')
  assert.match(await kp.locator('.totaal').textContent(), new RegExp(`${Math.round(t.km)}\\s*km`))
  const [dl] = await Promise.all([kp.waitForEvent('download'), kp.click('[data-actie="kant-gpx"]')])
  const gpxTekst = fs.readFileSync(await dl.path(), 'utf8')
  assert.equal((gpxTekst.match(/<trk>/g) || []).length, t.nachten + 1, 'GPX: een track per dag')
  assert.equal((gpxTekst.match(/<wpt[^>]*>[\s\S]*?Campground/g) || []).length, t.nachten, 'GPX: de slaapplekken')
  await kp.waitForTimeout(400)
  await kp.screenshot({ path: path.join(map, `kamperen_kant-tocht_${soort}.png`) })
  // link: het adres van de app met #kant=<tocht>, niet dat van het vlak
  await kp.evaluate(() => { navigator.clipboard.writeText = async (x) => { window.gekopieerd = x } })
  await kp.click('[data-actie="kant-link"]')
  const link = await kp.evaluate(() => window.gekopieerd)
  assert.ok(link && link.includes(`modus=kamperen#kant=${t.id}`) && !link.includes('ingebed') && !link.includes('kamperen.html'), `deellink: ${link}`)
  stap(`kant-en-klare tochten: ${metTocht.length} gebieden, filter, ${g.naam} (${g.aantal} tochten), een tocht met GPX`)
  // terug: naar het gebied, naar alle parken, naar zelf plannen
  await kp.click(`.terug[data-actie="kant-gebied"]`)
  await kp.waitForSelector('[data-actie="kant-tocht"]')
  // leeg na filteren: een gebied zonder tocht van deze lengte zegt het, wijst naar andere parken, en "alle tochten" wist het filter
  const klein = metTocht.find((x) => !index.tochten.some((y) => y.gebied === x.id && y.nachten === 3))
  if (klein) {
    await kp.click('[data-actie="kant-alle"]')
    await kp.click(`[data-actie="kant-gebied"][data-id="${klein.id}"]`)
    await kp.click('[data-actie="kant-nachten"][data-n="3"]')
    await kp.waitForSelector('.leeg [data-actie="kant-wis"]')
    assert.ok(await kp.locator('.leeg ~ .kantlijst .gebiedknop').count() > 0, 'wel in: andere parken')
    await kp.click('.leeg [data-actie="kant-wis"]')
    assert.equal(await kp.locator('[data-actie="kant-tocht"]').count(), klein.aantal, 'filter gewist')
  }
  await kp.click('[data-actie="kant-alle"]')
  await kp.waitForSelector('.gebiedknop')
  await kp.click('[data-actie="kant-sluit"]')
  await kp.waitForSelector('#telling')
  stap('kant-en-klare tochten: terug naar het gebied, leeg na filteren, alle parken en zelf plannen')
  // een gedeelde link opent de tocht, en "Deze tocht lopen" zet hem in de planner
  const kTab = kp.context().pages().at(-1) // het tabblad (kp zelf wijst naar het vlak)
  await kp.goto('about:blank') // alleen de hash veranderen laadt de pagina niet opnieuw
  await kp.goto(`${basis}?graaf=vooraf&modus=kamperen#kant=${t.id}`)
  await kTab.frameLocator('#kampvak').locator('[data-actie="kant-lopen"]').waitFor({ timeout: 20000 })
  assert.match(await kp.locator('.kop').textContent(), /nacht/)
  await kp.waitForFunction(() => window.kamperen && window.kamperen.st.alle.length > 0, null, { timeout: 30000 })
  await kp.click('[data-actie="kant-lopen"]')
  await kp.waitForSelector('[data-actie="dag"]')
  assert.equal(await kp.locator('[data-actie="dag"]').count(), t.nachten + 1, 'de planner heeft dezelfde dagen')
  // de namen van begin en eind komen een tel na de dagen (eerst staat er even "Start → Eind")
  const beginNaam = t.begin.naam.replace(/^Station /, '').split(' ')[0]
  await kp.waitForFunction((naam) => (document.querySelector('.dagen') || {}).textContent?.includes(naam), beginNaam, { timeout: 15000 })
  await kTab.waitForFunction(() => /#tocht=/.test(location.href), null, { timeout: 5000 }) // nu is het jouw tocht
  stap('kant-en-klare tochten: link naar een tocht, en "Deze tocht lopen" zet hem in de planner')
  // fout: de tochten laden niet
  await kp.context().route(/tochten\/actueel\.json/, (r) => r.fulfill({ status: 503, body: '' }))
  await kp.goto('about:blank')
  await kp.goto(`${basis}?graaf=vooraf&modus=kamperen#kant`)
  await kTab.frameLocator('#kampvak').locator('.melding.fout').waitFor({ timeout: 20000 })
  assert.match(await kp.locator('.melding.fout').textContent(), /konden niet laden/)
  assert.equal(await kp.locator('[data-actie="kant-open"]').count(), 1, 'opnieuw proberen')
  stap('kant-en-klare tochten: een melding met opnieuw proberen als ze niet laden')
  await kp.context().close()
}

assert.deepEqual(fouten, [], 'geen fouten in de console')
await browser.close()
console.log(`klaar (${soort})`)
