// OMGEVING=uit of OMGEVING=0.85,1.3,0.5,0.5 (kosten natuur, kosten bebouwd, kiezen natuur, kiezen bebouwd[, kosten drukke weg]): de weging naar de omgeving in de router (bronnen.js
// zetOmgeving) voor een meting aan- of uitzetten of anders instellen. Zonder OMGEVING: de standaard van de app.
import { zetOmgeving, omgevingNu } from '../../public/bronnen.js'

export function omgevingUitEnv(tekst = process.env.OMGEVING) {
  if (!tekst) return omgevingNu()
  if (tekst === 'uit') zetOmgeving(null)
  else {
    const [natuur, bebouwd, kiesNatuur = 0, kiesBebouwd = 0, druk = 1] = tekst.split(',').map(Number)
    zetOmgeving({ natuur, bebouwd, kiesNatuur, kiesBebouwd, druk })
  }
  return omgevingNu()
}
