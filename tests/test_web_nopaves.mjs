// Playwright-test van de Nopav.es-onderdelen (score, laden, kaartlagen, ...), tegen de echte bronnen.
//
//   python3 tools/serve.py &
//   CHROMIUM_PAD=/opt/pw-browsers/chromium node tests/test_web_nopaves.mjs <map voor screenshots> [mobiel|desktop]
import { chromium } from 'playwright'
import { nieuweTocht, naarLink } from '../public/kamperen/model.js'
import assert from 'node:assert/strict'
import path from 'node:path'
// Ronde 2 (R3): Station staat onder Meer ("Naar een station"); Kamperen is de derde knop van de soortkeuze
async function naarStation(p) {
  await aanpassen(p)
  if (await p.locator('[data-meer="station"]').isHidden()) await p.locator('[data-soort="meer"]').click()
  await p.locator('[data-meer="station"]').click()
}

// Paadjes (workflow punt 5): na een resultaat is het planblok dicht; Aanpassen klapt het open
async function aanpassen(p) {
  if (await p.locator('#plankaart').isHidden() && await p.locator('#aanpassenKnop').isVisible()) await p.locator('#aanpassenKnop').click()
}


const [map, soort = 'desktop'] = process.argv.slice(2)
const proxy = process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: 'localhost' } : undefined
// WebGL zonder grafische kaart (SwiftShader), anders blijft de kaart de gewone OpenStreetMap
const browser = await chromium.launch({ proxy, executablePath: process.env.CHROMIUM_PAD || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const mobiel = soort === 'mobiel'
const ctx = await browser.newContext(
  mobiel ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }
    : { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 })
const page = await ctx.newPage()
const fouten = []
page.on('console', (m) => m.type() === 'error' && fouten.push(m.text()))
page.on('pageerror', (e) => fouten.push('PAGEERROR ' + e.message))
const basis = process.env.ONVERHARD_URL || 'http://localhost:8765/nopaves/'
// staat de graaf voor heel NL in deze site (sinds v1.4.0 de standaard)? In CI niet (die staat buiten git), lokaal
// en live wel: buiten de regio Delft rekent de app dan ook vooraf, anders met tegels en BRouter
const metNL = await fetch(new URL('graaf-nl/actueel.json', basis)).then((r) => r.ok, () => false)
const stap = (tekst) => console.log(`✓ ${soort}: ${tekst}`)

// ---- de kaart zelf: vectortegels in de eigen stijl (Veldboek), met de bronvermelding ----
await page.goto(`${basis}#p=52.0116,4.3571&rondje=10`)
await page.waitForSelector('.maplibregl-canvas', { timeout: 20000 })
assert.equal(await page.locator('.maplibregl-canvas').count(), 1, 'de eigen kaart (WebGL) staat aan')
assert.match(await page.locator('.leaflet-control-attribution').textContent(), /OpenFreeMap/, 'bronvermelding van OpenFreeMap')
const basis_lagen = await page.evaluate(() => [...document.querySelectorAll('.leaflet-control-layers-base label')].map((l) => l.textContent.trim()))
assert.deepEqual(basis_lagen, ['Kaart', 'OpenStreetMap', 'Luchtfoto (PDOK)'], 'de eigen kaart staat bovenaan, de andere kaarten blijven kiesbaar')
stap('eigen kaart (MapLibre), met OpenStreetMap en luchtfoto als alternatief')

// ---- laden: de statustekst is verborgen (alleen voor schermlezers); de hoofdknop zegt 'Even rekenen…' ----
await page.goto(`${basis}#p=52.0116,4.3571&rondje=10&plan=1`)
await page.waitForSelector('#bezig:not([hidden])', { timeout: 20000 })
const zichtbaar = await page.evaluate(() => {
  const s = document.getElementById('status')
  const r = s.getBoundingClientRect()
  return { breedte: r.width, hoogte: r.height, tekst: s.textContent, live: s.getAttribute('aria-live') }
})
assert.ok(zichtbaar.breedte <= 1 && zichtbaar.hoogte <= 1, 'statustekst is visueel verborgen')
assert.equal(zichtbaar.live, 'polite')
assert.ok(await page.locator('#bezig .looppop').isVisible(), 'poppetje zichtbaar tijdens het laden')
assert.ok(await page.locator('#stop').isVisible(), 'stopknop zichtbaar')
assert.equal((await page.locator('#planKnop .planreden').textContent()).trim(), 'Even rekenen…', 'de hoofdknop zegt dat hij rekent')
assert.ok(await page.locator('#planKnop').isDisabled(), 'tijdens het rekenen is de hoofdknop uit')
await page.waitForTimeout(600)
await page.screenshot({ path: path.join(map, `nopaves_laden_${soort}.png`) })
stap('laden: statustekst verborgen, de hoofdknop zegt "Even rekenen…"; poppetje en Stop staan er')

await page.waitForFunction(() => (!document.getElementById('resultaat').hidden && !(window.onverhard.bezig && window.onverhard.bezig())) || !document.getElementById('fout').hidden, null, { timeout: 300000 })
assert.equal(await page.locator('#fout').textContent(), '', 'geen foutmelding')
await page.waitForLoadState('networkidle').catch(() => {})
await page.waitForTimeout(1500)

// ---- score ----
const score = Number(await page.locator('#kern .score b').textContent())
assert.ok(score >= 0 && score <= 100, `score ${score}`)
const badges = await page.locator('#opties .badge').allTextContents()
assert.ok(badges.length >= 1)
assert.equal(Number(badges[0]), score, 'de badge van de gekozen route is de score in de tegel')
const scores = badges.map(Number)
assert.ok(scores.every((s, i) => i === 0 || s <= scores[0] + 8), 'aanbevolen route heeft (ongeveer) de hoogste score')
stap(`score ${score} in de tegel en op de routekaart (${badges.join(', ')})`)

// ---- kaartlagen op de kaart, geen Water-tab meer ----
assert.equal(await page.locator('#tabs button').count(), 2, 'tabs: Hoogte en Ondergrond')
assert.equal(await page.locator('#waterlijst').count(), 0, 'geen waterlijst meer in het paneel')
const lagen = page.locator('.kaartlagen button')
assert.ok((await lagen.count()) >= 1, 'kaartlagen-knop heeft knoppen')
const waterMarkers = () => page.locator('.waterico').count()
const voor = await waterMarkers()
const eerste = lagen.first()
const aan = (await eerste.getAttribute('aria-pressed')) === 'true'
await eerste.click()
assert.equal((await eerste.getAttribute('aria-pressed')) === 'true', !aan, 'een tik wisselt de laag')
assert.notEqual(await waterMarkers(), voor, 'markers op de kaart volgen de knop')
await eerste.click()
assert.equal(await waterMarkers(), voor, 'terug aan/uit')
stap(`kaartlagen-knop: ${await lagen.count()} lagen; markers ${voor} → wisselt mee`)
const waterregel = await page.locator('#waterregel').textContent()
assert.match(waterregel, /Langste stuk zonder water/)
await page.screenshot({ path: path.join(map, `nopaves_resultaat_${soort}.png`) })

// ---- groene omwegen ----
{
  // een rondje bij Rijswijk Buiten: lange verharde stukken met een onverhard alternatief ernaast. Met
  // ?graaf=tegels: op de vooraf bewerkte graaf (standaard sinds v1.1.0) kiest de router hier een andere
  // ronde, zonder stuk dat aan de omweg-eisen voldoet (zie docs/GRAAF-PROEF.md, na de proef)
  const og = await ctx.newPage()
  await og.goto(`${basis}?graaf=tegels#p=52.04,4.32&rondje=10&plan=1`)
  await og.waitForFunction(() => (!document.getElementById('resultaat').hidden && !(window.onverhard.bezig && window.onverhard.bezig())) || !document.getElementById('fout').hidden, null, { timeout: 300000 })
  await og.waitForTimeout(2000)
  const meet = () => og.evaluate(() => {
    const p = window.onverhard.krijgPlan()
    const o = p.opties[0]
    return { score: o.score, zacht: o.zacht, dubbel: o.dubbel, km: o.km, aantal: p.opties.length }
  })
  const klik = (id) => og.evaluate((i) => document.getElementById(i).click(), id)
  const voor = await meet()
  assert.equal(await og.locator('#omwegen').isHidden(), false, 'knop Groene omwegen staat bij het resultaat')
  await klik('omwegen')
  await og.waitForTimeout(500)
  const chips = await og.locator('.omwegchip').allTextContents()
  console.log(`  omwegen op ${voor.km.toFixed(1)} km, score ${voor.score}, ${(100 * voor.zacht).toFixed(0)}% onverhard: ${chips.length ? chips.join(' | ') : 'geen'}`)
  await og.screenshot({ path: path.join(map, `nopaves_omwegen_${soort}.png`) })
  assert.ok(chips.length >= 1, 'bij Rijswijk Buiten is een groene omweg te vinden')
  {
    assert.ok(chips.every((c) => /[+−][\d,]+ km · ≈ [+−]\d+ punten/.test(c)), `chips: ${chips}`)
    assert.equal(await og.locator('#omwegen').getAttribute('aria-pressed'), 'true')
    await og.locator('.omwegchip').first().click({ force: true })
    await og.waitForFunction((s) => window.onverhard.krijgPlan().opties[0].km !== s, voor.km, { timeout: 60000 })
    await og.waitForTimeout(1500)
    const na = await meet()
    assert.ok(na.zacht > voor.zacht, `onverhard-% omhoog: ${(100 * voor.zacht).toFixed(1)} → ${(100 * na.zacht).toFixed(1)}`)
    assert.ok(na.score >= voor.score, `score ${voor.score} → ${na.score}`)
    assert.ok(na.dubbel <= 0.1, `dubbel gelopen blijft laag: ${voor.dubbel.toFixed(3)} → ${na.dubbel.toFixed(3)}`)
    stap(`omweg toegepast: score ${voor.score} → ${na.score}, onverhard ${(100 * voor.zacht).toFixed(0)}% → ${(100 * na.zacht).toFixed(0)}%, ${voor.km.toFixed(1)} → ${na.km.toFixed(1)} km, dubbel ${(100 * na.dubbel).toFixed(1)}%`)
    await og.evaluate(() => document.getElementById('terug').click())
    await og.waitForFunction((s) => window.onverhard.krijgPlan().opties[0].km === s, voor.km, { timeout: 10000 })
    assert.equal((await meet()).score, voor.score, '↶ haalt de omweg weg')
    stap('↶ maakt de omweg ongedaan')
  }
  // Esc zet de modus uit
  await og.keyboard.press('Escape')
  await og.waitForTimeout(300)
  assert.equal(await og.locator('.omwegchip').count(), 0, 'Esc: chips weg')
  assert.equal(await og.locator('#omwegen').getAttribute('aria-pressed'), 'false')
}

// ---- bottom sheet (alleen telefoon) ----
if (mobiel) {
  const info = () => page.evaluate(() => {
    const m = document.getElementById('paneel').getBoundingClientRect()
    const k = document.getElementById('kaart').getBoundingClientRect()
    return { stand: window.onverhard.sheet.stand(), paneel: Math.round(m.height), kaart: Math.round(k.height), kaartBreed: Math.round(k.width), venster: innerHeight, scrollY, breedte: document.documentElement.scrollWidth }
  })
  let i = await info()
  assert.equal(i.stand, 'piek', 'na het plannen staat het paneel op piek')
  assert.equal(i.kaart, i.venster, 'de kaart is schermvullend')
  assert.ok(i.paneel < 200, `piek is laag (${i.paneel}px)`)
  assert.equal(i.breedte, 390, 'geen horizontaal scrollen')
  assert.equal(await page.locator('#piekbalk .pscore').textContent(), String(score), 'piekbalk toont de score')
  assert.ok(await page.locator('#piekbalk [data-proxy="gpx"]').isVisible(), 'knoppen op piek')
  await page.screenshot({ path: path.join(map, 'nopaves_sheet_piek.png') })
  const standen = [i.paneel]
  // invalidateSize wordt aangeroepen als de stand verandert
  await page.evaluate(() => {
    window.__invalidate = 0
    const orig = window.onverhard.kaart.invalidateSize.bind(window.onverhard.kaart)
    window.onverhard.kaart.invalidateSize = (...a) => { window.__invalidate += 1; return orig(...a) }
  })
  for (const verwacht of ['half', 'vol', 'piek']) {
    await page.locator('#sheetgreep').click()
    await page.waitForTimeout(450)
    i = await info()
    assert.equal(i.stand, verwacht, `tik op het handvat → ${verwacht}`)
    assert.equal(i.kaart, i.venster, `kaart blijft schermvullend op ${verwacht}`)
    standen.push(i.paneel)
    await page.screenshot({ path: path.join(map, `nopaves_sheet_${verwacht}.png`) })
  }
  assert.ok(standen[1] > standen[0] && standen[2] > standen[1] && standen[3] === standen[0], `hoogtes ${standen}`)
  assert.ok((await page.evaluate(() => window.__invalidate)) >= 3, 'invalidateSize bij elke standwissel')
  // slepen aan het handvat: omhoog veegt naar half
  const g = await page.locator('#sheetgreep').boundingBox()
  await page.mouse.move(g.x + g.width / 2, g.y + 10)
  await page.mouse.down()
  for (let s = 1; s <= 8; s++) await page.mouse.move(g.x + g.width / 2, g.y + 10 - s * 40, { steps: 2 })
  await page.mouse.up()
  await page.waitForTimeout(450)
  assert.notEqual((await info()).stand, 'piek', 'omhoog slepen opent het paneel')
  // de piekbalk-knoppen werken door naar de echte knoppen
  await page.evaluate(() => window.onverhard.sheet.zet('piek'))
  stap(`bottom sheet: standen ${standen.join(' < ')} px, kaart schermvullend, na het plannen op piek`)
}

assert.deepEqual(fouten.filter((f) => !/Failed to load resource/.test(f)), [], 'geen consolefouten')
// ---- stationsmodus: routes van Delft naar stations, en 'Route hierheen' op een ander station ----
{
  const sp = await ctx.newPage()
  const sf = []
  sp.on('pageerror', (e) => sf.push('PAGEERROR ' + e.message))
  let tegels12 = 0
  let tegels14 = 0
  sp.on('request', (r) => {
    if (/openfreemap|tiles\.openfreemap/.test(r.url())) {
      if (/\/12\/\d+\/\d+/.test(r.url())) tegels12 += 1
      else if (/\/14\/\d+\/\d+/.test(r.url())) tegels14 += 1
    }
  })
  const t0 = Date.now()
  await sp.goto(`${basis}#p=52.0116,4.3571&station=15&plan=1`)
  await sp.waitForFunction(() => (!document.getElementById('resultaat').hidden && !(window.onverhard.bezig && window.onverhard.bezig())) || !document.getElementById('fout').hidden, null, { timeout: 300000 })
  const sec = Math.round((Date.now() - t0) / 1000)
  assert.equal(await sp.locator('#fout').textContent(), '', 'stationsmodus: geen foutmelding')
  await sp.waitForLoadState('networkidle').catch(() => {})
  await sp.waitForTimeout(1000)
  const titels = await sp.locator('#opties .kies > span:nth-child(2) > b:first-child').allTextContents()
  assert.ok(titels.length >= 2 && titels.length <= 4, `2-4 routes naar stations (${titels.length})`)
  assert.ok(titels.every((t) => t.startsWith('→')), `elke route heeft een station: ${titels.join(' | ')}`)
  const namen = await sp.evaluate(() => window.onverhard.krijgPlan().opties.map((o) => o.station))
  assert.equal(new Set(namen).size, namen.length, 'verschillende stations')
  const km = await sp.evaluate(() => window.onverhard.krijgPlan().opties.map((o) => o.km))
  assert.ok(km.every((k) => k <= 15 * 1.3 + 0.01), `alle routes ≤ 1,3 × 15 km: ${km.map((k) => k.toFixed(1))}`)
  const stationsInfo = await sp.evaluate(() => window.onverhard.uitslag().stations.map((s) => ({ naam: s.naam, km: s.km })))
  assert.ok(stationsInfo.length >= namen.length)
  const laag = sp.locator('.kaartlagen button[aria-label^="Stations"]')
  assert.equal(await laag.count(), 1, '🚉 in de kaartlagen-knop')
  assert.equal(await sp.locator('.stationico').count(), stationsInfo.length, 'een 🚉 per kandidaat-station')
  await laag.click()
  assert.equal(await sp.locator('.stationico').count(), 0, '🚉-laag uit')
  await laag.click()
  // een station zonder route in de lijst: tik, 'Route hierheen'
  const extra = stationsInfo.find((s) => !namen.includes(s.naam))
  if (extra) {
    const marker = sp.locator('.stationico').nth(stationsInfo.findIndex((s) => s.naam === extra.naam))
    // de marker kan buiten beeld liggen (de kaart toont de routes, niet alle stations): klik op het
    // element zelf; Leaflet opent de popup en schuift de kaart zo dat hij in beeld komt
    await marker.dispatchEvent('click')
    await sp.locator('.leaflet-popup button', { hasText: 'Route hierheen' }).click()
    await sp.waitForFunction((n) => document.querySelectorAll('#opties .optie').length > n, titels.length, { timeout: 120000 })
    const na = await sp.locator('#opties .kies > span:nth-child(2) > b:first-child').allTextContents()
    assert.ok(na.some((t) => t.includes(extra.naam)), `route naar ${extra.naam} erbij`)
    // ↶ haalt hem weer weg
    await sp.locator('#terug').click()
    await sp.waitForFunction((n) => document.querySelectorAll('#opties .optie').length === n, titels.length, { timeout: 10000 })
    stap(`'Route hierheen' naar ${extra.naam} voegt een route toe; ↶ haalt hem weer weg`)
  }
  // GPX-naam
  const [download] = await Promise.all([sp.waitForEvent('download'), sp.locator('#gpx').click()])
  assert.match(download.suggestedFilename(), /^Paadjes-.*\.gpx$/)
  const gpx = (await import('node:fs')).readFileSync(await download.path(), 'utf8')
  assert.match(gpx, /<name>Paadjes → /)
  assert.deepEqual(sf, [], 'geen paginafouten')
  stap(`stationsmodus: ${titels.length} routes (${namen.join(', ')}) in ${sec} s, ${tegels12} tegels z12, ${tegels14} tegels z14, stations: ${stationsInfo.map((s) => s.naam).join(', ')}`)
  await sp.screenshot({ path: path.join(map, `nopaves_station_${soort}.png`) })
}

// ---- stationsmodus via de knoppen van de oude interface (?ui=oud) ----
{
  // een schone browser zonder bewaarde keuzes, zoals bij een nieuwe gebruiker
  const schoon = await browser.newContext(
    mobiel ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: 1440, height: 900 } })
  const sk = await schoon.newPage()
  await sk.goto(`${basis}?ui=oud`) // de oude interface met het stappenplan
  await sk.click('[data-modus="station"]')
  assert.equal(await sk.locator('#naar3').isDisabled(), true, 'zonder startpunt kun je nog niet verder')
  await sk.evaluate(() => window.onverhard.kaart.fire('click', { latlng: L.latLng(52.0116, 4.3571) }))
  assert.equal(await sk.locator('#naar3').isDisabled(), false, 'met één startpunt kun je verder (geen eindpunt nodig)')
  await sk.evaluate(() => document.getElementById('naar3').click())
  assert.equal(await sk.locator('#kmveld').isVisible(), true, 'de lengte kies je in stap 3')
  assert.equal(await sk.locator('#plan').isDisabled(), false)
  assert.match(await sk.locator('#plan').textContent(), /stations/)
  await schoon.close()
  stap('stationsmodus via de knoppen: één startpunt, Verder, lengte, plannen')
}

// ---- UX fase 1: welkom, teller, één betekenis van onverhard, zoeken in de buurt, sneltoetsen ----
{
  const opties = mobiel ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: 1440, height: 900 } }
  const nieuw = await browser.newContext({ ...opties, geolocation: { latitude: 52.0116, longitude: 4.3571 }, permissions: ['geolocation'] })
  const w = await nieuw.newPage()
  const wf = []
  w.on('pageerror', (e) => wf.push('PAGEERROR ' + e.message))
  w.on('dialog', (d) => { wf.push('DIALOOG ' + d.message()); d.dismiss() })
  await w.goto(`${basis}?ui=oud`) // welkom en sneltoetsen horen bij de oude interface
  assert.equal(await w.locator('#intro').count(), 0, 'geen introslides meer')
  assert.ok(await w.locator('#welkom').isVisible(), 'welkom op de lege kaart')
  assert.match(await w.locator('#welkom').textContent(), /Hardlooprondjes over onverhard\. Tik op de kaart waar je wilt starten, of:/)
  await w.locator('#welkomLocatie').click()
  await w.waitForFunction(() => document.querySelectorAll('#punten li').length === 1, null, { timeout: 15000 })
  assert.equal(await w.locator('[data-modus="rondje"]').getAttribute('aria-pressed'), 'true', 'Gebruik mijn locatie start een rondje')
  assert.ok(await w.locator('#welkom').isHidden(), 'welkom weg zodra er een start is')
  stap('welkom: één zin en "Gebruik mijn locatie" zet de start van een rondje')

  // zoeken: treffers in de buurt van de start bovenaan
  if (mobiel) await w.evaluate(() => window.onverhard.sheet.zet('vol'))
  await w.locator('#zoek').fill('Kerkstraat')
  await w.waitForSelector('#zoekresultaten:not([hidden]) button', { timeout: 15000 })
  const eerste = await w.locator('#zoekresultaten button').first().textContent()
  assert.match(eerste, /Delft/, `eerste treffer bij Delft: ${eerste}`)
  await w.locator('#zoek').fill('')
  stap(`zoeken met de start erbij: "Kerkstraat" → ${eerste}`)

  // sneltoetsen in de volgorde van het scherm: 3 = Naar station
  await w.locator('body').click({ position: { x: 5, y: 5 } }).catch(() => {})
  await w.evaluate(() => document.activeElement && document.activeElement.blur())
  await w.keyboard.press('3')
  assert.equal(await w.locator('[data-modus="station"]').getAttribute('aria-pressed'), 'true', 'toets 3 = Naar station')
  await w.keyboard.press('2')
  assert.equal(await w.locator('[data-modus="rondje"]').getAttribute('aria-pressed'), 'true', 'toets 2 = Rondje')
  stap('sneltoetsen 1–6 in de volgorde van het scherm')

  // plannen via de knoppen
  await w.evaluate(() => document.getElementById('naar3').click())
  await w.evaluate(() => document.getElementById('plan').click())
  await w.waitForFunction(() => (!document.getElementById('resultaat').hidden && !(window.onverhard.bezig && window.onverhard.bezig())) || !document.getElementById('fout').hidden, null, { timeout: 300000 })
  assert.equal(await w.locator('#fout').textContent(), '')
  await w.waitForTimeout(800)
  const ondergrond = /\d+% onverhard · \d+% half/
  assert.match(await w.locator('#kern .ondergrondtegel').textContent(), /\d+%onverhard · \d+% half/, 'tegel: onverhard en half apart')
  assert.match(await w.locator('#opties .kies small').first().textContent(), ondergrond, 'lijst: onverhard en half apart')
  assert.match(await w.locator('#kern .waarom').textContent(), /Waarom.*onverhard \+ half samen \d+% \(telt 75%\)/, 'waarom bij de score')
  if (mobiel) {
    const piek = await w.locator('#piekbalk .psamen').evaluate((e) => ({ tekst: e.textContent, past: [...e.children].every((c) => c.scrollWidth <= c.clientWidth + 1) }))
    assert.match(piek.tekst, ondergrond, 'piekbalk: onverhard en half apart')
    assert.ok(piek.past, `piekbalk zonder afkapping: ${piek.tekst}`)
  }
  stap('overal "x% onverhard · y% half", met waarom bij de score')

  // afspelen: de knop heet Afspeelsnelheid
  if (mobiel) await w.evaluate(() => window.onverhard.sheet.zet('vol'))
  await w.locator('#afspeel').click()
  assert.match(await w.locator('#afspeelsnelheid').textContent(), /Afspeelsnelheid/)
  await w.locator('#afspeel').click()
  stap('afspelen: "Afspeelsnelheid"')

  // opnieuw: kaartlagen-knoppen leeg
  assert.ok(await w.locator('.kaartlagen').isVisible(), 'kaartlagen bij het resultaat')
  await w.locator('#opnieuw').click()
  assert.ok(await w.locator('.kaartlagen').isHidden(), 'kaartlagen-knoppen weg na opnieuw')
  stap('opnieuw beginnen haalt de kaartlagen-knoppen weg')

  // mijn gebruik onder [?]
  await w.locator('#uitleg').click()
  await w.locator('#gebruik summary').click()
  const tabel = await w.locator('#gebruiktabel').textContent()
  for (const t of ['app geopend', 'plannen gestart', 'plannen klaar']) assert.ok(tabel.includes(t), `teller: ${t} in ${tabel}`)
  const log = await w.evaluate(() => JSON.parse(localStorage.getItem('paadjes.log')))
  const start = log.find((r) => r.ev === 'plan_start')
  assert.equal(start.d.start, 'gps', 'plan_start weet dat de start van gps kwam')
  assert.ok(log.find((r) => r.ev === 'plan_done').d.ms > 0)
  assert.equal(log.find((r) => r.ev === 'app_open').d.geo, 'granted')
  await w.locator('#gebruikKopieer').click()
  await w.locator('#gebruikWis').click()
  assert.match(await w.locator('#gebruiktabel').textContent(), /Nog niets geteld/)
  await w.locator('#hulpDicht').click()
  assert.deepEqual(wf, [], 'geen paginafouten of browservensters')
  stap(`mijn gebruik: ${log.length} regels geteld, kopiëren en wissen werken`)
  await nieuw.close()
}

// ---- Ronde 2 (R3): Kamperen is een modus van de app; wisselen met één tik zonder iets kwijt te raken ----
{
  const opties = mobiel ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: 1440, height: 900 } }
  const kc = await browser.newContext(opties)
  const k = await kc.newPage()
  const kf = []
  k.on('pageerror', (e) => kf.push('PAGEERROR ' + e.message))
  await k.goto(basis + '?graaf=tegels')
  const knop = k.locator('#soortkeuze [data-soort="kamperen"]')
  assert.ok(await knop.isVisible(), 'Kamperen staat naast Rondje en A naar B')
  const hoog = await knop.evaluate((a) => a.getBoundingClientRect().height)
  assert.ok(hoog >= 44, `aanraakdoel ${hoog} px`)
  // eerst iets in de app: A naar B, zodat we zien dat het blijft staan
  await k.locator('#soortkeuze [data-soort="route"]').click()
  await knop.click()
  await k.waitForURL(/\?graaf=tegels&modus=kamperen/)
  const vlak = k.frameLocator('#kampvak')
  await vlak.locator('#telling b').waitFor({ timeout: 30000 })
  assert.equal(await vlak.locator('#soortkeuze [data-soort="kamperen"]').getAttribute('aria-pressed'), 'true', 'in de planner staat Kamperen aan')
  // een tocht beginnen: twee nachten erbij, dat moet blijven staan
  await vlak.locator('[data-actie="stap"][data-veld="nachten"][data-d="1"]').click()
  const nachten = await vlak.locator('#o-nachten').textContent()
  await k.waitForURL(/modus=kamperen#tocht=/)
  // terug naar A naar B met de soortkeuze in de planner
  await vlak.locator('#soortkeuze [data-soort="route"]').click()
  await k.waitForURL(/\/nopaves\/\?graaf=tegels$/)
  assert.ok(await k.locator('#kampvak').isHidden(), 'de planner is weg')
  assert.equal(await k.locator('#soortkeuze [data-soort="route"]').getAttribute('aria-pressed'), 'true', 'A naar B staat er nog')
  // en weer naar Kamperen: de tocht staat er nog
  await knop.click()
  await k.waitForURL(/modus=kamperen#tocht=/)
  assert.equal(await vlak.locator('#o-nachten').textContent(), nachten, 'de tocht is niet kwijt')
  // terug in de geschiedenis van de browser: weer de app
  await k.goBack()
  await k.waitForURL(/\/nopaves\/\?graaf=tegels$/)
  assert.ok(await k.locator('#kampvak').isHidden(), 'terug gaat naar de app')
  // het logo in de planner brengt je naar Rondje
  await knop.click()
  await vlak.locator('.merk').click()
  await k.waitForURL(/\/nopaves\/\?graaf=tegels$/)
  assert.equal(await k.locator('#soortkeuze [data-soort="rondje"]').getAttribute('aria-pressed'), 'true', 'het logo: naar Rondje')
  // oude links: kamperen.html en ?kamperen=1 openen de planner in de app, met de tocht
  await k.goto(basis + 'kamperen.html?graaf=tegels#tocht=' + encodeURIComponent('{"v":1}'))
  await k.waitForURL(/\?graaf=tegels&modus=kamperen#tocht=/)
  await k.goto(basis + '?kamperen=1&graaf=tegels')
  await k.waitForURL(/modus=kamperen/)
  await vlak.locator('#telling b').waitFor({ timeout: 30000 })
  // een gedeelde tochtlink openen terwijl de app al open staat (alleen de hash verandert): de planner krijgt hem
  await k.goto(basis + '?graaf=tegels')
  await k.waitForSelector('#soortkeuze [data-soort="kamperen"]')
  const gedeeld = naarLink(nieuweTocht({ start: { naam: 'Linkstart', coords: [52.01, 4.36] }, eind: { naam: 'Linkeind', coords: [51.92, 4.25] } }))
  await k.evaluate((h) => { location.hash = h }, gedeeld)
  await k.waitForURL(/modus=kamperen#tocht=/)
  await k.locator('#kampvak').waitFor()
  await vlak.locator('#links-inhoud').filter({ hasText: 'Linkstart' }).waitFor({ timeout: 30000 })
  assert.deepEqual(kf, [], 'geen paginafouten')
  stap('Kamperen naast Rondje en A naar B: heen en terug zonder iets kwijt te raken, terug in de geschiedenis, het logo, oude links, een gedeelde tochtlink in dezelfde tab')
  await kc.close()
}

// ---- ?stations=ringen (snelheid stap 5): naar station met de kaarttegels, via de knoppen ----
// de ringen werken alleen bij de tegels (bronnen.js planStations); in Delft is de graaf de standaard, vandaar ?graaf=tegels
{
  const opties = mobiel ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: 1440, height: 900 } }
  const rc = await browser.newContext({ ...opties, geolocation: { latitude: 52.0116, longitude: 4.3571 }, permissions: ['geolocation'] })
  const r = await rc.newPage()
  const rf = []
  r.on('pageerror', (e) => rf.push('PAGEERROR ' + e.message))
  await r.goto(basis + '?stations=ringen&graaf=tegels')
  await naarStation(r)
  await r.locator('#snelkeuzes [data-waarde="15"]').click()
  await r.locator('#startregel [data-start="locatie"]').click()
  await r.waitForFunction(() => !document.getElementById('planKnop').disabled, null, { timeout: 15000 })
  await r.locator('#planKnop').click()
  await r.waitForFunction(() => (!document.getElementById('resultaat').hidden && !window.onverhard.bezig()) || !!document.getElementById('fout').textContent, null, { timeout: 300000 })
  assert.equal(await r.locator('#fout').textContent(), '', 'geen fout')
  const u = await r.evaluate(() => ({ n: window.onverhard.uitslag().opties.length, bron: window.onverhard.uitslag().graafBron, km: window.onverhard.uitslag().opties[0].km }))
  assert.ok(u.n >= 1, `routes naar stations: ${u.n}`)
  assert.notEqual(u.bron, 'vooraf', 'met ?graaf=tegels rekent hij op de tegels')
  assert.deepEqual(rf, [], 'geen paginafouten')
  stap(`?stations=ringen (met ?graaf=tegels): Station 15 km vanaf je locatie, ${u.n} routes, A ${u.km.toFixed(1)} km`)
  await rc.close()
}

// ---- UX fase 2: de plankaart, alles via de knoppen ----
{
  const NIEUW = basis // de nieuwe interface is de standaard
  const opties = mobiel ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: 1440, height: 900 } }
  const pc = await browser.newContext({ ...opties, geolocation: { latitude: 52.0116, longitude: 4.3571 }, permissions: ['geolocation'], acceptDownloads: true })
  const q = await pc.newPage()
  const qf = []
  q.on('pageerror', (e) => qf.push('PAGEERROR ' + e.message))
  q.on('dialog', (d) => { qf.push('BROWSERVENSTER ' + d.type() + ': ' + d.message()); d.dismiss() })
  let planVerzoeken = 0
  q.on('request', (r) => { if (/brouter/.test(r.url())) planVerzoeken += 1 }) // tegels vooraf ophalen (stap 2) is geen plannen
  await q.goto(NIEUW)
  await q.waitForFunction(() => /Mijn locatie/.test(document.getElementById('startregel').textContent), null, { timeout: 15000 })
  assert.ok(await q.locator('#plankaart').isVisible(), 'plankaart zichtbaar')
  assert.ok(await q.locator('#stapper').isHidden(), 'geen stappenbalk bij een rondje')
  assert.equal(await q.locator('.leaflet-marker-icon .punt').count(), 1, 'een zichtbare pin op je locatie')
  assert.equal(await q.locator('[data-soort="rondje"]').getAttribute('aria-pressed'), 'true')
  assert.equal((await q.locator('#planKnop').textContent()).trim(), 'Plan rondje')
  await q.waitForTimeout(2500)
  assert.ok(await q.locator('#resultaat').isHidden(), 'nooit automatisch plannen bij openen')
  assert.equal(planVerzoeken, 0, 'geen planverzoeken bij openen')
  assert.ok(!(await q.evaluate(() => (JSON.parse(localStorage.getItem('paadjes.log') || '[]')).some((r) => r.ev === 'plan_start'))), 'niet gepland bij openen')
  if (mobiel) {
    const pk = await q.evaluate(() => ({ stand: window.onverhard.sheet.stand(), knop: document.getElementById('planKnop').getBoundingClientRect().bottom, h: innerHeight }))
    assert.equal(pk.stand, 'piek', 'de plankaart staat in de piek')
    assert.ok(pk.knop <= pk.h, `de hoofdknop is zichtbaar in de piek (${Math.round(pk.knop)} ≤ ${pk.h})`)
  }
  stap('plankaart: Mijn locatie (toestemming was er al) met pin, geen stappenbalk, niet automatisch gepland')

  // soort onthouden
  await naarStation(q)
  assert.equal((await q.locator('#planKnop').textContent()).trim(), 'Zoek routes naar stations')
  await q.reload()
  await q.waitForSelector('#plankaart:not([hidden])')
  assert.equal(await q.locator('[data-meer="station"]').getAttribute('aria-pressed'), 'true', 'laatste soort onthouden')
  assert.equal(await q.locator('[data-soort="meer"]').getAttribute('aria-pressed'), 'true', 'Station staat onder Meer')
  await aanpassen(q)
  await q.locator('[data-soort="route"]').click()
  assert.ok(await q.locator('#afstandregel').isHidden(), 'geen afstand bij A naar B')
  assert.equal((await q.locator('#planKnop .planlabel').textContent()).trim(), 'Plan route')
  // de uitgeschakelde hoofdknop zegt waarom (als tekst, dus ook voor een schermlezer)
  assert.ok(await q.locator('#planKnop').isDisabled(), 'A naar B met alleen een start: nog niet plannen')
  assert.equal((await q.locator('#planKnop .planreden').textContent()).trim(), 'Kies nu het eind')
  await aanpassen(q)
  await q.locator('[data-soort="rondje"]').click()
  stap('segmentknop: Station en A naar B, laatste keuze onthouden')

  // afstand: stepper, snelkeuze, typen
  await q.locator('#kmPlus').click()
  const km1 = Number(await q.locator('#kmGetal').textContent())
  await q.locator('#snelkeuzes [data-waarde="15"]').click()
  assert.equal(await q.locator('#kmGetal').textContent(), '15')
  await q.locator('#kmMin').click()
  assert.equal(await q.locator('#kmGetal').textContent(), '14')
  await q.locator('#kmWaarde').click()
  await q.locator('#kmInvoer').fill('99')
  await q.locator('#kmInvoer').press('Enter')
  assert.equal(await q.locator('#kmGetal').textContent(), '60', 'hooguit 60 km')
  await q.locator('#kmWaarde').click()
  await q.locator('#kmInvoer').fill('8')
  await q.locator('#kmInvoer').press('Enter')
  assert.equal(await q.locator('#kmGetal').textContent(), '8')
  await q.reload()
  await q.waitForSelector('#plankaart:not([hidden])')
  assert.equal(await q.locator('#kmGetal').textContent(), '8', 'laatste afstand onthouden')
  stap(`afstand: + (${km1}), 15, −, typen 99 → 60, typen 8 en onthouden`)

  // voorkeuren op één plek
  await q.locator('#voorkeurregel').click()
  assert.ok(await q.locator('#voorkeuren').isVisible())
  for (const id of ['ondergrond', 'strand', 'kaartje', 'heuvels', 'vorm', 'law', 'grondig', 'themakeuze', 'tempoWaarde']) assert.ok(await q.locator(`#voorkeuren #${id}`).count(), `voorkeur ${id} in het venster`)
  if (await q.locator('#strand').isChecked()) await q.locator('#voorkeuren label:has(#strand)').click()
  await q.locator('#themakeuze [data-keuze="bos"]').click()
  assert.equal(await q.evaluate(() => document.documentElement.dataset.theme), 'dark')
  await q.locator('#themakeuze [data-keuze="veldboek"]').click()
  await q.locator('#tempoPlus').click()
  assert.match(await q.locator('#tempoWaarde').textContent(), /6:00/)
  await q.locator('#tempoPlus').click()
  assert.match(await q.locator('#tempoWaarde').textContent(), /6:05/)
  await q.locator('#tempoWaarde').click()
  assert.equal(await q.locator('#tempoInvoer').getAttribute('inputmode'), 'numeric', 'numeriek toetsenbord')
  await q.locator('#tempoInvoer').fill('')
  await q.locator('#tempoInvoer').pressSequentially('545')
  assert.equal(await q.locator('#tempoInvoer').inputValue(), '5:45', 'masker m:ss')
  await q.locator('#tempoInvoer').press('Enter')
  assert.match(await q.locator('#tempoWaarde').textContent(), /5:45/)
  await q.locator('#voorkeurenDicht').click()
  const regel = await q.locator('#voorkeurtekst').textContent()
  assert.ok(!/strand overslaan/.test(regel) && /5:45\/km/.test(regel), `voorkeurregel: ${regel}`)
  // strand weer aan (zoals de standaard)
  await q.locator('#voorkeurregel').click()
  await q.locator('#voorkeuren label:has(#strand)').click()
  await q.locator('#voorkeurenDicht').click()
  stap(`voorkeuren op één plek: ${regel}`)

  // plannen met de hoofdknop
  await q.locator('#planKnop').click()
  await q.waitForFunction(() => (!document.getElementById('resultaat').hidden && !(window.onverhard.bezig && window.onverhard.bezig())) || !document.getElementById('fout').hidden, null, { timeout: 300000 })
  assert.equal(await q.locator('#fout').textContent(), '')
  await q.waitForTimeout(800)
  assert.match(await q.locator('#tijdregel').textContent(), /^ca\. \d+ min \(5:45\/km, vlak\)$/, 'tijdsindicatie met tempo')
  assert.equal(await q.locator('#opties .toon').count(), 0, 'geen op-kaart-vinkjes')
  assert.ok(await q.locator('#details').evaluate((d) => !d.open), 'Details ingeklapt')
  if (mobiel) {
    assert.match(await q.locator('#piekbalk').textContent(), /\d+% onverhard · \d+% half/)
    assert.ok(await q.locator('#piekbalk [data-proxy="gpx"]').isVisible(), 'GPX in de piek')
  }
  const n = await q.locator('#opties .optie').count()
  if (mobiel) await q.evaluate(() => window.onverhard.sheet.zet('half'))
  if (n > 1) {
    await q.locator('#andereRoute').click()
    assert.equal(await q.evaluate(() => window.onverhard.krijgPlan().naam), 'B', 'Andere route kiest B')
    await q.locator('#andereRoute').click()
  }
  await q.locator('#details > summary').click()
  assert.ok(await q.locator('#tabs').isVisible(), 'Details open: ondergrond en hoogte')
  await q.locator('#details > summary').click()
  stap(`resultaat: tijd, ${n} routes compact, Andere route, Details ingeklapt`)

  // GPX zonder tijdstempels
  const [dl] = await Promise.all([q.waitForEvent('download'), q.locator('#gpx').click()])
  const gpxTekst = (await import('node:fs')).readFileSync(await dl.path(), 'utf8')
  assert.ok(!/<time>/.test(gpxTekst), 'GPX zonder tijden')
  stap('GPX zonder <time>')

  // bewaren zonder browservenster, naam wijzigen, verwijderen met ongedaan maken
  await q.locator('#bewaar').click()
  await q.waitForSelector('#toast:not([hidden])')
  assert.match(await q.locator('#toast').textContent(), /Bewaard: Rondje/)
  await q.locator('#toast button', { hasText: 'Naam wijzigen' }).click()
  await q.locator('#toast input').fill('Mijn testrondje')
  await q.locator('#toast button[type="submit"]').click()
  assert.equal(await q.evaluate(() => JSON.parse(localStorage.getItem('paadjes.routes'))[0].naam), 'Mijn testrondje')
  await q.locator('#deel').click()
  await q.waitForTimeout(300)
  assert.ok(/Gekopieerd/.test(await q.locator('#deel').textContent()) || await q.locator('#toast .kopieervak').isVisible(), 'link gekopieerd of zichtbaar om te kopiëren')
  stap('Bewaar slaat direct op, Naam wijzigen in de melding, Link kopiëren zonder browservenster')

  // Nieuw: één knop
  assert.ok(await q.locator('#nieuwKnop').isVisible())
  assert.equal(await q.locator('#opnieuw').isVisible(), false, '↺ weg in de nieuwe interface')
  await q.locator('#nieuwKnop').click()
  assert.ok(await q.locator('#resultaat').isHidden(), 'Nieuw: resultaat weg')
  assert.ok(await q.locator('#terug').isVisible(), '↶ zichtbaar: er is iets ongedaan te maken')
  assert.equal(await q.locator('[data-soort="rondje"]').getAttribute('aria-pressed'), 'true', 'soort blijft')

  // Meer: mijn routes en verwijderen met ongedaan maken
  await q.locator('#mijnKnop').click()
  assert.match(await q.locator('#mijnplek').textContent(), /Mijn testrondje/)
  await q.locator('#bewaardlijst li button.klein').first().click()
  assert.match(await q.locator('#toast').textContent(), /Verwijderd/)
  assert.equal(await q.evaluate(() => JSON.parse(localStorage.getItem('paadjes.routes')).length), 0)
  await q.locator('#toast button', { hasText: 'Ongedaan maken' }).click()
  assert.equal(await q.evaluate(() => JSON.parse(localStorage.getItem('paadjes.routes'))[0].naam), 'Mijn testrondje', 'ongedaan maken zet hem terug')
  // Tekenen onder Meer houdt het eigen stappenplan
  await q.locator('#mijnKnop').click()
  await aanpassen(q)
  await q.locator('[data-soort="meer"]').click()
  await q.locator('[data-meer="tekenen"]').click()
  assert.ok(await q.locator('#stapper').isVisible(), 'Tekenen: eigen stappenplan')
  assert.ok(await q.locator('#tekenpaneel').isVisible())
  await aanpassen(q)
  await q.locator('[data-soort="rondje"]').click()
  assert.ok(await q.locator('#stapper').isHidden())
  stap('Nieuw, ↶ alleen als er iets te herstellen is, Mijn routes in de kop, Tekenen onder Meer, verwijderen met Ongedaan maken')

  // A naar B: twee tikken op de kaart, dan de knop
  await aanpassen(q)
  await q.locator('[data-soort="route"]').click()
  await q.evaluate(() => { const k = window.onverhard.kaart; k.fire('click', { latlng: L.latLng(52.0116, 4.3571) }) })
  await q.waitForTimeout(500)
  await q.evaluate(() => { const k = window.onverhard.kaart; k.fire('click', { latlng: L.latLng(52.0, 4.37) }) })
  assert.equal(await q.locator('#planKnop').isDisabled(), false, 'A naar B: met twee punten kun je plannen')
  assert.match(await q.locator('#startregel').textContent(), /Start:/)
  await aanpassen(q)
  await q.locator('[data-soort="rondje"]').click()
  stap('A naar B: start en eind op de kaart, dan Plan route')

  // terugknop en sluitknop (telefoon)
  if (mobiel) {
    await q.evaluate(() => window.onverhard.sheet.zet('piek'))
    await q.waitForTimeout(400)
    await q.locator('#sheetgreep').click()
    await q.waitForTimeout(400)
    assert.equal(await q.evaluate(() => window.onverhard.sheet.stand()), 'half')
    await q.goBack()
    await q.waitForTimeout(400)
    assert.equal(await q.evaluate(() => window.onverhard.sheet.stand()), 'piek', 'Back verkleint eerst het paneel')
    assert.ok(q.url().includes('/nopaves/'), 'en blijft in de app')
    await q.evaluate(() => window.onverhard.sheet.zet('vol'))
    await q.waitForTimeout(400)
    assert.ok(await q.locator('#sluitSheet').isVisible(), 'sluitknop in de vol-stand')
    await q.locator('#sluitSheet').click()
    await q.waitForTimeout(400)
    assert.equal(await q.evaluate(() => window.onverhard.sheet.stand()), 'piek')
    stap('terugknop verkleint eerst het paneel; sluitknop in de vol-stand')
  }

  // station met tempo: aankomsttijd
  await naarStation(q)
  await q.locator('#snelkeuzes [data-waarde="10"]').click()
  await q.locator('#planKnop').click()
  await q.waitForFunction(() => (!document.getElementById('resultaat').hidden && !(window.onverhard.bezig && window.onverhard.bezig())) || !document.getElementById('fout').hidden, null, { timeout: 300000 })
  assert.equal(await q.locator('#fout').textContent(), '')
  assert.match(await q.locator('#tijdregel').textContent(), /aankomst ca\. \d\d:\d\d bij vertrek nu/)
  const nummers = await q.locator('#opties .letter').allTextContents()
  assert.equal(nummers[0], '1', `stations genummerd: ${nummers}`)
  // popup op de route: eerst één korte regel
  if (mobiel) await q.evaluate(() => window.onverhard.sheet.zet('piek'))
  await q.evaluate(() => { const l = []; window.onverhard.kaart.eachLayer((x) => x.getPopup && x.getPopup() && x instanceof L.Polyline && l.push(x)); l[0].openPopup() })
  await q.waitForSelector('.leaflet-popup-content')
  const pop = await q.locator('.leaflet-popup-content').evaluate((e) => ({ eerste: e.querySelector('b').textContent, techniek: !!e.querySelector('details.techniek:not([open])') }))
  assert.match(pop.eerste, /^[a-z ]+, .*\d+ m$/, `korte regel: ${pop.eerste}`)
  assert.ok(pop.techniek, 'techniek ingeklapt')
  stap(`station met tempo: ${await q.locator('#tijdregel').textContent()}; popup "${pop.eerste}"`)
  assert.deepEqual(qf, [], 'geen paginafouten of browservensters')
  await pc.close()
}

// ---- UX fase 3: minuten en gebieden ----
{
  const opties = mobiel ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: 1440, height: 900 } }
  const c3 = await browser.newContext(opties)
  const m = await c3.newPage()
  const mf = []
  m.on('pageerror', (e) => mf.push('PAGEERROR ' + e.message))
  m.on('dialog', (d) => { mf.push('BROWSERVENSTER ' + d.message()); d.dismiss() })
  await m.goto(basis)
  await aanpassen(m)
  await m.locator('[data-soort="rondje"]').click()
  assert.ok(await m.locator('#kmEenheid').isDisabled(), 'zonder tempo geen minuten')
  await m.locator('#voorkeurregel').click()
  await m.locator('#tempoWaarde').click()
  await m.locator('#tempoInvoer').pressSequentially('600')
  await m.locator('#tempoInvoer').press('Enter')
  await m.locator('#voorkeurenDicht').click()
  await m.locator('#kmEenheid').click()
  assert.equal(await m.locator('#kmEenheid').textContent(), 'min')
  await m.locator('#snelkeuzes [data-waarde="60"]').click()
  assert.equal(await m.locator('#afstandnoot').textContent(), '60 min ≈ 10,0 km', 'toon beide')
  await m.locator('#kmPlus').click()
  assert.equal(await m.locator('#afstandnoot').textContent(), '65 min ≈ 10,8 km')
  assert.equal(await m.evaluate(() => JSON.parse(localStorage.getItem('paadjes.v1')).km), 10.8, 'de planner krijgt km = minuten ÷ tempo')
  await m.locator('#kmEenheid').click()
  assert.equal(await m.locator('#kmEenheid').textContent(), 'km')
  assert.match(await m.locator('#afstandnoot').textContent(), /^11 km ≈ 66 min$/)
  stap('afstand in minuten (met tempo 6:00): 60 min ≈ 10,0 km, +5 min, terug naar km')

  // lang drukken in Meijendel: Rondjes in Meijendel & Berkheide
  await m.evaluate(() => window.onverhard.kaart.setView([52.13, 4.35], 14, { animate: false }))
  await m.waitForTimeout(300)
  if (mobiel) {
    await m.evaluate(() => {
      const k = window.onverhard.kaart
      const pt = k.latLngToContainerPoint([52.13, 4.35])
      k.fire('contextmenu', { latlng: L.latLng(52.13, 4.35), originalEvent: { clientX: pt.x, clientY: pt.y, preventDefault() {} } })
    })
  } else {
    const vak = await m.locator('#kaart').boundingBox()
    const pt = await m.evaluate(() => window.onverhard.kaart.latLngToContainerPoint([52.13, 4.35]))
    await m.mouse.click(vak.x + pt.x, vak.y + pt.y, { button: 'right' })
  }
  const item = m.locator('#kaartmenu .gebiedzoek:not([disabled])')
  await item.waitFor({ timeout: 30000 })
  assert.equal(await item.textContent(), 'Rondjes in Meijendel & Berkheide')
  await item.click()
  assert.ok(await m.locator('#binnenchip').isVisible(), 'chip Binnen')
  assert.equal(await m.locator('#binnenNaam').textContent(), 'Meijendel & Berkheide')
  assert.match(await m.locator('#startregel').textContent(), /Start: in Meijendel/)
  await m.locator('#kmEenheid').click() // weer minuten: 60 min = 10 km
  await m.locator('#snelkeuzes [data-waarde="60"]').click()
  await m.locator('#planKnop').click()
  await m.waitForFunction(() => (!document.getElementById('resultaat').hidden && !(window.onverhard.bezig && window.onverhard.bezig())) || !document.getElementById('fout').hidden, null, { timeout: 300000 })
  assert.equal(await m.locator('#fout').textContent(), '')
  // de route blijft binnen het gebied (met de marge die In gebied ook toestaat)
  const binnenDeel = await m.evaluate(() => {
    const ring = window.onverhard.binnen().ring
    const coords = window.onverhard.krijgPlan().traject.coords
    const pip = ([x, y]) => {
      let b = false
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [yi, xi] = ring[i]
        const [yj, xj] = ring[j]
        if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) b = !b
      }
      return b
    }
    return coords.filter(pip).length / coords.length
  })
  assert.ok(binnenDeel >= 0.9, `de route ligt (bijna) helemaal in het gebied: ${(100 * binnenDeel).toFixed(0)}%`)
  await aanpassen(m)
  await m.locator('#binnenWeg').click()
  assert.ok(await m.locator('#binnenchip').isHidden(), '[x] haalt het gebied weg')
  // geen beschermd gebied: geen menu-item
  await m.evaluate(() => window.onverhard.kaart.setView([52.017, 4.383], 15, { animate: false }))
  await m.waitForTimeout(300)
  await m.evaluate(() => {
    const k = window.onverhard.kaart
    const pt = k.latLngToContainerPoint([52.017, 4.383])
    k.fire('contextmenu', { latlng: L.latLng(52.017, 4.383), originalEvent: { clientX: pt.x, clientY: pt.y, preventDefault() {} } })
  })
  await m.waitForFunction(() => !document.querySelector('#kaartmenu .gebiedzoek'), null, { timeout: 30000 })
  assert.deepEqual(mf, [])
  stap('lang drukken in Meijendel: "Rondjes in Meijendel & Berkheide", chip, plannen binnen het gebied; Delftse Hout: geen menu-item')
  await c3.close()
}

// ---- Snelheid: cache, vooraf ophalen, tussenresultaat, worker met echte Stop ----
{
  const opties = mobiel ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: 1440, height: 900 } }
  const cs = await browser.newContext(opties)
  const v = await cs.newPage()
  const vf = []
  v.on('pageerror', (e) => vf.push('PAGEERROR ' + e.message))
  // de werking met kaarttegels en BGT (buiten de regio Delft, of met ?graaf=tegels); binnen de regio is
  // de vooraf bewerkte graaf de standaard (zie het graafblok verderop)
  await v.goto(`${basis}?graaf=tegels`)
  await aanpassen(v)
  await v.locator('[data-soort="rondje"]').click()
  await v.locator('#snelkeuzes [data-waarde="10"]').click()
  // stap 2: een start tikken haalt de tegels alvast op
  await v.evaluate(() => window.onverhard.kaart.fire('click', { latlng: L.latLng(52.0116, 4.3571) }))
  await v.waitForFunction(() => window.onverhard.vooraf && window.onverhard.vooraf.klaar, null, { timeout: 120000 })
  const vooraf = await v.evaluate(() => window.onverhard.vooraf)
  const inCache = () => v.evaluate(async () => (await (await caches.open('nopaves-data-v1')).keys()).length)
  const n0 = await inCache()
  assert.ok(vooraf.tegels > 10 && n0 >= vooraf.tegels, `vooraf opgehaald: ${vooraf.tegels} tegels in ${vooraf.ms} ms, ${n0} in de cache`)
  stap(`vooraf ophalen na het tikken van de start: ${vooraf.tegels} tegels in ${(vooraf.ms / 1000).toFixed(1)} s`)

  // stap 3: route A meteen (voorlopig), de rest daarna
  let gezien = { voorlopig: false, laad: false }
  await v.locator('#planKnop').click()
  const t0 = Date.now()
  while (Date.now() - t0 < 300000) {
    const s = await v.evaluate(() => ({ res: !document.getElementById('resultaat').hidden, laad: !!document.getElementById('laadregel'), vl: !!document.querySelector('#kern i.voorlopig'), bezig: window.onverhard.bezig(), fout: document.getElementById('fout').textContent }))
    if (s.res && s.laad) gezien.laad = true
    if (s.res && s.vl) gezien.voorlopig = true
    if ((s.res && !s.bezig) || s.fout) break
    await v.waitForTimeout(40)
  }
  assert.equal(await v.locator('#fout').textContent(), '')
  assert.ok(gezien.laad && gezien.voorlopig, `eerst voorlopig met een laadregel: ${JSON.stringify(gezien)}`)
  assert.equal(await v.locator('#laadregel').count(), 0, 'na afloop geen laadregel meer')
  assert.equal(await v.locator('#kern i.voorlopig').count(), 0, 'na de officiële kaart niet meer voorlopig')
  const ms = await v.evaluate(() => ({ eerste: window.onverhard.eersteMs(), totaal: window.onverhard.meting.rapport().totaal }))
  assert.ok(ms.eerste < ms.totaal, `eerst iets te zien (${ms.eerste} ms), daarna alles (${ms.totaal} ms)`)
  stap(`tussenresultaat: route A na ${(ms.eerste / 1000).toFixed(1)} s (voorlopig, met "Nog bezig"), alles na ${(ms.totaal / 1000).toFixed(1)} s`)

  // stap 1: tegels, BGT en AHN staan in de cache
  const soorten = await v.evaluate(async () => {
    const k = await (await caches.open('nopaves-data-v1')).keys()
    return { tegels: k.filter((r) => r.url.includes('openfreemap')).length, bgt: k.filter((r) => r.url.includes('/bgt/')).length, ahn: k.filter((r) => r.url.includes('/ahn/')).length }
  })
  assert.ok(soorten.tegels > 0 && soorten.bgt > 0 && soorten.ahn > 0, `cache: ${JSON.stringify(soorten)}`)
  stap(`?graaf=tegels in Delft: cache ${soorten.tegels} kaarttegels, ${soorten.bgt} BGT-tegels, ${soorten.ahn} AHN-blokken`)

  // stap 4: rekenen in een worker; Stop breekt echt af
  const werkerGeladen = await v.evaluate(() => performance.getEntriesByType('resource').some((e) => e.name.includes('rekenwerker.js')))
  assert.ok(werkerGeladen, 'de rekenwerker is gestart')
  await naarStation(v)
  await v.locator('#snelkeuzes [data-waarde="20"]').click()
  await v.locator('#planKnop').click()
  await v.waitForTimeout(1500)
  // op de telefoon: in de piek staat Stop in de piekbalk; na Meer → Naar een station staat het blad half open
  if (mobiel && await v.locator('#piekbalk [data-proxy="stop"]').isVisible()) await v.locator('#piekbalk [data-proxy="stop"]').click()
  else await v.locator('#stop').click()
  const tStop = Date.now()
  await v.waitForFunction(() => !window.onverhard.bezig(), null, { timeout: 5000 })
  assert.ok(Date.now() - tStop < 3000, 'Stop werkt meteen')
  assert.match(await v.locator('#fout').textContent(), /Gestopt/)
  // daarna gewoon weer plannen (een nieuwe worker)
  await aanpassen(v)
  await v.locator('[data-soort="rondje"]').click()
  await v.locator('#planKnop').click()
  await v.waitForFunction(() => (!document.getElementById('resultaat').hidden && !window.onverhard.bezig()) || (document.getElementById('fout').textContent && !/Gestopt/.test(document.getElementById('fout').textContent)), null, { timeout: 300000 })
  assert.equal(await v.locator('#fout').textContent(), '')
  assert.deepEqual(vf, [])
  stap(`rekenwerker: Stop na 1,5 s breekt binnen 3 s af, daarna opnieuw plannen lukt`)
  await cs.close()
}

// ---- Snelheid stap 6: A naar B met de Paadjes-router (?router=paadjes, de nieuwe naam), versleepbaar ----
{
  const opties = mobiel ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: 1440, height: 900 } }
  const c6 = await browser.newContext(opties)
  const e = await c6.newPage()
  const ef = []
  e.on('pageerror', (x) => ef.push('PAGEERROR ' + x.message))
  let brouter = 0
  e.on('request', (r) => { if (/brouter\.de/.test(r.url())) brouter += 1 })
  await e.goto(`${basis}?router=paadjes`)
  await aanpassen(e)
  await e.locator('[data-soort="route"]').click()
  await e.evaluate(() => window.onverhard.kaart.fire('click', { latlng: L.latLng(52.0116, 4.3571) }))
  await e.waitForTimeout(450)
  await e.evaluate(() => window.onverhard.kaart.fire('click', { latlng: L.latLng(52.0170, 4.3830) }))
  await e.locator('#planKnop').click()
  await e.waitForFunction(() => (!document.getElementById('resultaat').hidden && !window.onverhard.bezig()) || !!document.getElementById('fout').textContent, null, { timeout: 300000 })
  assert.equal(await e.locator('#fout').textContent(), '')
  const info = await e.evaluate(() => ({ router: window.onverhard.uitslag().router, knopen: !!window.onverhard.uitslag().opties[0].knopen, km: window.onverhard.krijgPlan().opties[0].km }))
  assert.equal(info.router, 'nopave', 'A naar B met de Paadjes-router (?router=paadjes)')
  assert.equal(brouter, 0, 'geen BRouter-verzoeken')
  assert.ok(info.knopen, 'de route ligt op het netwerk van de Nopave-router (versleepbaar)')
  // verslepen: een punt halverwege de route 80 px opzij trekken (alleen met een muis)
  if (!mobiel) {
    const voor = await e.evaluate(() => window.onverhard.krijgPlan().traject.coords.length)
    // in CI (geen GPU) kan een sleep verloren gaan terwijl de kaart nog tekent: dan één keer opnieuw, en
    // wachten met een vaste tussentijd in plaats van per beeld
    let versleept = false
    for (let poging = 0; poging < 2 && !versleept; poging++) {
      const pt = await e.evaluate(() => {
        const c = window.onverhard.krijgPlan().traject.coords
        const [lon, lat] = c[Math.floor(c.length / 2)]
        window.onverhard.kaart.setView([lat, lon], 16, { animate: false })
        return window.onverhard.kaart.latLngToContainerPoint([lat, lon])
      })
      await e.waitForTimeout(500 + poging * 1500)
      const vak = await e.locator('#kaart').boundingBox()
      await e.mouse.move(vak.x + pt.x, vak.y + pt.y)
      await e.mouse.down()
      for (let i = 1; i <= 8; i++) await e.mouse.move(vak.x + pt.x + i * 10, vak.y + pt.y - i * 6)
      await e.mouse.up()
      versleept = await e.waitForFunction((n) => window.onverhard.krijgPlan().traject.coords.length !== n, voor, { timeout: 20000, polling: 250 }).then(() => true, () => false)
    }
    const staat = await e.evaluate(() => ({ bezig: window.onverhard.bezig(), fout: document.getElementById('fout').textContent }))
    assert.ok(versleept, `route versleept (${voor} punten, ${JSON.stringify(staat)})`)
    stap(`Nopave-router: A naar B ${info.km.toFixed(2)} km zonder BRouter; route versleept`)
  } else stap(`Nopave-router: A naar B ${info.km.toFixed(2)} km zonder BRouter, op zijn eigen netwerk`)
  assert.deepEqual(ef, [])
  await c6.close()
}

// ---- v1.2.0: A naar B zonder parameter = de Nopave-router binnen de regio Delft, BRouter daarbuiten ----
{
  const opties = mobiel ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: 1440, height: 900 } }
  // elk geval in een verse context: de laatste start en soort worden onthouden
  const planAB = async (query, a, b) => {
    const cr = await browser.newContext(opties)
    const r = await cr.newPage()
    const rf = []
    r.on('pageerror', (x) => rf.push('PAGEERROR ' + x.message))
    let brouter = 0
    r.on('request', (q) => { if (/brouter\.de/.test(q.url())) brouter += 1 })
    await r.goto(`${basis}${query}`)
    await aanpassen(r)
    await r.locator('[data-soort="route"]').click()
    await r.evaluate(([la, lo]) => window.onverhard.kaart.fire('click', { latlng: L.latLng(la, lo) }), a)
    await r.waitForTimeout(450)
    await r.evaluate(([la, lo]) => window.onverhard.kaart.fire('click', { latlng: L.latLng(la, lo) }), b)
    await r.locator('#planKnop').click()
    await r.waitForFunction(() => (!document.getElementById('resultaat').hidden && !window.onverhard.bezig()) || !!document.getElementById('fout').textContent, null, { timeout: 300000 })
    assert.equal(await r.locator('#fout').textContent(), '')
    const uit = await r.evaluate(() => ({ router: window.onverhard.uitslag().router, km: window.onverhard.krijgPlan().opties[0].km }))
    assert.deepEqual(rf, [])
    await cr.close()
    return { ...uit, brouter }
  }
  const delft = await planAB('', [52.0116, 4.3571], [52.0170, 4.3830])
  assert.equal(delft.router, 'nopave', 'A naar B in de regio Delft: standaard de Nopave-router')
  assert.equal(delft.brouter, 0, 'in de regio Delft geen BRouter-verzoeken')
  const utrecht = await planAB('', [52.0907, 5.1214], [52.0850, 5.1500])
  if (metNL) assert.equal(utrecht.router, 'nopave', 'A naar B buiten de regio, met de graaf voor heel NL: Nopave-router')
  else {
    assert.equal(utrecht.router, 'brouter', 'A naar B buiten de regio, zonder de graaf voor heel NL: BRouter')
    assert.ok(utrecht.brouter > 0, 'buiten de regio wel BRouter-verzoeken')
  }
  const dwing = await planAB('?router=brouter', [52.0116, 4.3571], [52.0170, 4.3830])
  assert.equal(dwing.router, 'brouter', '?router=brouter dwingt BRouter af, ook in de regio')
  stap(`A naar B zonder parameter: Delft ${delft.km.toFixed(2)} km met de Nopave-router (0 BRouter-verzoeken), Utrecht met BRouter, ?router=brouter dwingt BRouter af`)
}

// ---- De vooraf bewerkte graaf: standaard binnen de regio Delft (sinds v1.1.0), via de knoppen ----
{
  const opties = mobiel ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: 1440, height: 900 } }
  const cg = await browser.newContext(opties)
  let v = await cg.newPage()
  const vf = []
  v.on('pageerror', (x) => vf.push('PAGEERROR ' + x.message))
  let brouter = 0
  v.on('request', (r) => { if (/brouter\.de/.test(r.url())) brouter += 1 })
  const klaar = () => v.waitForFunction(() => (!document.getElementById('resultaat').hidden && !window.onverhard.bezig()) || !!document.getElementById('fout').textContent, null, { timeout: 300000 })
  const bronnen = () => v.evaluate(() => {
    const b = window.onverhard.meting.rapport().bronnen
    return { graaf: (b.graaf || {}).n || 0, bgt: (b.bgt || {}).n || 0, ahn: (b.ahn || {}).n || 0, bron: window.onverhard.uitslag().graafBron }
  })
  // rondje: start tikken haalt de blokken alvast op; plannen zonder BGT en AHN. Zonder parameter: de
  // vooraf bewerkte graaf is de standaard binnen de regio.
  await v.goto(basis)
  await aanpassen(v)
  await v.locator('[data-soort="rondje"]').click()
  await v.locator('#snelkeuzes [data-waarde="10"]').click()
  await v.evaluate(() => window.onverhard.kaart.fire('click', { latlng: L.latLng(52.0116, 4.3571) }))
  await v.waitForFunction(() => window.onverhard.vooraf && window.onverhard.vooraf.klaar, null, { timeout: 120000 })
  const blokkenInCache = await v.evaluate(async () => (await (await caches.open('nopaves-data-v1')).keys()).filter((r) => /\/graaf(-nl)?\//.test(r.url)).length)
  assert.ok(blokkenInCache >= 1, `blokken vooraf in de cache: ${blokkenInCache}`)
  await v.locator('#planKnop').click()
  await klaar()
  assert.equal(await v.locator('#fout').textContent(), '')
  let b = await bronnen()
  assert.equal(b.bron, 'vooraf', 'rondje uit de vooraf bewerkte graaf')
  assert.ok(b.bgt === 0 && b.ahn === 0, `geen BGT- of AHN-verzoeken: ${JSON.stringify(b)}`)
  const r1 = await v.evaluate(() => { const o = window.onverhard.uitslag().opties[0]; return { score: o.score, km: o.km, hoogte: !!(o.hoogte && o.hoogte.afstand.length > 10), stijgen: o.stijgen } })
  assert.ok(r1.score > 0 && r1.km > 7 && r1.hoogte, `rondje: ${JSON.stringify(r1)}`)
  assert.ok(Number(await v.locator('#kern .score b').textContent()) === r1.score, 'score in de tegel')
  stap(`graaf standaard (zonder parameter) rondje: ${blokkenInCache} blokken vooraf opgehaald, score ${r1.score}, ${r1.km.toFixed(1)} km, hoogteprofiel, 0 BGT/AHN-verzoeken`)
  // station via de segmentknop
  await naarStation(v)
  await v.locator('#snelkeuzes [data-waarde="15"]').click()
  await v.locator('#planKnop').click()
  await klaar()
  assert.equal(await v.locator('#fout').textContent(), '')
  b = await bronnen()
  assert.equal(b.bron, 'vooraf', 'station uit de vooraf bewerkte graaf')
  const nSt = await v.evaluate(() => window.onverhard.uitslag().opties.length)
  assert.ok(nSt >= 2, `routes naar stations: ${nSt}`)
  stap(`graaf standaard station: ${nSt} routes, 0 BGT/AHN-verzoeken (${b.bgt}/${b.ahn})`)
  // buiten de regio: gewoon de huidige werking
  await aanpassen(v)
  await v.locator('[data-soort="rondje"]').click()
  await v.locator('#snelkeuzes [data-waarde="5"]').click()
  await v.evaluate(() => window.onverhard.kaart.fire('click', { latlng: L.latLng(52.0907, 5.1214) }))
  await v.waitForTimeout(450)
  await v.locator('#planKnop').click()
  await klaar()
  assert.equal(await v.locator('#fout').textContent(), '')
  b = await bronnen()
  if (metNL) {
    assert.equal(b.bron, 'vooraf', 'buiten de regio, met de graaf voor heel NL: vooraf')
    stap('graaf buiten de regio (Utrecht): de graaf voor heel NL')
  } else {
    assert.equal(b.bron, 'tegels', 'buiten de regio: kaarttegels')
    assert.ok(b.bgt > 0, 'buiten de regio: BGT zoals altijd')
    stap('graaf buiten de regio (Utrecht): terugval op kaarttegels + BGT')
  }
  // A naar B met de Nopave-router op de vooraf bewerkte graaf, via de oude naam ?router=eigen (alias), en verslepen (verse context: de start in
  // Utrecht van hierboven wordt onthouden, en dat zou terecht een terugval geven)
  await v.close()
  const cg2 = await browser.newContext(opties)
  v = await cg2.newPage()
  v.on('pageerror', (x) => vf.push('PAGEERROR ' + x.message))
  v.on('request', (r) => { if (/brouter\.de/.test(r.url())) brouter += 1 })
  await v.goto(`${basis}?router=eigen`)
  await aanpassen(v)
  await v.locator('[data-soort="route"]').click()
  await v.evaluate(() => window.onverhard.kaart.fire('click', { latlng: L.latLng(52.0116, 4.3571) }))
  await v.waitForTimeout(450)
  await v.evaluate(() => window.onverhard.kaart.fire('click', { latlng: L.latLng(52.0170, 4.3830) }))
  await v.locator('#planKnop').click()
  await klaar()
  assert.equal(await v.locator('#fout').textContent(), '')
  b = await bronnen()
  const ab = await v.evaluate(() => ({ router: window.onverhard.uitslag().router, knopen: !!window.onverhard.uitslag().opties[0].knopen }))
  assert.equal(b.bron, 'vooraf')
  assert.equal(ab.router, 'nopave', '?router=eigen werkt nog als oude naam van de Nopave-router')
  assert.equal(brouter, 0, 'geen BRouter-verzoeken')
  assert.ok(ab.knopen, 'versleepbaar')
  if (!mobiel) {
    const voor = await v.evaluate(() => window.onverhard.krijgPlan().traject.coords.length)
    // het planblok klapt na het plannen in (Paadjes), dan verandert het kaartvak nog: eerst laten uitlopen, dan pas
    // het punt op het scherm uitrekenen (anders pak je naast de lijn en schuift de kaart in plaats van de route)
    await v.waitForTimeout(800)
    await v.evaluate(() => {
      const c = window.onverhard.krijgPlan().traject.coords
      const [lon, lat] = c[Math.floor(c.length / 2)]
      window.onverhard.kaart.invalidateSize({ animate: false })
      window.onverhard.kaart.setView([lat, lon], 16, { animate: false })
    })
    await v.waitForTimeout(500)
    const pt = await v.evaluate(() => {
      const c = window.onverhard.krijgPlan().traject.coords
      const [lon, lat] = c[Math.floor(c.length / 2)]
      return window.onverhard.kaart.latLngToContainerPoint([lat, lon])
    })
    const vak = await v.locator('#kaart').boundingBox()
    await v.mouse.move(vak.x + pt.x, vak.y + pt.y)
    await v.mouse.down()
    for (let i = 1; i <= 8; i++) await v.mouse.move(vak.x + pt.x + i * 10, vak.y + pt.y - i * 6)
    await v.mouse.up()
    await v.waitForFunction((n) => window.onverhard.krijgPlan().traject.coords.length !== n, voor, { timeout: 30000 })
    const naSlepen = await bronnen()
    assert.equal(naSlepen.bgt, 0, 'verslepen op de vooraf bewerkte graaf: geen BGT')
    stap('graaf A naar B: ?router=eigen (oude naam) geeft de Nopave-router op de vooraf bewerkte graaf, zonder BRouter; versleept zonder BGT')
  } else stap('graaf A naar B: ?router=eigen (oude naam) geeft de Nopave-router op de vooraf bewerkte graaf, zonder BRouter')
  assert.deepEqual(vf, [])
  await cg.close()
  await cg2.close()
}

// ---- Veldboek (v1.3.0): routelijnen per ondergrond, met rand; via de knoppen ----
{
  const oc = await browser.newContext(mobiel ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } : { viewport: { width: 1440, height: 900 } })
  const o = await oc.newPage()
  const of = []
  o.on('pageerror', (e) => of.push('PAGEERROR ' + e.message))
  await o.goto(`${basis}#p=52.0116,4.3571&rondje=10`)
  await o.waitForSelector('#planKnop:not([disabled])', { timeout: 20000 })
  // de oude ontwerpschakelaar bestaat niet meer
  assert.equal(await o.locator('link[href^="ontwerp/"]').count(), 0, 'geen extra stijlblad van een ontwerprichting')
  await o.click('#planKnop')
  await o.waitForFunction(() => (!document.getElementById('resultaat').hidden && !(window.onverhard.bezig && window.onverhard.bezig())) || !document.getElementById('fout').hidden, null, { timeout: 300000 })
  assert.equal(await o.locator('#fout').textContent(), '', 'geen foutmelding')
  // hoe zachter de grond, hoe dikker de lijn: onverhard dikker dan asfalt, en elk stuk heeft een rand eronder
  const lijnen = await o.evaluate(() => {
    const st = getComputedStyle(document.documentElement)
    const kleur = (n) => st.getPropertyValue(n).trim().toLowerCase()
    const paden = [...document.querySelectorAll('.leaflet-overlay-pane path')].map((p) => ({ k: (p.getAttribute('stroke') || '').toLowerCase(), w: Number(p.getAttribute('stroke-width')) }))
    const dikte = (n) => paden.filter((p) => p.k === kleur(n)).map((p) => p.w)
    const tik = [...document.querySelectorAll('.leaflet-overlay-pane path.leaflet-interactive')].filter((p) => Number(p.getAttribute('stroke-width')) >= 18).length
    return { onv: dikte('--onverhard'), ges: dikte('--gesloten'), half: dikte('--half'), rand: paden.filter((p) => ['#26291f', '#eef3ea', '#ffffff', '#0f1a14', '#000000'].includes(p.k)).length, tik, n: paden.length }
  })
  // ook dunne stukken (asfalt, onbekend) zijn te raken: elk stuk heeft een brede, onzichtbare tikzone
  assert.ok(lijnen.tik >= lijnen.onv.length + lijnen.ges.length, `elk stuk route heeft een tikzone (${lijnen.tik})`)
  assert.ok(lijnen.onv.length + lijnen.half.length > 0, `route op de kaart in de klassekleuren (${JSON.stringify(lijnen)})`)
  if (lijnen.onv.length && lijnen.ges.length) assert.ok(Math.max(...lijnen.onv) > Math.max(...lijnen.ges), 'onverhard is dikker dan asfalt')
  assert.ok(lijnen.rand >= lijnen.onv.length, 'elk stuk route heeft een rand')
  assert.deepEqual(of, [], 'geen paginafouten')
  await oc.close()
  stap('Veldboek: na Plan rondje staat de route per ondergrond op de kaart, onverhard dikker dan asfalt, met een rand en een tikzone per stuk')
}

// ---- Paadjes: zes thema's, "Kaart donker" en de snelknoppen Tent en Zon; alles via de knoppen ----
{
  const opties = mobiel ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } : { viewport: { width: 1440, height: 900 } }
  const tc = await browser.newContext({ ...opties, colorScheme: 'light' })
  // een gebruiker van Nopav.es die donker had gekozen: dat blijft zo (Bos)
  await tc.addInitScript(() => { if (!sessionStorage.getItem('gezet')) { localStorage.setItem('onverhard.thema', 'donker'); sessionStorage.setItem('gezet', '1') } })
  const t = await tc.newPage()
  const tf = []
  t.on('pageerror', (e) => tf.push('PAGEERROR ' + e.message))
  await t.goto(`${basis}#p=52.0116,4.3571&rondje=10`)
  await t.waitForSelector('#planKnop:not([disabled])', { timeout: 20000 })
  const ds = () => t.evaluate(() => ({ ...document.documentElement.dataset }))
  let d = await ds()
  assert.equal(d.thema, 'bos', 'de oude keuze "donker" wordt Bos')
  assert.equal(d.kaart, 'donker')
  // de keuzelijst in de voorkeuren: Automatisch en zes thema's
  await t.locator('#voorkeurregel').click()
  assert.equal(await t.locator('#themakeuze [data-keuze]').count(), 7, 'Automatisch en zes thema\'s')
  for (const naam of ['Veldboek', 'Bos', 'Heide', 'Duin', 'Tent', 'Zon']) assert.ok(await t.locator(`#themakeuze button:has-text("${naam}")`).count(), naam)
  await t.locator('#themakeuze [data-keuze="heide"]').click()
  d = await ds()
  assert.deepEqual([d.thema, d.theme, d.kaart], ['heide', 'light', 'licht'], 'Heide: licht thema, lichte kaart')
  assert.equal(await t.locator('#themakeuze [data-keuze="heide"]').getAttribute('aria-pressed'), 'true')
  assert.equal(await t.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--route').trim().toUpperCase()), '#5A2A6E', 'de kleuren van Heide')
  // Kaart donker apart van het thema
  await t.locator('#kaartdonker [data-kaartdonker="altijd"]').click()
  assert.equal((await ds()).kaart, 'donker', 'Kaart donker: altijd')
  await t.locator('#kaartdonker [data-kaartdonker="nooit"]').click()
  assert.equal((await ds()).kaart, 'licht', 'Kaart donker: nooit')
  await t.locator('#kaartdonker [data-kaartdonker="auto"]').click()
  await t.locator('#voorkeurenDicht').click()
  // snelknoppen op de kaart: één tik naar Tent, nog een tik terug naar Heide; Zon idem
  await t.locator('.snelthema [data-snel="tent"]').click()
  d = await ds()
  assert.deepEqual([d.thema, d.kaart], ['tent', 'nacht'], 'snelknop Tent: rood thema en nachtkaart')
  assert.equal(await t.locator('.snelthema [data-snel="tent"]').getAttribute('aria-pressed'), 'true')
  await t.locator('.snelthema [data-snel="tent"]').click()
  assert.equal((await ds()).thema, 'heide', 'nog een tik: terug naar wat je had')
  await t.locator('.snelthema [data-snel="zon"]').click()
  d = await ds()
  assert.deepEqual([d.thema, d.kaart], ['zon', 'helder'], 'snelknop Zon: hoog contrast en heldere kaart')
  // de keuze blijft bewaard na herladen
  await t.reload()
  await t.waitForSelector('#planKnop:not([disabled])', { timeout: 20000 })
  assert.equal((await ds()).thema, 'zon', 'keuze bewaard')
  await t.locator('.snelthema [data-snel="zon"]').click()
  assert.equal((await ds()).thema, 'heide')
  // automatisch volgt het systeem: donker → Bos, meer contrast → Zon
  await t.locator('#voorkeurregel').click()
  await t.locator('#themakeuze [data-keuze="auto"]').click()
  await t.locator('#voorkeurenDicht').click()
  await t.emulateMedia({ colorScheme: 'dark' })
  await t.waitForFunction(() => document.documentElement.dataset.thema === 'bos')
  await t.emulateMedia({ colorScheme: 'light', contrast: 'more' })
  await t.waitForFunction(() => document.documentElement.dataset.thema === 'zon')
  await t.emulateMedia({ colorScheme: 'light', contrast: 'no-preference' })
  await t.waitForFunction(() => document.documentElement.dataset.thema === 'veldboek')
  assert.deepEqual(tf, [], 'geen paginafouten')
  await tc.close()
  stap('thema\'s: oude keuze wordt Bos, zes thema\'s in de voorkeuren, Kaart donker apart, snelknoppen Tent en Zon (heen en terug), bewaard, automatisch volgt donker en meer contrast')
}

// ---- Paadjes: de overstap (oude opslag gaat mee, eenmalige aankondiging); via de knoppen ----
{
  const opties = mobiel ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } : { viewport: { width: 1440, height: 900 } }
  const oc = await browser.newContext(opties)
  // iemand die Nopav.es al gebruikte: instellingen en de lokale teller onder de oude namen
  await oc.addInitScript(() => {
    if (sessionStorage.getItem('gezet')) return
    localStorage.setItem('onverhard.v1', JSON.stringify({ km: 12 }))
    localStorage.setItem('nopaves.log', JSON.stringify([{ t: 1, ev: 'start', d: {} }]))
    sessionStorage.setItem('gezet', '1')
  })
  const o = await oc.newPage()
  const of = []
  o.on('pageerror', (e) => of.push('PAGEERROR ' + e.message))
  await o.goto(basis)
  await o.waitForSelector('#aankondiging:not([hidden])')
  assert.equal(await o.locator('#aankondigingKop').textContent(), 'Nopav.es heet nu Paadjes')
  assert.equal(await o.title(), 'Paadjes')
  assert.equal(await o.locator('h1.wm').getAttribute('aria-label'), 'Paadjes')
  const opgeslagen = await o.evaluate(() => [localStorage.getItem('paadjes.v1'), localStorage.getItem('onverhard.v1'), JSON.parse(localStorage.getItem('paadjes.log')).length >= 1])
  assert.equal(JSON.parse(opgeslagen[0]).km, 12, 'instellingen meegekomen')
  assert.ok(opgeslagen[1], 'de oude sleutel blijft staan')
  assert.ok(opgeslagen[2], 'de teller is meegekomen')
  await o.locator('#aankondigingThema').click()
  assert.ok(await o.locator('#voorkeuren').isVisible(), 'Thema kiezen opent de voorkeuren')
  assert.ok(await o.locator('#themakeuze .themaknop').first().isVisible())
  assert.ok(await o.locator('#aankondiging').isHidden())
  await o.locator('#voorkeurenDicht').click()
  // eenmalig: na herladen niet meer
  await o.reload()
  await o.waitForSelector('#startregel')
  await o.waitForTimeout(500)
  assert.ok(await o.locator('#aankondiging').isHidden(), 'de aankondiging komt maar één keer')
  // een nieuwe gebruiker krijgt hem niet
  const nc = await browser.newContext(opties)
  const n = await nc.newPage()
  await n.goto(basis)
  await n.waitForSelector('#startregel')
  await n.waitForTimeout(500)
  assert.ok(await n.locator('#aankondiging').isHidden(), 'geen aankondiging voor wie Nopav.es niet kende')
  await nc.close()
  assert.deepEqual(of, [], 'geen fouten op de pagina')
  await oc.close()
  stap('overstap: instellingen en teller mee onder de nieuwe naam, oude blijven staan; aankondiging eenmalig, Thema kiezen opent de voorkeuren')
}

// ---- Paadjes: de route door de app (docs/paadjes/WORKFLOW.md, punten 2 t/m 6); via de knoppen ----
{
  const opties = mobiel ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } : { viewport: { width: 1440, height: 900 } }
  // eerst zonder toestemming voor de locatie (een eerste bezoek); die komt pas als je op Mijn locatie tikt
  const wc = await browser.newContext({ ...opties, geolocation: { latitude: 52.0050, longitude: 4.3700 } })
  const w = await wc.newPage()
  const wf = []
  w.on('pageerror', (e) => wf.push('PAGEERROR ' + e.message))
  // eerste bezoek: de startregel noemt de twee manieren met tekst
  await w.goto(basis)
  await w.waitForSelector('#startregel.leeg')
  assert.ok(await w.locator('#startregel [data-start="locatie"]', { hasText: 'Mijn locatie' }).isVisible(), 'Mijn locatie met tekst')
  assert.ok(await w.locator('#startregel [data-start="zoek"]', { hasText: 'Zoek' }).isVisible(), 'Zoek met tekst')
  // Meer is alleen plannen; Mijn routes en GPX openen staan in de kop
  assert.equal(await w.locator('#meerlijst [data-meer="mijn"], #meerlijst [data-meer="gpx"]').count(), 0, 'Mijn routes en GPX niet meer onder Meer')
  await aanpassen(w)
  await w.locator('[data-soort="meer"]').click()
  assert.ok(await w.locator('#meerlijst').isVisible())
  assert.ok(await w.locator('#planKnop').isHidden(), 'Meer open: geen Plan-knop van de vorige soort eronder')
  await aanpassen(w)
  await w.locator('[data-soort="meer"]').click()
  assert.ok(await w.locator('#planKnop').isVisible(), 'Meer dicht: de Plan-knop is terug')
  await w.locator('#mijnKnop').click()
  assert.ok(await w.locator('#mijnplek').isVisible(), 'Mijn routes open')
  assert.ok(await w.locator('#mijnplek #mijnGpx', { hasText: 'GPX openen' }).isVisible(), 'GPX openen bij Mijn routes')
  assert.match(await w.locator('#mijnplek').textContent(), /Nog geen bewaarde routes/)
  await w.locator('#mijnKnop').click()
  assert.ok(await w.locator('#mijnplek').isHidden())
  // de kaart onthouden: na herladen begin je waar je keek (nog zonder punten: met een route of je locatie zet de app de kaart daar)
  await w.evaluate(() => window.onverhard.kaart.setView([51.9851, 4.3786], 14, { animate: false }))
  await w.waitForTimeout(1200)
  const w2 = await wc.newPage()
  await w2.goto(basis)
  await w2.waitForSelector('#startregel')
  const c = await w2.evaluate(() => { const m = window.onverhard.kaart; return [m.getCenter().lat, m.getCenter().lng, m.getZoom()] })
  assert.ok(Math.abs(c[0] - 51.9851) < 0.01 && Math.abs(c[1] - 4.3786) < 0.01 && c[2] === 14, `kaart onthouden (${c})`)
  await w2.close()
  // A naar B: start en eind in twee regels; het eind zoeken kan pas na de start
  await wc.grantPermissions(['geolocation'])
  await aanpassen(w)
  await w.locator('[data-soort="route"]').click()
  assert.ok(await w.locator('#eindregel').isVisible(), 'eindregel bij A naar B')
  assert.ok(await w.locator('#eindregel [data-eind="zoek"]').isDisabled(), 'eind zoeken: eerst een start')
  await w.locator('#startregel [data-start="locatie"]').click()
  await w.waitForFunction(() => /Start: Mijn locatie/.test(document.getElementById('startregel').textContent))
  assert.ok(await w.locator('#eindregel [data-eind="zoek"]').isEnabled())
  await w.locator('#eindregel [data-eind="zoek"]').click()
  assert.ok(await w.locator('#eindzoekplek #zoek').isVisible(), 'het zoekveld staat onder de eindregel')
  await w.locator('#zoek').fill('Delft station')
  await w.locator('#zoekresultaten li button').first().click({ timeout: 20000 })
  await w.waitForFunction(() => /Eind: /.test(document.getElementById('eindregel').textContent))
  const eind = (await w.locator('#eindregel .starttekst b').textContent()).replace('Eind: ', '')
  assert.ok(await w.locator('#planKnop').isEnabled(), 'start en eind: Plan route kan')
  await w.locator('#eindregel [data-eind="keerom"]').click()
  assert.match(await w.locator('#startregel').textContent(), new RegExp(`Start: ${eind.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`), 'Keer om: het eind wordt de start')
  assert.match(await w.locator('#eindregel').textContent(), /Eind: Mijn locatie/)
  // Zoek in de startregel terwijl er al een start is: de start verhuist, het eind blijft
  await w.locator('#startregel [data-start="zoek"]').click()
  assert.ok(await w.locator('#zoekplek #zoek').isVisible(), 'het zoekveld staat onder de startregel')
  await w.locator('#zoek').fill('Den Hoorn')
  await w.locator('#zoekresultaten li button').first().click({ timeout: 20000 })
  await w.waitForFunction(() => /Start: .*Hoorn/.test(document.getElementById('startregel').textContent))
  assert.match(await w.locator('#eindregel').textContent(), /Eind: Mijn locatie/, 'zoeken bij de start laat het eind staan')
  // na het plannen: één knop Aanpassen, het planblok klapt pas open als je erom vraagt
  await aanpassen(w)
  await w.locator('[data-soort="rondje"]').click()
  await w.locator('#planKnop').click()
  await w.waitForFunction(() => (!document.getElementById('resultaat').hidden && !(window.onverhard.bezig && window.onverhard.bezig())) || !document.getElementById('fout').hidden, null, { timeout: 300000 })
  assert.equal(await w.locator('#fout').textContent(), '', 'geen foutmelding')
  if (mobiel) await w.evaluate(() => window.onverhard.sheet.zet('vol'))
  assert.ok(await w.locator('#aanpassenKnop').isVisible(), 'knop Aanpassen onder de route')
  assert.ok(await w.locator('#plankaart').isHidden(), 'planblok dicht na het plannen')
  await w.locator('#aanpassenKnop').click()
  assert.ok(await w.locator('#plankaart').isVisible(), 'Aanpassen: planblok open')
  assert.equal(await w.locator('#aanpassenKnop').getAttribute('aria-expanded'), 'true')
  assert.match(await w.locator('#nieuw').textContent(), /^Nieuwe route$/, 'zelfde woord: Nieuwe route')
  // Mijn routes in de kop werkt ook als het planblok na het plannen dicht is
  await w.locator('#aanpassenKnop').click()
  assert.ok(await w.locator('#plankaart').isHidden(), 'Aanpassen nog eens: planblok weer dicht')
  await w.locator('#mijnKnop').click()
  assert.ok(await w.locator('#mijnplek').isVisible(), 'Mijn routes open, ook na het plannen')
  assert.deepEqual(wf, [], 'geen paginafouten')
  await wc.close()
  stap('route door de app: startregel met tekst, Meer alleen plannen, Mijn routes en GPX in de kop, A naar B met eindregel (zoeken, Keer om), kaart onthouden, Aanpassen na het plannen')
}

// ---- meldingen, overslaanlink en kaartbediening; alles via de knoppen en het toetsenbord ----
{
  const opties = mobiel ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } : { viewport: { width: 1440, height: 900 } }
  // zonder service worker: dan gaan alle verzoeken langs page.route en setOffline
  const mc = await browser.newContext({ ...opties, serviceWorkers: 'block' })
  const m = await mc.newPage()
  const mf = []
  m.on('pageerror', (e) => mf.push('PAGEERROR ' + e.message))
  await m.goto(`${basis}#p=52.0116,4.3571&rondje=10`)
  await m.waitForSelector('#planKnop:not([disabled])', { timeout: 20000 })
  await m.waitForSelector('.maplibregl-canvas', { timeout: 20000 })
  const inBeeld = (id) => m.evaluate((i) => { const r = document.getElementById(i).getBoundingClientRect(); return r.height > 0 && r.top >= 0 && r.bottom <= innerHeight }, id)

  // overslaanlink: de eerste Tab, zichtbaar bij focus; Enter zet de focus in het paneel
  await m.keyboard.press('Tab')
  assert.equal(await m.evaluate(() => document.activeElement.id), 'overslaan', 'de eerste Tab is de overslaanlink')
  await m.waitForTimeout(300)
  assert.ok(await inBeeld('overslaan'), 'overslaanlink in beeld bij focus')
  assert.equal((await m.locator('#overslaan').textContent()).trim(), 'Naar het planpaneel')
  await m.keyboard.press('Enter')
  assert.equal(await m.evaluate(() => document.activeElement.id), 'paneel', 'Enter: de focus staat in het paneel')
  assert.equal(await m.evaluate(() => window.onverhard.bezig()), false, 'Enter op een link plant niet ook nog')
  if (mobiel) assert.notEqual(await m.evaluate(() => window.onverhard.sheet.stand()), 'piek', 'het paneel gaat open')
  await m.keyboard.press('Tab')
  assert.ok(await m.evaluate(() => document.getElementById('paneel').contains(document.activeElement)), 'de volgende Tab blijft in het paneel')
  stap('overslaanlink: eerste Tab, in beeld bij focus; Enter zet de focus in het planpaneel')

  // kaartbediening: Nederlandse namen; op een aanraakscherm geen zoomknoppen, op de pc 44 px rechtsonder
  assert.equal(await m.locator('.leaflet-control-layers-toggle').getAttribute('aria-label'), 'Kaartlagen')
  if (mobiel) assert.ok(await m.locator('.leaflet-control-zoom').isHidden(), 'geen zoomknoppen op een aanraakscherm')
  else {
    assert.deepEqual(await m.locator('.leaflet-control-zoom a').evaluateAll((a) => a.map((x) => x.getAttribute('aria-label'))), ['Inzoomen', 'Uitzoomen'])
    const z = await m.locator('.leaflet-control-zoom-in').boundingBox()
    assert.ok(z.width >= 44 && z.height >= 44 && z.x > 1440 / 2 && z.y > 900 / 2, `zoomknop 44 px rechtsonder (${JSON.stringify(z)})`)
  }
  stap('kaartbediening: Nederlandse namen, zoomknoppen alleen op de pc (44 px, rechtsonder)')

  // een start in het IJsselmeer: een melding in gewone taal, in beeld (ook in de piek), en de start blijft staan
  // terug naar de piek met een tik op het handvat (piek → half → vol → piek)
  for (let i = 0; mobiel && i < 3 && (await m.evaluate(() => window.onverhard.sheet.stand())) !== 'piek'; i++) {
    await m.locator('#sheetgreep').click()
    await m.waitForTimeout(500)
  }
  await m.evaluate(() => window.onverhard.kaart.setView([52.78, 5.33], 10, { animate: false }))
  await m.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {})
  await m.waitForTimeout(2500)
  const water = await m.evaluate(() => { const q = window.onverhard.kaart.latLngToContainerPoint([52.78, 5.33]); const r = document.getElementById('kaart').getBoundingClientRect(); return { x: q.x + r.left, y: q.y + r.top } })
  await m.mouse.click(water.x, water.y)
  await m.waitForSelector('#fout:not([hidden])', { timeout: 5000 })
  assert.match(await m.locator('#fout').textContent(), /in het water/, 'start in het water: een melding')
  assert.ok(await inBeeld('fout'), 'de melding staat in beeld')
  if (mobiel) assert.equal(await m.evaluate(() => window.onverhard.sheet.stand()), 'piek', 'ook in de piek')
  const pin = await m.evaluate(([x, y]) => {
    const p = [...document.querySelectorAll('.leaflet-marker-icon .punt')]
    const r = p[0] && p[0].getBoundingClientRect()
    return { n: p.length, afstand: r ? Math.hypot(r.left + r.width / 2 - x, r.top + r.height / 2 - y) : 0 }
  }, [water.x, water.y])
  assert.ok(pin.n === 1 && pin.afstand > 100, `geen pin in het water, de start bleef in Delft (${JSON.stringify(pin)})`)
  stap('start in het water: melding in beeld (ook in de piek), de start blijft staan')

  // geen internet: meteen een melding met Opnieuw proberen; met internet plant die knop opnieuw
  await mc.setOffline(true)
  await m.locator('#planKnop').click()
  const opnieuw = m.locator('#wacht:not([hidden]) .opnieuwknop, #fout:not([hidden]) .opnieuwknop').first()
  await opnieuw.waitFor({ state: 'visible', timeout: 30000 })
  const melding = await m.evaluate(() => ['wacht', 'fout'].map((i) => document.getElementById(i)).filter((e) => !e.hidden).map((e) => e.textContent).join(' '))
  assert.match(melding, /Geen internetverbinding/, `melding offline: ${melding}`)
  assert.ok(await inBeeld((await m.locator('#wacht').isHidden()) ? 'fout' : 'wacht'), 'de melding staat in beeld')
  assert.equal((melding.match(/Geen internetverbinding/g) || []).length, 1, 'één melding, niet dubbel')
  await mc.setOffline(false)
  await opnieuw.click()
  await m.waitForFunction(() => (!document.getElementById('resultaat').hidden && !window.onverhard.bezig()) || !!document.getElementById('fout').textContent, null, { timeout: 300000 })
  assert.equal(await m.locator('#fout').textContent(), '', 'na Opnieuw proberen: geen fout')
  assert.ok(await m.locator('#wacht').isHidden(), 'na Opnieuw proberen: geen wachtmelding')
  // na plannen staat de hele route in beeld
  await m.waitForTimeout(1500) // het inzoomen wacht op de animatie van het tussenresultaat
  const route = await m.evaluate(() => {
    const k = window.onverhard.kaart
    const b = k.getBounds()
    const c = window.onverhard.krijgPlan().traject.coords
    return { binnen: c.filter(([lon, lat]) => b.contains([lat, lon])).length / c.length, zoom: k.getZoom() }
  })
  assert.ok(route.binnen >= 0.98 && route.zoom >= 12, `na plannen in beeld op de route (${JSON.stringify(route)})`)
  stap('offline: melding "Geen internetverbinding" met Opnieuw proberen; online plant die knop opnieuw en zoomt in op de route')
  // namen voor wie niet ziet: de routekeuze en de snelkeuzes zeggen voluit wat ze zijn
  assert.match(await m.locator('#opties .kies').first().getAttribute('aria-label'), /^Route A, [\d,]+ km, score \d+$/)
  assert.equal(await m.locator('#snelkeuzes [data-waarde="5"]').getAttribute('aria-label'), '5 km')

  // kaartlagen: drinkwater staat aan, winkels standaard uit
  const winkel = m.locator('.kaartlagen button[aria-label^="Winkel"]')
  if (await winkel.count()) assert.equal(await winkel.getAttribute('aria-pressed'), 'false', 'winkellaag standaard uit')
  const drink = m.locator('.kaartlagen button[aria-label^="Drinkwater"]')
  if (await drink.count()) assert.equal(await drink.getAttribute('aria-pressed'), 'true', 'drinkwater standaard aan')
  stap(`kaartlagen: winkels standaard uit (${await winkel.count()} knop), drinkwater aan`)

  // de verbinding valt weg en komt terug terwijl er nog geen route is: 'Weer verbonden' (niet 'Dit duurt lang'),
  // met Opnieuw proberen
  // eigen context met een lege cache, net als bij de trage bron: staan de blokken al in Cache Storage, dan is de
  // route klaar voordat de verbinding wegvalt (zo ging het in CI)
  {
    const wc = await browser.newContext({ ...opties, serviceWorkers: 'block' })
    const vast = []
    await wc.route(/\/graaf(-nl)?\//, (r) => vast.push(r))
    const v = await wc.newPage()
    v.on('pageerror', (e) => mf.push('PAGEERROR ' + e.message))
    await v.goto(`${basis}#p=52.0116,4.3571&rondje=6`)
    await v.waitForSelector('#planKnop:not([disabled])', { timeout: 20000 })
    await v.locator('#planKnop').click()
    // bezig wordt in de klik zelf gezet; de wachtfuncties hieronder kijken met een vaste tussentijd, niet per
    // beeld (raf): in CI zonder GPU tekent de kaart met een lege cache zo zwaar dat beelden lang uitblijven
    assert.ok(await v.evaluate(() => window.onverhard.bezig()), 'na de klik aan het rekenen')
    const elke = { timeout: 15000, polling: 250 }
    await wc.setOffline(true)
    await v.waitForFunction(() => /Geen internetverbinding/.test(document.getElementById('wacht').textContent), null, elke)
    await wc.setOffline(false)
    await v.waitForFunction(() => /Weer verbonden/.test(document.getElementById('wacht').textContent), null, elke)
    assert.doesNotMatch(await v.locator('#wacht').textContent(), /Dit duurt lang/, 'weer verbonden zegt niet dat het lang duurt')
    // eerst Opnieuw proberen, dan pas de graaf loslaten: andersom kan de route al klaar zijn (en de knop weg)
    // voordat de klik aankomt
    await v.locator('#wacht .opnieuwknop').click()
    await wc.unroute(/\/graaf(-nl)?\//)
    for (const r of vast) await r.continue().catch(() => {})
    await v.waitForFunction(() => (!document.getElementById('resultaat').hidden && !window.onverhard.bezig()) || !!document.getElementById('fout').textContent, null, { timeout: 300000 })
    assert.equal(await v.locator('#fout').textContent(), '', 'na Opnieuw proberen: een route')
    assert.ok(await v.locator('#wacht').isHidden(), 'na Opnieuw proberen: geen wachtmelding')
    await v.close()
    stap('verbinding weg en terug tijdens het rekenen: "Weer verbonden" met Opnieuw proberen; daarna een route')
    await wc.close()
  }

  // een bron die niet antwoordt: binnen ~20 s een melding met Opnieuw proberen (alleen op de pc: het wachten kost tijd)
  // eigen context met een lege cache: de tests hiervoor plannen ook in Delft, en staan de blokken al in Cache
  // Storage, dan komt er gewoon (een deel van) een route en terecht geen wachtmelding
  if (!mobiel) {
    const tc = await browser.newContext({ ...opties, serviceWorkers: 'block' })
    const vast = []
    await tc.route(/\/graaf(-nl)?\//, (r) => vast.push(r))
    const r2 = await tc.newPage()
    r2.on('pageerror', (e) => mf.push('PAGEERROR ' + e.message))
    await r2.goto(`${basis}#p=52.0116,4.3571&rondje=8`)
    await r2.waitForSelector('#planKnop:not([disabled])', { timeout: 20000 })
    const t0 = Date.now()
    await r2.locator('#planKnop').click()
    const knop = r2.locator('#wacht:not([hidden]) .opnieuwknop, #fout:not([hidden]) .opnieuwknop').first()
    await knop.waitFor({ state: 'visible', timeout: 40000 })
    const wacht = Math.round((Date.now() - t0) / 1000)
    const tekst = await r2.evaluate(() => ['wacht', 'fout'].map((i) => document.getElementById(i)).filter((e) => !e.hidden).map((e) => e.textContent).join(' '))
    assert.match(tekst, /Dit duurt lang|antwoordt niet/, `melding bij een trage bron: ${tekst}`)
    assert.ok(wacht <= 30, `melding binnen 30 s (${wacht} s)`)
    await tc.unroute(/\/graaf(-nl)?\//)
    for (const r of vast) await r.continue().catch(() => {})
    await knop.click()
    await r2.waitForFunction(() => (!document.getElementById('resultaat').hidden && !window.onverhard.bezig()) || !!document.getElementById('fout').textContent, null, { timeout: 300000 })
    assert.equal(await r2.locator('#fout').textContent(), '', 'na Opnieuw proberen: een route')
    stap(`trage bron: na ${wacht} s "${tekst.split('.')[0]}" met Opnieuw proberen; daarna een route`)
    await tc.close()
  }
  assert.deepEqual(mf, [], 'geen paginafouten')
  await mc.close()
}

await browser.close()
console.log(`klaar (${soort})`)
