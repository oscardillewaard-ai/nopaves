// OMGEVING=uit of OMGEVING=druk,rondje(natuur,bebouwd,kiesNatuur,kiesBebouwd),ab(natuur,bebouwd,kiesNatuur,kiesBebouwd),
// bv. 1.5,0.85,1.3,0.5,0.5 (ontbrekend: neutraal): de weging naar de omgeving in de router (bronnen.js
// zetOmgeving) voor een meting aan- of uitzetten of anders instellen. Zonder OMGEVING: de standaard van de app.
import { zetOmgeving, omgevingNu } from '../../public/bronnen.js'

export function omgevingUitEnv(tekst = process.env.OMGEVING) {
  if (!tekst) return omgevingNu()
  if (tekst === 'uit') zetOmgeving(null)
  else {
    // druk; rondje: natuur, bebouwd, kiesNatuur, kiesBebouwd; ab: natuur, bebouwd, kiesNatuur, kiesBebouwd
    const [druk = 1, rn = 1, rb = 1, rkn = 0, rkb = 0, an = 1, ab = 1, akn = 0, akb = 0] = tekst.split(',').map(Number)
    zetOmgeving({ druk, rondje: { natuur: rn, bebouwd: rb, kiesNatuur: rkn, kiesBebouwd: rkb }, ab: { natuur: an, bebouwd: ab, kiesNatuur: akn, kiesBebouwd: akb } })
  }
  return omgevingNu()
}
