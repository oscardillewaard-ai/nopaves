// Contrast en kleurenblindheid van de drie richtingen (C1), met de rekenregels uit tools/ontwerp/kleurcheck.mjs.
//   node tools/ontwerp/richtingen/kleurcheck.mjs
import { rapport, contrast, deltaE } from '../kleurcheck.mjs'
import { PALETTEN } from '../paletten.mjs'

const VB = PALETTEN.veldboek
const R = {
  'veldboek-af': {
    licht: { ...VB.licht, tekst: [...VB.licht.tekst, ['#26291F', '#DCE0D0', 'inkt op knop'], ['#4B5040', '#E9EBE1', 'inkt-2 op paneel (snelkeuze)'], ['#4B5040', '#E0E3D6', 'inkt-2 op vlak-2 (uitgeschakelde knop)']],
      niettekst: [['#8E4A73', '#E9EBE1', 'focusring op paneel'], ['#3E5A24', '#E0E3D6', 'gekozen soort op spoor']] },
    donker: { ...VB.donker, tekst: [...VB.donker.tekst, ['#EEF3EA', '#2A5842', 'inkt op knop'], ['#C6E36A', '#24503B', 'scorecijfer op vlak-2']],
      niettekst: [['#E3A8CB', '#163A28', 'focusring op paneel']] },
  },
  overdruk: {
    licht: {
      tekst: [['#1B1A17', '#FFFFFF', 'inkt op paneel'], ['#45433E', '#F0EFEA', 'inkt-2 op vlak-2'], ['#5E5B55', '#F0EFEA', 'inkt-3 op vlak-2'], ['#45433E', '#EAE8E1', 'inkt-2 op knop'],
        ['#FFFFFF', '#9B1F86', 'hoofdknop'], ['#9B1F86', '#FFFFFF', 'scorecijfer op paneel']],
      niettekst: [['#1B1A17', '#FFFFFF', 'focusring op paneel'], ['#9B1F86', '#FFFFFF', 'postcirkel']],
      klassen: { onverhard: '#8A1B78', half: '#C04AA2', open: '#E2A3D3', gesloten: '#1B1A17', onbekend: '#A29E95' },
      kaart: ['#FFFFFF', '#F6FBF1', '#FFE08E', '#CDEDBD', '#FFEDB8', '#FFF3CF', '#C9EAF6', '#9FD8F0', '#E4E3CF', '#DEDDC8', '#A3A39F', '#E9AE72'],
      rand: '#1B1A17',
    },
    donker: {
      tekst: [['#F2F0EC', '#222126', 'inkt op vlak'], ['#CAC6BF', '#2B2A30', 'inkt-2 op vlak-2'], ['#ABA79F', '#2B2A30', 'inkt-3 op vlak-2'], ['#19181C', '#E894D6', 'hoofdknop'], ['#E894D6', '#2B2A30', 'scorecijfer']],
      niettekst: [['#F2F0EC', '#19181C', 'focusring op paneel']],
      klassen: { onverhard: '#EFA6DE', half: '#C45FB0', open: '#8A3C7E', gesloten: '#F2F0EC', onbekend: '#6E6B66' },
      kaart: ['#1B1A17', '#1F231D', '#4A3F1E', '#23392A', '#3E3622', '#17323E', '#123F55', '#2B2B25', '#4A4A46', '#8A5A33'],
      rand: '#F2F0EC',
    },
  },
  kaarthouder: {
    licht: {
      ...VB.licht,
      tekst: [['#F3EDE3', '#2D261F', 'inkt op vlak'], ['#D6CAB8', '#382F27', 'inkt-2 op vlak-2'], ['#BCAE98', '#382F27', 'inkt-3 op vlak-2'], ['#BCAE98', '#241E18', 'inkt-3 op paneel'],
        ['#241E18', '#E3B65A', 'hoofdknop'], ['#E3B65A', '#382F27', 'scorecijfer'], ['#D6CAB8', '#43392F', 'inkt-2 op knop']],
      niettekst: [['#E7A9CF', '#241E18', 'focusring op paneel']],
    },
  },
}

let fouten = 0
for (const [naam, themas] of Object.entries(R)) {
  for (const [thema, p] of Object.entries(themas)) {
    const r = rapport(p)
    console.log(`\n== ${naam} · ${thema}`)
    for (const t of r.tekst) { const ok = t.c >= 4.5; fouten += !ok; console.log(`  tekst    ${ok ? 'ok ' : 'NEE'} ${t.c.toFixed(2).padStart(5)}  ${t.naam}`) }
    for (const [a, b, n] of p.niettekst || []) { const c = contrast(a, b); fouten += c < 3; console.log(`  vorm     ${c >= 3 ? 'ok ' : 'NEE'} ${c.toFixed(2).padStart(5)}  ${n} (>= 3)`) }
    for (const l of r.lijnen) console.log(`  lijn     ${l.min >= 3 || (l.rand && l.randKaart >= 3) ? 'ok ' : 'NEE'} ${l.min.toFixed(2).padStart(5)} tegen kaart, rand ${l.randKaart.toFixed(2)}  ${l.naam}`)
    for (const [s, v] of Object.entries(r.cvd)) console.log(`  klassen  ${v.d >= 12 ? 'ok ' : v.d >= 8 ? 'mwah' : 'NEE'} ΔE ${v.d.toFixed(1).padStart(5)}  ${s} (dichtst: ${v.paar})`)
  }
}
// accent tegen de klassekleuren: lijkt de hoofdkleur op een ondergrond?
console.log('\n== accent tegen de dichtstbijzijnde klassekleur (ΔE, hoger is beter)')
for (const [naam, accent, klassen] of [['veldboek-af', '#3E5A24', VB.licht.klassen], ['overdruk', '#9B1F86', R.overdruk.licht.klassen], ['kaarthouder', '#E3B65A', VB.licht.klassen]]) {
  const [k, d] = Object.entries(klassen).map(([k, v]) => [k, deltaE(accent, v)]).sort((a, b) => a[1] - b[1])[0]
  console.log(`  ${naam.padEnd(12)} ${accent} ~ ${k}: ΔE ${d.toFixed(1)}`)
}
console.log(fouten ? `\n${fouten} keer onder de grens` : '\nalle tekst >= 4,5 en focus/vormen >= 3')
