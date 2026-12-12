// OMGEVING=uit of OMGEVING=druk,rondje(natuur,bebouwd,kiesNatuur,kiesBebouwd),ab(natuur,bebouwd,kiesNatuur,kiesBebouwd),
// bv. 1.5,0.85,1.3,0.5,0.5 (ontbrekend: neutraal): de weging naar de omgeving in de router (bronnen.js
// zetOmgeving) voor een meting aan- of uitzetten of anders instellen. Zonder OMGEVING: de standaard van de app.
import { zetOmgeving, omgevingNu, zetRaakStraf } from '../../public/bronnen.js'

export function omgevingUitEnv(tekst = process.env.OMGEVING) {
  // RAAK=0: geen aftrek voor raakpunten bij het kiezen van een rondje (ronde 4); RAAK=0.1: een andere aftrek
  if (process.env.RAAK != null) zetRaakStraf(+process.env.RAAK)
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
    zetOmgeving({ ruim, rasterZoom: +process.env.RZOOM || 12, druk, rondje: { natuur: rn, bebouwd: rb, kiesNatuur: rkn, kiesBebouwd: rkb }, ab: { natuur: an, bebouwd: ab, kiesNatuur: akn, kiesBebouwd: akb } })
  }
  return omgevingNu()
}
