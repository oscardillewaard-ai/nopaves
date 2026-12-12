// De keuring van een kant-en-klare tocht (docs/TOCHTEN.md, "Wanneer gaat een tocht erin"). Een tocht komt alleen
// in de set als alles klopt; strenger dan de routecheck, omdat dit onze aanbeveling is en geen eigen plan.
export const KEURING = Object.freeze({
  dagKm: { terug: [10, 19], rond: [12, 22], lijn: [12, 22] },
  spreidingKm: 8, // langste min kortste dag
  park: { terug: 0.5, rond: 0.4, lijn: 0.4 }, // aandeel van de km binnen het park of gebied ...
  parkMin: 0.25, // ... of minstens dit deel in het park als de tocht verder vooral door de natuur gaat:
  natuurRuim: 0.6, // (Veluwe: buiten het nationale park is het ook bos en heide)
  dubbel: { terug: 0.25, rond: 0.1, lijn: 1 }, // dubbel lopen tussen dagen (bij heen en terug: de aanloop)
  waarschuwingen: 1, // hooguit één per tocht
  dagNatuurMin: 0.1, // geen dag (bijna) zonder natuur, ook niet als dat de ene waarschuwing is
})

/** { goed, redenen[], score }: score ordent de goedgekeurde (park, natuur, onverhard, dagen rond 17 km). */
export function keur(def, maten, rapporten, dagen) {
  const k = KEURING
  const redenen = []
  const fouten = rapporten.flatMap((r, i) => r.fouten.map((f) => `dag ${i + 1}: ${f.tekst}`))
  const waarsch = rapporten.flatMap((r, i) => r.waarschuwingen.map((f) => `dag ${i + 1}: ${f.tekst}`))
  redenen.push(...fouten)
  if (waarsch.length > k.waarschuwingen) redenen.push(`${waarsch.length} waarschuwingen (${waarsch.join('; ')})`)
  const [lo, hi] = k.dagKm[def.soort]
  for (const [i, d] of maten.dagenKm.entries()) if (d < lo || d > hi) redenen.push(`dag ${i + 1} is ${d} km (${lo}–${hi})`)
  if (Math.max(...maten.dagenKm) - Math.min(...maten.dagenKm) > k.spreidingKm) redenen.push(`dagen te ongelijk (${maten.dagenKm.join('/')})`)
  for (const [i, n] of (maten.dagNatuur || []).entries()) if (n < k.dagNatuurMin) redenen.push(`dag ${i + 1} heeft ${Math.round(n * 100)}% natuur (min ${k.dagNatuurMin * 100}%)`)
  const parkGenoeg = maten.park >= k.park[def.soort] || (maten.park >= k.parkMin && (maten.natuur || 0) >= k.natuurRuim)
  if (!parkGenoeg) redenen.push(`${Math.round(maten.park * 100)}% in het park (min ${k.park[def.soort] * 100}%, of ${k.parkMin * 100}% met ${k.natuurRuim * 100}% natuur)`)
  if (maten.dubbel > k.dubbel[def.soort]) redenen.push(`${Math.round(maten.dubbel * 100)}% dubbel (max ${k.dubbel[def.soort] * 100}%)`)
  const ids = dagen.filter((d) => d.slaapplek).map((d) => d.slaapplek.id)
  if (new Set(ids).size !== ids.length) redenen.push('dezelfde slaapplek twee keer')
  const gem = maten.dagenKm.reduce((s, x) => s + x, 0) / maten.dagenKm.length
  const score = 25 * maten.park + 45 * (maten.natuur || 0) + 15 * maten.zacht - 10 * waarsch.length - 25 * fouten.length - Math.abs(gem - 17) - 20 * maten.dubbel
  return { goed: !redenen.length, redenen, score: +score.toFixed(2), waarschuwing: waarsch[0] || null }
}
