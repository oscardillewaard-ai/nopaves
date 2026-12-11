// Weergave van Paadjes op de pagina: welk thema en welke kaart, de keuzelijst in de voorkeuren en de snelknoppen
// voor Tent en Zon op de kaart. De regels zelf staan in thema.js; de kleuren in tokens.css en themas.css.
// De eerste keer zet een klein script in de <head> het thema al (geen flits); dit bestand houdt het daarna bij:
// systeeminstellingen (donker, meer contrast), een keuze in een ander venster of in de ingebedde kampeerplanner
// (storage), en de knoppen. Wie wil weten dat het thema veranderde: document 'paadjes:thema'.
import { THEMAS, THEMA_NAAM, THEMA_SLEUTEL, KAART_SLEUTEL, bepaalThema, kaartVariant, leesThemaKeuze, zetThemaKeuze, leesKaartDonker, zetKaartDonker, pasToe } from './thema.js'

const VORIGE = 'paadjes.thema.vorige' // waar de snelknop naar terug gaat
const opslag = () => { try { return globalThis.localStorage } catch { return null } }
const donkerMq = matchMedia('(prefers-color-scheme: dark)')
const contrastMq = matchMedia('(prefers-contrast: more)')
let keuzeZonderOpslag = null // als er geen opslag is, geldt de keuze tot de pagina sluit
let kaartDonkerZonderOpslag = null

/** Wat er nu geldt: de keuze, het thema, "Kaart donker" en de kaart. */
export function stand() {
  const o = opslag()
  const keuze = keuzeZonderOpslag || (o ? leesThemaKeuze(o) : 'auto')
  const thema = bepaalThema(keuze, { donker: donkerMq.matches, meerContrast: contrastMq.matches })
  const kaartDonker = kaartDonkerZonderOpslag || (o ? leesKaartDonker(o) : 'auto')
  return { keuze, thema, kaartDonker, kaart: kaartVariant(thema, kaartDonker) }
}

/** De kaart die nu op de pagina staat (licht, donker, nacht of helder). */
export function kaartNu() {
  const k = document.documentElement.dataset.kaart
  if (k) return k
  return document.documentElement.dataset.theme === 'dark' || (!document.documentElement.dataset.theme && donkerMq.matches) ? 'donker' : 'licht'
}

/** Zet thema en kaart op de pagina en laat het weten (alleen als er iets veranderde, of met dwing). */
export function toepassen(dwing = false) {
  const s = stand()
  const html = document.documentElement
  const was = `${html.dataset.thema}|${html.dataset.kaart}`
  pasToe(document, s.thema)
  html.dataset.kaart = s.kaart
  if (dwing || was !== `${s.thema}|${s.kaart}`) document.dispatchEvent(new CustomEvent('paadjes:thema', { detail: s }))
  return s
}

export function kies(keuze) {
  const o = opslag()
  if (!o || !zetThemaKeuze(o, keuze)) keuzeZonderOpslag = keuze
  return toepassen()
}
export function kiesKaartDonker(waarde) {
  const o = opslag()
  if (!o || !zetKaartDonker(o, waarde)) kaartDonkerZonderOpslag = waarde
  return toepassen()
}

/** Snelknop: één tik naar Tent of Zon, nog een tik terug naar wat je had. */
export function wissel(snel) {
  const s = stand()
  const o = opslag()
  if (s.thema === snel) {
    let terug = 'auto'
    try { terug = (o && o.getItem(VORIGE)) || 'auto' } catch { /* geen opslag */ }
    return kies(terug === snel ? 'auto' : terug)
  }
  // van Zon naar Tent (of andersom): onthoud niet de andere snelknop, maar wat je daarvoor had
  try { if (o && s.keuze !== 'tent' && s.keuze !== 'zon') o.setItem(VORIGE, s.keuze) } catch { /* geen opslag */ }
  return kies(snel)
}

let luistert = false
/** Volg de systeeminstellingen en keuzes uit andere vensters (ook de ingebedde planner). */
export function luister() {
  if (luistert) return
  luistert = true
  donkerMq.addEventListener('change', () => toepassen())
  contrastMq.addEventListener('change', () => toepassen())
  addEventListener('storage', (e) => {
    if (e.key === null || e.key === THEMA_SLEUTEL || e.key === KAART_SLEUTEL) toepassen()
  })
  toepassen()
}

const ICO = {
  tent: '<svg class="ico" aria-hidden="true" viewBox="0 0 24 24"><path d="M3 20h18M12 4 4 20M12 4l8 16M12 12l-3 8h6z"/></svg>',
  zon: '<svg class="ico" aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/></svg>',
}

/** De twee snelknoppen (Tent, Zon) als Leaflet-bediening op een kaart. */
export function snelknoppen(L, kaart, positie = 'topleft') {
  const Knoppen = L.Control.extend({
    onAdd() {
      const vak = L.DomUtil.create('div', 'snelthema')
      vak.setAttribute('role', 'group')
      vak.setAttribute('aria-label', 'Snel wisselen van thema')
      for (const [naam, uitleg] of [['tent', 'Tent: rood licht voor in het donker'], ['zon', 'Zon: hoog contrast voor fel licht']]) {
        const b = L.DomUtil.create('button', 'snelknop', vak)
        b.type = 'button'
        b.dataset.snel = naam
        b.title = uitleg
        b.setAttribute('aria-label', uitleg)
        b.innerHTML = ICO[naam]
        L.DomEvent.on(b, 'click', (e) => { L.DomEvent.stop(e); wissel(naam) })
      }
      L.DomEvent.disableClickPropagation(vak)
      const bij = () => { const t = stand().thema; for (const b of vak.children) b.setAttribute('aria-pressed', String(b.dataset.snel === t)) }
      document.addEventListener('paadjes:thema', bij)
      bij()
      return vak
    },
  })
  return new Knoppen({ position: positie }).addTo(kaart)
}

/**
 * De keuzelijst in de voorkeuren: Automatisch en de zes thema's, elk met een staaltje in zijn eigen kleuren
 * (de tokens van dat thema via data-staal), en "Kaart donker: automatisch / altijd / nooit".
 */
export function vulKeuzes(themaVak, kaartVak) {
  const uitleg = {
    auto: 'volgt je toestel: licht, donker of hoog contrast', veldboek: 'licht en rustig', bos: 'donker, voor de avond', heide: 'licht, heidepaars',
    duin: 'licht, zand en zee', tent: 'rood licht, je nachtzicht blijft', zon: 'hoog contrast, voor fel licht',
  }
  themaVak.innerHTML = ['auto', ...THEMAS].map((k) => `<button type="button" class="themaknop" data-keuze="${k}" aria-pressed="false">
    <span class="staal" data-staal="${k === 'auto' ? 'auto' : k}" aria-hidden="true"><i></i><b></b></span>
    <span><b>${THEMA_NAAM[k]}</b><small>${uitleg[k]}</small></span></button>`).join('')
  kaartVak.innerHTML = [['auto', 'Automatisch'], ['altijd', 'Altijd'], ['nooit', 'Nooit']].map(([w, t]) => `<button type="button" data-kaartdonker="${w}" aria-pressed="false">${t}</button>`).join('')
  const bij = () => {
    const s = stand()
    for (const b of themaVak.children) b.setAttribute('aria-pressed', String(b.dataset.keuze === s.keuze))
    for (const b of kaartVak.children) {
      b.setAttribute('aria-pressed', String(b.dataset.kaartdonker === s.kaartDonker))
      b.disabled = s.thema === 'tent' || s.thema === 'zon' // die hebben hun eigen kaart
    }
    const eigen = kaartVak.querySelector('button').disabled
    let noot = kaartVak.nextElementSibling
    if (!noot || !noot.classList.contains('kaartnoot')) { noot = document.createElement('p'); noot.className = 'kaartnoot'; kaartVak.after(noot) }
    noot.textContent = eigen ? `${THEMA_NAAM[s.thema]} heeft een eigen kaart.` : 'Automatisch: een donkere kaart bij een donker thema.'
  }
  themaVak.addEventListener('click', (e) => { const b = e.target.closest('[data-keuze]'); if (b) { kies(b.dataset.keuze); bij() } })
  kaartVak.addEventListener('click', (e) => { const b = e.target.closest('[data-kaartdonker]'); if (b && !b.disabled) { kiesKaartDonker(b.dataset.kaartdonker); bij() } })
  document.addEventListener('paadjes:thema', bij)
  bij()
  return bij
}
