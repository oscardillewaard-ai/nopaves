// Ontwerptokens voor de kaart (MapLibre-stijl op de OpenFreeMap-vectortegels) en de routelijnen (Leaflet),
// huisstijl Veldboek. kaartstijl.js en app.js lezen alleen hieruit. De vijf klassekleuren staan in tokens.css
// (--onverhard, --half, --open, --gesloten, --onbekend), omdat legenda en strook ze ook gebruiken.

const NOTO = { font: 'Noto Sans Regular', fontVet: 'Noto Sans Bold', fontSchuin: 'Noto Sans Italic' }

/**
 * Kaart, per thema. Licht: aards (stro, mos, heide, zand), paden in veenbruin, een vleug korrel op de
 * natuur. Donker (Bosgroen): dezelfde kaart bij nacht, groen getint.
 * - vlakken: bg (grond), wood, grass, scrub, heath, farm, sand, wetland, water, res (wonen), comm (handel),
 *   ind (industrie), campus, pitch (sportveld), park (natuurgebied, vlak en streeplijn), building, buildingLijn
 * - lijnen: snel, hoofd, klein (straat), fiets (verhard pad), onverhard (onverharde weg), pad (onverhard pad),
 *   wegRand (rand om grote wegen) en wegRandDoorzicht, rail en railStreep, grens, waterLijn
 * - tekst: ink, ink2, halo, waterLabel; letters: font, fontVet, fontSchuin (Noto Sans van OpenFreeMap)
 * - routeRand: de randen (casing) die om een routelijn kunnen; kiesRand() kiest per lijnkleur (zie onder)
 * - patronen: korrel op bos, gras, heide, zand, wetland en water; korrelInkt [r, g, b], korrelSterkte 0..1
 */
export const KAART = {
  licht: {
    bg: '#ECEADF', wood: '#BFD0A8', grass: '#D9E1C4', scrub: '#CDD8B6', heath: '#DFCFD7', farm: '#EFEBDC', sand: '#EADCB8',
    wetland: '#CFDACB', water: '#B5CCCF', res: '#E4E1D6', comm: '#E1DDD0', ind: '#DCD8CB', campus: '#E7E4D9', pitch: '#D3DDBC',
    rail: '#8F8B7C', railStreep: '#ECEADF', building: '#DAD6C8', buildingLijn: '#C9C4B4', ink: '#3E4234', ink2: '#5F6452', halo: '#F5F4EC',
    wegRand: '#CFCABB', wegRandDoorzicht: 1,
    snel: '#FBFAF5', hoofd: '#FBFAF5', klein: '#FBFAF5', fiets: '#D6D1C2', onverhard: '#7A6446', pad: '#6F5A3E',
    waterLabel: '#4A6E73', waterLijn: '#A3BEC2', park: '#4E6B2E', natuurDoorzicht: 0.05, grens: '#8E4A73',
    routeRand: ['#26291F', '#FFFFFF'], patronen: true, korrelInkt: [62, 66, 52], korrelSterkte: 0.25, ...NOTO,
  },
  donker: {
    bg: '#17231C', wood: '#1E3626', grass: '#213A28', scrub: '#1F3426', heath: '#2E2630', farm: '#19261E', sand: '#2F2B20',
    wetland: '#1D3330', water: '#0D2A36', res: '#1D2A22', comm: '#1F2C24', ind: '#212E26', campus: '#1B281F', pitch: '#213A26',
    rail: '#4C5A50', railStreep: '#17231C', building: '#24332A', buildingLijn: '#2D3D33', ink: '#C9D6CB', ink2: '#9DB0A1', halo: '#17231C',
    wegRand: '#0E1712', wegRandDoorzicht: 0.9,
    snel: '#45544A', hoofd: '#3C4A41', klein: '#324038', fiets: '#2C3932', onverhard: '#A38E66', pad: '#B09A70',
    waterLabel: '#7FA3A8', waterLijn: '#1A3540', park: '#6E8F4A', natuurDoorzicht: 0.06, grens: '#B07A9C',
    routeRand: ['#EEF3EA', '#0F1A14'], patronen: true, korrelInkt: [233, 240, 228], korrelSterkte: 0.15, ...NOTO,
  },
  // Tent (nachtrood): alles in één rode tint op zwart, zodat je nachtzicht blijft. Vlakken net boven zwart,
  // lijnen en letters in rood; de route (helderste rood) blijft de sterkste laag.
  nacht: {
    bg: '#000000', wood: '#150403', grass: '#110302', scrub: '#130403', heath: '#180505', farm: '#0A0101', sand: '#1C0604',
    wetland: '#130403', water: '#260907', res: '#0D0201', comm: '#0F0302', ind: '#110302', campus: '#0D0201', pitch: '#150403',
    rail: '#5A1A12', railStreep: '#000000', building: '#1C0605', buildingLijn: '#2E0A07', ink: '#E04A30', ink2: '#B83E2A', halo: '#000000',
    wegRand: '#000000', wegRandDoorzicht: 0.9,
    snel: '#4A160F', hoofd: '#3E130D', klein: '#300E09', fiets: '#280B07', onverhard: '#7A2418', pad: '#8A2A1C',
    waterLabel: '#C8442C', waterLijn: '#3E0F09', park: '#8A2A1C', natuurDoorzicht: 0.06, grens: '#B03A28',
    routeRand: ['#000000'], patronen: true, korrelInkt: [255, 90, 58], korrelSterkte: 0.12, ...NOTO,
  },
  // Zon (hoog contrast): wit met duidelijke vlakken, zwarte letters, geen korrel; minder detail is hier beter.
  helder: {
    bg: '#FFFFFF', wood: '#C4DBAA', grass: '#E0EBCF', scrub: '#D2E1BD', heath: '#EADBE5', farm: '#FAF8F0', sand: '#F2E5C0',
    wetland: '#D6E3D2', water: '#A6CBE0', res: '#F1F1F1', comm: '#EDEDED', ind: '#E7E7E7', campus: '#F4F4F4', pitch: '#D6E5C1',
    rail: '#555555', railStreep: '#FFFFFF', building: '#DCDCDC', buildingLijn: '#9A9A9A', ink: '#000000', ink2: '#2E2E2E', halo: '#FFFFFF',
    wegRand: '#8A8A8A', wegRandDoorzicht: 1,
    snel: '#FFFFFF', hoofd: '#FFFFFF', klein: '#FFFFFF', fiets: '#BDBDBD', onverhard: '#6B4A20', pad: '#5A3E18',
    waterLabel: '#1F4E6E', waterLijn: '#7FA8C0', park: '#3E6B1E', natuurDoorzicht: 0.04, grens: '#6A1B9A',
    routeRand: ['#000000', '#FFFFFF'], lijnSchaal: 1.2, patronen: false, korrelInkt: [0, 0, 0], korrelSterkte: 0, ...NOTO,
  },
}

/**
 * Routelijnen. Hoe zachter de grond, hoe dikker de lijn: elke klasse een eigen dikte en streep, met per stuk
 * een rand (rand.breedte aan elke kant) die tegen elk kaartvlak >= 3:1 haalt. Diktes in px.
 * - korrel: per klasse een dunne laag over de lijn ('inkt' of 'licht' = korrelInkt/korrelLicht), null = effen
 * - alternatief: de andere routes, in één neutrale kleur
 * - twijfel, tekening, slepen, omweg (eigen kleur, los van onverhard), afspeelstip, luchtfoto (en de schaalbalk
 *   daarop): de rest van wat op de kaart getekend wordt
 * - tikzone: breedte van de onzichtbare tikzone per stuk route, zodat ook dunne stukken te raken zijn
 */
// Vaste regels, in elk thema gelijk (leidraad, hoofdstuk 2): onverhard doorgetrokken en dikst, alles wat
// verhard is gestreept (nooit alleen kleur), onbekend gestippeld. Zon maakt alles 1,2× zo dik (lijnSchaal).
const klassen = { onverhard: { dikte: 6.5 }, half: { dikte: 5.5 }, open: { dikte: 4.5, streep: '7 5', kap: 'butt' }, gesloten: { dikte: 4, streep: '8 6', kap: 'butt' }, onbekend: { dikte: 3, streep: '0.1 6', kap: 'round' } }
export const ROUTE = {
  licht: {
    rand: { kleur: '#26291F', breedte: 2, doorzicht: 1 }, lijn: { dikte: 5, kap: 'butt' }, klassen,
    korrelInkt: '#26291F', korrelLicht: '#F7F7F1',
    korrel: {
      onverhard: { kleur: 'licht', dikte: 1.6, doorzicht: 0.75, streep: '0.1 7', kap: 'round' },
      half: { kleur: 'inkt', dikte: 1.6, doorzicht: 0.6, streep: '2 5', kap: 'butt' }, open: null, gesloten: null, onbekend: null,
    },
    alternatief: { rand: '#F7F7F1', randDikte: 7, randDoorzicht: 1, kleur: '#8C8778', dikte: 3.5, streep: null, doorzicht: 1, kap: 'round' },
    twijfel: { kleur: '#26291F', dikte: 1.6, streep: '3 6' },
    tekening: { kleur: '#8E4A73', dikte: 3.5, streep: '8 6', schaduw: '#F7F7F1', schaduwDikte: 7, schaduwDoorzicht: 0.9, vulling: 0.07 },
    slepen: { lijn: '#26291F', stip: '#8E4A73' },
    omweg: { onder: '#F7F7F1', onderDikte: 10, onderDoorzicht: 1, kleur: '#55701A', dikte: 5, doorzicht: 1, streep: '1 8' },
    afspeelstip: { rand: '#FFFFFF' },
    luchtfoto: { route: '#FFFFFF', stuk: '#FF00C8', schaalVlak: '#FFFFFF', schaalInkt: '#000000' },
    tikzone: 18,
  },
  donker: {
    rand: { kleur: '#EEF3EA', breedte: 2, doorzicht: 1 }, lijn: { dikte: 5, kap: 'butt' }, klassen,
    korrelInkt: '#0F2418', korrelLicht: '#0F2418',
    korrel: {
      onverhard: { kleur: 'inkt', dikte: 1.6, doorzicht: 0.6, streep: '0.1 7', kap: 'round' },
      half: { kleur: 'inkt', dikte: 1.6, doorzicht: 0.6, streep: '2 5', kap: 'butt' }, open: null, gesloten: null, onbekend: null,
    },
    alternatief: { rand: '#17231C', randDikte: 7, randDoorzicht: 1, kleur: '#7E8C80', dikte: 3.5, streep: null, doorzicht: 1, kap: 'round' },
    twijfel: { kleur: '#EEF3EA', dikte: 1.6, streep: '3 6' },
    tekening: { kleur: '#E3A8CB', dikte: 3.5, streep: '8 6', schaduw: '#000000', schaduwDikte: 7, schaduwDoorzicht: 0.6, vulling: 0.07 },
    slepen: { lijn: '#EEF3EA', stip: '#E3A8CB' },
    omweg: { onder: '#17231C', onderDikte: 10, onderDoorzicht: 1, kleur: '#C6E36A', dikte: 5, doorzicht: 1, streep: '1 8' },
    afspeelstip: { rand: '#17231C' },
    luchtfoto: { route: '#FFFFFF', stuk: '#FF00C8', schaalVlak: '#FFFFFF', schaalInkt: '#000000' },
    tikzone: 18,
  },
}

/** Kaartvlakken waar een route overheen loopt; hiertegen moet een lijn of zijn rand >= 3:1 halen. */
export const KAARTVLAKKEN = ['bg', 'wood', 'grass', 'heath', 'sand', 'farm', 'water', 'res', 'building']
const lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 }
/** Relatieve luminantie (WCAG 2.1) van '#RRGGBB'. */
export function luminantie(hex) {
  const n = parseInt(hex.slice(1), 16)
  return 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255)
}
/** Contrastverhouding (WCAG 2.1) tussen twee kleuren. */
export function contrastTussen(a, b) {
  const [x, y] = [luminantie(a), luminantie(b)].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}
/**
 * De rand (casing) voor een routelijn op deze kaart: licht bij een donkere lijn, donker bij een lichte
 * (leidraad, vaste regel 2), maar alleen een rand waarmee de lijn zichtbaar blijft: de lijn zelf haalt
 * >= 3:1 tegen elk kaartvlak, of de rand doet dat. Van de randen die dat halen, die met het meeste contrast
 * tegen de lijn. Gemeten in tools/ontwerp/themacontrast.mjs.
 */
export function kiesRand(lijn, kaart) {
  const minTegen = (kleur) => Math.min(...KAARTVLAKKEN.map((v) => contrastTussen(kleur, kaart[v])))
  const lijnZelf = minTegen(lijn) >= 3
  const goed = kaart.routeRand.filter((r) => lijnZelf || minTegen(r) >= 3)
  const kandidaten = goed.length ? goed : kaart.routeRand
  return kandidaten.reduce((a, b) => (contrastTussen(b, lijn) > contrastTussen(a, lijn) ? b : a))
}

// Tent (nacht) en Zon (helder): dezelfde opbouw als donker en licht, met hun eigen kleuren voor wat naast de route
// op de kaart staat (alternatieven, tekening, omweg). De klassekleuren komen uit themas.css.
ROUTE.nacht = {
  ...ROUTE.donker, korrelInkt: '#000000', korrelLicht: '#000000',
  alternatief: { ...ROUTE.donker.alternatief, rand: '#000000', kleur: '#7A2418' },
  twijfel: { ...ROUTE.donker.twijfel, kleur: '#FFA040' },
  tekening: { ...ROUTE.donker.tekening, kleur: '#FF8A6A', schaduw: '#000000' },
  slepen: { lijn: '#FF5A3A', stip: '#FF8A6A' },
  omweg: { ...ROUTE.donker.omweg, onder: '#000000', kleur: '#FF8A6A' },
  afspeelstip: { rand: '#000000' },
}
ROUTE.helder = {
  ...ROUTE.licht, korrelInkt: '#000000', korrelLicht: '#FFFFFF',
  alternatief: { ...ROUTE.licht.alternatief, rand: '#FFFFFF', kleur: '#6B6B6B' },
  twijfel: { ...ROUTE.licht.twijfel, kleur: '#B00020' },
  tekening: { ...ROUTE.licht.tekening, kleur: '#0050A0', schaduw: '#FFFFFF' },
  slepen: { lijn: '#000000', stip: '#0050A0' },
  omweg: { ...ROUTE.licht.omweg, onder: '#FFFFFF', kleur: '#1B5E20' },
}

/** Welke kaart: 'licht', 'donker', 'nacht' of 'helder' (thema.js, kaartVariant); true/false = donker/licht (oud). */
const variant = (v) => (typeof v === 'string' && KAART[v] ? v : v === true ? 'donker' : 'licht')
export const kaartTokens = (v) => KAART[variant(v)]
export const routeTokens = (v) => ROUTE[variant(v)]
