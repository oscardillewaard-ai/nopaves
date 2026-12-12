// OMGEVING=uit of OMGEVING=druk,rondje(natuur,bebouwd,kiesNatuur,kiesBebouwd),ab(natuur,bebouwd,kiesNatuur,kiesBebouwd),
// bv. 1.5,0.85,1.3,0.5,0.5 (ontbrekend: neutraal): de weging naar de omgeving in de router (bronnen.js
// zetOmgeving) voor een meting aan- of uitzetten of anders instellen. Zonder OMGEVING: de standaard van de app.
// Als namespace en met ?.: de ratel draait deze tools ook tegen de app op main, die (nog) niet elke knop heeft.
import * as B from '../../public/bronnen.js'
const zetOmgeving = (o) => B.zetOmgeving?.(o)
const omgevingNu = () => B.omgevingNu?.() ?? null
const zetRaakStraf = (v) => B.zetRaakStraf?.(v)
const zetUitStraf = (v) => B.zetUitStraf?.(v)
const zetKiesStraten = (v) => B.zetKiesStraten?.(v)
const zetKiesVorm = (v) => B.zetKiesVorm?.(v)

export function omgevingUitEnv(tekst = process.env.OMGEVING) {
  // RAAK=0: geen aftrek voor raakpunten bij het kiezen van een rondje (ronde 4); RAAK=0.1: een andere aftrek
  if (process.env.RAAK != null) zetRaakStraf(+process.env.RAAK)
  // UIT=0: geen aftrek voor heen en weer (uitstulpingen) bij het kiezen van een rondje (ronde 5)
  if (process.env.UIT != null) zetUitStraf(+process.env.UIT)
  // KSTR=0: rondjes kiezen niet tegen het aandeel straat (ronde 7)
  if (process.env.KSTR != null) zetKiesStraten(+process.env.KSTR)
  // KVORM=0.5: rondjes kiezen met een bonus voor een ronde vorm (ronde 10)
  if (process.env.KVORM != null) zetKiesVorm(+process.env.KVORM)
  // KDR=1: rondjes kiezen zwaarder tegen drukke wegen (standaard KIES_DRUK)
  if (process.env.KDR != null && omgevingNu()) zetOmgeving({ ...omgevingNu(), kiesDrukRondje: +process.env.KDR })
  // MTBW=3: een mountainbikepad kost 3× zoveel; WANDEL=0.95: een zacht stuk in een wandelroute 5% minder (ronde 14)
  if (process.env.MTBW != null && omgevingNu()) zetOmgeving({ ...omgevingNu(), mtb: +process.env.MTBW })
  if (process.env.WANDEL != null && omgevingNu()) zetOmgeving({ ...omgevingNu(), wandel: +process.env.WANDEL })
  // KDAB=1: bij A naar B zwaarder kiezen tegen drukke wegen (standaard 1,5 sinds ronde 5)
  if (process.env.KDAB != null && omgevingNu()) zetOmgeving({ ...omgevingNu(), kiesDrukAb: +process.env.KDAB })
  // WIJK=uit: het raster van de router telt een wijk (place=suburb e.d.) niet als bebouwd, zoals de meetlat (ronde 9)
  if (process.env.WIJK === 'uit' && omgevingNu()) zetOmgeving({ ...omgevingNu(), wijken: false })
  // RUIM=aan: het raster van de router telt natuur zoals de meetlat (ruim); RZOOM=13: op zoom 13 in plaats van 12
  const ruim = process.env.RUIM === 'aan'
  if (!tekst) {
    if ((ruim || process.env.RZOOM) && omgevingNu()) zetOmgeving({ ...omgevingNu(), ruim, rasterZoom: +process.env.RZOOM || 12 })
    return omgevingNu()
  }
  if (tekst === 'uit') zetOmgeving(null)
  else {
    // druk; rondje: natuur, bebouwd, kiesNatuur, kiesBebouwd; ab: natuur, bebouwd, kiesNatuur, kiesBebouwd
    const [druk = 1, rn = 1, rb = 1, rkn = 0, rkb = 0, an = 1, ab = 1, akn = 0, akb = 0] = tekst.split(',').map(Number)
    zetOmgeving({ ruim, rasterZoom: +process.env.RZOOM || 12, kiesDrukAb: omgevingNu()?.kiesDrukAb, druk, rondje: { natuur: rn, bebouwd: rb, kiesNatuur: rkn, kiesBebouwd: rkb }, ab: { natuur: an, bebouwd: ab, kiesNatuur: akn, kiesBebouwd: akb } })
  }
  return omgevingNu()
}
