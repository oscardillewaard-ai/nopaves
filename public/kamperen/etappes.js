// Kampeerplanner: slaapplekken kiezen langs een basisroute met dynamisch programmeren (B3).
// Framework-vrij, geen DOM (later naar src/core/).
//
// Gegeven een basisroute van lengte L (km) en kandidaat-slaapplekken met hun plek langs de route (langsKm)
// en afstand tot de route (dwarsKm), kies de reeks overnachtingen waarbij elke etappe zo dicht mogelijk bij
// zijn doelafstand ligt. De omweg naar en van een slaapplek telt mee (dwarsKm × omwegFactor, heen en
// terug verdeeld over de twee etappes). Een slaapplek die op die datum dicht is valt af; "onbekend open"
// krijgt strafpunten of valt af (instelbaar). Een laag aandeel onverhard op een stuk geeft strafpunten.
//
// Kosten per etappe = (afwijking / doel)² × 100 + straf onbekend + straf verhard + straf categorie.
// Het DP is O(nachten × kandidaten²); met ~100 kandidaten en 14 nachten is dat ~140.000 stappen.

export const STANDAARD = {
  omwegFactor: 1.3, // een pad naar een plek op 1 km hemelsbreed is gemiddeld ~1,3 km lopen (aanname, zie KAMPEERPLANNER.md)
  strafOnbekend: 6, // gelijk aan ~25% afwijking van de doelafstand
  strafVerhard: 8, // per 100% verhard op het stuk (0 als alles onverhard is)
  minStapKm: 2, // twee overnachtingen liggen minstens zo ver uit elkaar langs de route
  teLang: 0.3, // meer dan 30% boven of onder het doel: eerlijk melden
}

/**
 * Doelafstand per etappe; zie tijd.js doelPerDag. Hier lokaal zodat dit bestand op zichzelf staat.
 */
function doelen(n, totaalKm, factor) {
  const w = Array.from({ length: n }, (_, k) => (1 - factor) ** k)
  const som = w.reduce((a, b) => a + b, 0)
  return w.map((x) => (totaalKm * x) / som)
}

/**
 * Kies slaapplekken.
 * @param {object} o
 * @param {number} o.lengteKm lengte van de basisroute
 * @param {Array<{langsKm:number, dwarsKm:number}>} o.kandidaten kandidaten (volgorde maakt niet uit)
 * @param {number} [o.nachten] vast aantal nachten (modus "nachten")
 * @param {number} [o.kmPerDag] doel voor dag 1 (modus "km per dag"; het aantal nachten volgt)
 * @param {number} [o.vermoeidheid=0.05] elke dag zoveel korter
 * @param {boolean} [o.eindIsSlaapplek=false] de laatste nacht is op het eindpunt (dan nachten = etappes)
 * @param {(kandidaat, nacht:number) => 'open'|'dicht'|'onbekend'} [o.status] open op de datum van nacht 'nacht' (1, 2, ...)
 * @param {boolean} [o.onbekendToestaan=true]
 * @param {(vanKm:number, totKm:number) => number} [o.zachtTussen] aandeel onverhard (0–1) op een stuk basisroute
 * @param {(kandidaat) => number} [o.voorkeur] extra strafpunten per kandidaat (bv. categorie), standaard 0
 * @returns {{ ok:boolean, stops:number[], etappes:Array, kosten:number, meldingen:Array, doelen:number[] }}
 */
export function kiesSlaapplekken(o) {
  const s = { ...STANDAARD, ...o }
  const L = s.lengteKm
  const fac = s.vermoeidheid ?? 0.05
  const status = s.status || (() => 'onbekend')
  const onbekendToestaan = s.onbekendToestaan ?? true
  const zacht = s.zachtTussen || null
  const voorkeur = s.voorkeur || (() => 0)
  // kandidaten op volgorde langs de route; index 0 = start, laatste = eind
  const kand = s.kandidaten.map((k, i) => ({ k, i })).sort((a, b) => a.k.langsKm - b.k.langsKm)
  const knoop = [{ langsKm: 0, dwarsKm: 0, start: true }, ...kand.map((x) => x.k), { langsKm: L, dwarsKm: 0, eind: true }]
  const orig = [-1, ...kand.map((x) => x.i), -1]
  const E = knoop.length - 1

  const etappeKm = (a, b) => Math.max(0, knoop[b].langsKm - knoop[a].langsKm) + s.omwegFactor * ((knoop[a].dwarsKm || 0) + (knoop[b].dwarsKm || 0))
  const etappeKosten = (a, b, doel, nacht) => {
    const km = etappeKm(a, b)
    let c = 100 * ((km - doel) / doel) ** 2
    if (zacht) c += s.strafVerhard * (1 - zacht(knoop[a].langsKm, knoop[b].langsKm))
    if (b !== E || s.eindIsSlaapplek) {
      // b is een overnachting (nacht 'nacht')
      if (b !== E) {
        const st = status(knoop[b], nacht)
        if (st === 'dicht') return Infinity
        if (st === 'onbekend') {
          if (!onbekendToestaan) return Infinity
          c += s.strafOnbekend
        }
        c += voorkeur(knoop[b])
      }
    }
    return c
  }

  const oplossen = (n) => {
    // n etappes; nachten op tussenliggende kandidaten: n-1 (of n als het eind een slaapplek is, dan is de laatste nacht het eind)
    const doel = doelen(n, L, fac)
    const tussen = n - 1
    if (tussen === 0) {
      const c = etappeKosten(0, E, doel[0], 1)
      return { kosten: c, pad: [0, E], doel }
    }
    // dp[k][j]: minimale kosten om op knoop j de k-de nacht door te brengen (k = 1..tussen)
    let vorig = new Float64Array(E + 1).fill(Infinity)
    vorig[0] = 0
    const terug = []
    for (let k = 1; k <= tussen; k++) {
      const nu = new Float64Array(E + 1).fill(Infinity)
      const via = new Int32Array(E + 1).fill(-1)
      for (let j = 1; j < E; j++) {
        for (let i = 0; i < j; i++) {
          if (vorig[i] === Infinity) continue
          if (i > 0 && knoop[j].langsKm - knoop[i].langsKm < s.minStapKm) continue
          const c = vorig[i] + etappeKosten(i, j, doel[k - 1], k)
          if (c < nu[j]) {
            nu[j] = c
            via[j] = i
          }
        }
      }
      terug.push(via)
      vorig = nu
    }
    let beste = Infinity
    let laatste = -1
    for (let j = 1; j < E; j++) {
      if (vorig[j] === Infinity) continue
      const c = vorig[j] + etappeKosten(j, E, doel[n - 1], n)
      if (c < beste) {
        beste = c
        laatste = j
      }
    }
    if (laatste < 0) return { kosten: Infinity, pad: null, doel }
    const pad = [E, laatste]
    for (let k = tussen - 1; k >= 1; k--) pad.push(terug[k][pad[pad.length - 1]])
    pad.push(0)
    return { kosten: beste, pad: pad.reverse(), doel }
  }

  let uitkomst
  if (s.nachten != null) {
    const n = s.eindIsSlaapplek ? s.nachten : s.nachten + 1
    uitkomst = oplossen(Math.max(1, n))
  } else {
    // km per dag: probeer elk aantal etappes rond L / kmPerDag en kies de goedkoopste
    const kmDag = s.kmPerDag || 20
    const gok = Math.max(1, Math.round(L / kmDag))
    uitkomst = null
    for (let n = Math.max(1, gok - 2); n <= gok + 2; n++) {
      // doel voor dag 1 vast: schaal de doelen naar kmPerDag in plaats van naar L
      const r = oplossen(n)
      if (!r.pad) continue
      const d1 = r.doel[0]
      const afwijkingDag1 = 100 * ((d1 - kmDag) / kmDag) ** 2
      const tot = r.kosten + afwijkingDag1 * n
      if (!uitkomst || tot < uitkomst.totaal) uitkomst = { ...r, totaal: tot }
    }
    uitkomst ||= { kosten: Infinity, pad: null, doel: [] }
  }

  if (!uitkomst.pad) {
    return { ok: false, stops: [], etappes: [], kosten: Infinity, doelen: uitkomst.doel, meldingen: [{ soort: 'geen', tekst: 'Geen combinatie van slaapplekken gevonden die op die data open is.' }] }
  }
  const pad = uitkomst.pad
  const etappes = []
  const meldingen = []
  for (let k = 1; k < pad.length; k++) {
    const a = pad[k - 1]
    const b = pad[k]
    const km = etappeKm(a, b)
    const doel = uitkomst.doel[k - 1]
    const e = { dag: k, van: orig[a], naar: orig[b], vanKm: knoop[a].langsKm, totKm: knoop[b].langsKm, km, doel, status: b === E ? null : status(knoop[b], k) }
    etappes.push(e)
    if (Math.abs(km - doel) / doel > s.teLang) meldingen.push({ soort: km > doel ? 'te lang' : 'te kort', dag: k, km, doel })
  }
  return { ok: true, stops: pad.slice(1, -1).map((j) => orig[j]), etappes, kosten: uitkomst.kosten, doelen: uitkomst.doel, meldingen }
}

/**
 * Kandidaten in een corridor rond de basisroute. 'opLijn' en 'lijn' komen uit geo.js; plekken hebben
 * coords [lat, lon]. Geeft [{ plek, langsKm, dwarsKm }] voor plekken binnen 'corridorKm' van de route.
 */
export function inCorridor(plekken, lijn, opLijn, cum, corridorKm = 3) {
  const uit = []
  for (const plek of plekken) {
    const r = opLijn(lijn, plek.coords, cum)
    if (r.dwars <= corridorKm * 1000) uit.push({ plek, langsKm: r.langs / 1000, dwarsKm: r.dwars / 1000, opRoute: r.punt })
  }
  return uit
}

/**
 * Eerlijke melding voor een etappe die niet past, met het beste alternatief buiten de corridor:
 * "Geen legale slaapplek binnen bereik op dag 3: dag 3 wordt 41 km, of 18 km met een omweg naar X".
 * 'alternatief' = { naam, km } of null.
 */
export function meldingTekst(m, alternatief = null, km = (x) => Math.round(x)) {
  const basis = m.soort === 'te lang'
    ? `Geen legale slaapplek binnen bereik op dag ${m.dag}: dag ${m.dag} wordt ${km(m.km)} km (doel ${km(m.doel)} km)`
    : `Dag ${m.dag} wordt maar ${km(m.km)} km (doel ${km(m.doel)} km): er ligt geen slaapplek op de goede afstand`
  return alternatief ? `${basis}, of ${km(alternatief.km)} km met een omweg naar ${alternatief.naam}.` : `${basis}.`
}
