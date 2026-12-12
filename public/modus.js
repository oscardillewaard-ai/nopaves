// Eén app (Ronde 2, R3): Rondje, A naar B en Kamperen in dezelfde pagina. De kampeerplanner draait in een eigen
// vlak over de hele app (kamperen.html?ingebed=1 in een iframe): zo blijven zijn drie kolommen, zijn kaart en zijn
// toestand los van de app (geen botsende stijlen of id's), en wissel je met één tik zonder iets kwijt te raken: de
// app en de tocht blijven allebei open. De link zegt waar je bent: ?modus=kamperen#tocht=... voor een tocht, de
// gewone link voor een route. Terug in de geschiedenis wisselt ook terug.
//
// De ingebedde planner praat met deze pagina via postMessage (zelfde origin): { type: 'nopaves', soort } om naar een
// soort van de app te gaan, { type: 'nopaves', hash } als de tocht verandert (voor de link in de adresbalk).

const html = document.documentElement
let vak = null
let kampHash = ''
let naarAppHandler = () => {}
let kaartStand = () => null
let bijWisselHandler = () => {}

/** Voor de app: wordt aangeroepen vlak voordat de planner opent (de app ruimt dan zijn eigen geschiedenis op). */
export function bijWissel(fn) {
  bijWisselHandler = fn
}

/** De kaartuitsnede van de app ([lat, lon, zoom]): de planner opent daar als er nog geen tocht is. */
export function bijKaart(fn) {
  kaartStand = fn
}

/** De vlaggen van de app (?graaf=, ?router=, ...) zonder modus. */
function vlaggen() {
  const q = new URLSearchParams(location.search)
  q.delete('modus')
  q.delete('kamperen')
  return q
}
const kampUrl = () => {
  const q = vlaggen()
  q.set('modus', 'kamperen')
  return `${location.pathname}?${q}${kampHash ? `#${kampHash.replace(/^#/, '')}` : ''}`
}
const appUrl = () => {
  const q = vlaggen().toString()
  return `${location.pathname}${q ? `?${q}` : ''}`
}

export const isKamperen = () => html.dataset.modus === 'kamperen'

/** Laat de app weten wat hij moet doen als de planner naar een soort vraagt (rondje, route, station, meer). */
export function bijNaarApp(fn) {
  naarAppHandler = fn
}

function maakVak() {
  if (vak) return vak
  const q = vlaggen()
  q.set('ingebed', '1')
  const k = kaartStand()
  if (k && !kampHash) q.set('kaart', k.map((x, i) => (i < 2 ? x.toFixed(4) : Math.round(x))).join(','))
  vak = document.createElement('iframe')
  vak.id = 'kampvak'
  vak.title = 'Kampeertocht plannen'
  vak.src = `kamperen.html?${q}${kampHash ? `#${kampHash.replace(/^#/, '')}` : ''}`
  document.body.append(vak)
  return vak
}

/** Naar de kampeerplanner. */
export function naarKamperen({ geschiedenis = true } = {}) {
  bijWisselHandler()
  html.dataset.modus = 'kamperen'
  const app = document.querySelector('.app')
  if (app) app.inert = true
  const v = maakVak()
  if (geschiedenis) history.pushState({ nopavesModus: 'kamperen' }, '', kampUrl())
  // de focus naar de planner, zodat het toetsenbord meteen daar verder gaat
  requestAnimationFrame(() => { try { v.focus() } catch { /* nog niet geladen */ } })
}

/** Terug naar de app, en daar naar deze soort (of de soort die er al stond). */
export function naarApp(soort = null, { geschiedenis = true } = {}) {
  delete html.dataset.modus
  const app = document.querySelector('.app')
  if (app) app.inert = false
  if (geschiedenis) history.pushState({ nopavesModus: 'app' }, '', appUrl())
  if (soort) naarAppHandler(soort)
  const knop = document.querySelector('#soortkeuze [aria-pressed="true"]')
  if (knop) knop.focus()
}

addEventListener('message', (e) => {
  if (e.origin !== location.origin || !vak || e.source !== vak.contentWindow) return
  const d = e.data
  if (!d || (d.type !== 'paadjes' && d.type !== 'nopaves')) return // 'nopaves': een oudere ingebedde versie
  if (typeof d.hash === 'string') {
    kampHash = d.hash
    if (isKamperen()) history.replaceState(history.state, '', kampUrl())
  }
  if (['rondje', 'route', 'station', 'meer'].includes(d.soort)) naarApp(d.soort)
})

addEventListener('popstate', (e) => {
  const m = e.state && e.state.nopavesModus
  const opUrl = new URLSearchParams(location.search).get('modus') === 'kamperen'
  if (m === 'kamperen' || (!m && opUrl && !isKamperen())) naarKamperen({ geschiedenis: false })
  else if ((m === 'app' || !opUrl) && isKamperen()) naarApp(null, { geschiedenis: false })
})

// een gedeelde tochtlink (of #kant=, de kant-en-klare tochten) openen terwijl de app al open staat (alleen de hash verandert): de planner krijgt de
// nieuwe tocht en komt naar voren. Routelinks (#p=...) handelt de app zelf af.
addEventListener('hashchange', () => {
  const h = location.hash.replace(/^#/, '')
  if (!/(?:^|&)(?:tocht=|kant(?:=|&|$))/.test(h) || h === kampHash) return
  kampHash = h
  if (vak) {
    try { vak.contentWindow.location.hash = h } catch { vak.src = vak.src.replace(/#.*$/, '') + '#' + h }
  }
  if (!isKamperen()) naarKamperen({ geschiedenis: false })
  history.replaceState({ nopavesModus: 'kamperen' }, '', kampUrl())
})

/** Bij het laden: ?modus=kamperen (of de oude ?kamperen=1) opent meteen de planner, met de tocht uit de link. */
export function start() {
  const q = new URLSearchParams(location.search)
  if (q.get('modus') === 'kamperen' || q.get('kamperen') === '1') {
    kampHash = location.hash.replace(/^#/, '')
    history.replaceState({ nopavesModus: 'kamperen' }, '', kampUrl())
    naarKamperen({ geschiedenis: false })
  }
}
