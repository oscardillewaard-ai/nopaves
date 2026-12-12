// De meetlat: de natuurmaat (kamperen/natuur.js), het rapport (kamperen/kwaliteit.js) en de natuur- en wegtegels
// (bronnen.js natuurTegel, haalTegelsRuw). Die staan in de app, maar in de ratel moeten basis en PR met precies
// dezelfde maat meten, anders telt een verandering aan de meetlat als winst of verlies van de router. Daarom:
// MEETLAT=<map met de public/ van de PR> laat de basis routeren met zijn eigen app en meten met die van de PR
// (workflow routekwaliteit). Zonder MEETLAT: de app naast deze tools.
import { pathToFileURL } from 'node:url'

const wortel = process.env.MEETLAT
  ? pathToFileURL(process.env.MEETLAT.replace(/\/?$/, '/'))
  : new URL('../../public/', import.meta.url)

export const N = await import(new URL('kamperen/natuur.js', wortel).href)
export const Q = await import(new URL('kamperen/kwaliteit.js', wortel).href)
const B = await import(new URL('bronnen.js', wortel).href)
export const natuurTegel = B.natuurTegel
export const haalTegelsRuw = B.haalTegelsRuw
export const meetlatVan = process.env.MEETLAT || null
