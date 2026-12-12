// Lijnen van kant-en-klare tochten compact opslaan: het polyline-formaat (5 decimalen, ~1 m), ~100 bytes per km.
// Puur, geen DOM. Punten zijn [lat, lon].

/** [[lat, lon], ...] → tekst. */
export function codeerLijn(coords, precisie = 1e5) {
  let uit = ''
  let la0 = 0
  let lo0 = 0
  const getal = (v) => {
    let w = v < 0 ? ~(v << 1) : v << 1
    let s = ''
    while (w >= 0x20) {
      s += String.fromCharCode((0x20 | (w & 0x1f)) + 63)
      w >>= 5
    }
    return s + String.fromCharCode(w + 63)
  }
  for (const [la, lo] of coords) {
    const a = Math.round(la * precisie)
    const b = Math.round(lo * precisie)
    uit += getal(a - la0) + getal(b - lo0)
    la0 = a
    lo0 = b
  }
  return uit
}

/** tekst → [[lat, lon], ...]. */
export function leesLijn(tekst, precisie = 1e5) {
  const uit = []
  let i = 0
  let la = 0
  let lo = 0
  const getal = () => {
    let r = 0
    let s = 0
    let b
    do {
      b = tekst.charCodeAt(i++) - 63
      r |= (b & 0x1f) << s
      s += 5
    } while (b >= 0x20)
    return r & 1 ? ~(r >> 1) : r >> 1
  }
  while (i < tekst.length) {
    la += getal()
    lo += getal()
    uit.push([la / precisie, lo / precisie])
  }
  return uit
}
