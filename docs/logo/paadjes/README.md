# Logo Paadjes

Leidraad: [MERK-PAADJES.md](../../MERK-PAADJES.md), hoofdstuk 3. Alles opnieuw maken:
`node docs/logo/paadjes/maak-paadjes.mjs` (Playwright; letters als paden via `../bron/woff2.mjs`).

## Gekozen: kronkel

Eén paadje dat de verte in kronkelt: een S van onder naar boven, breed vooraan en smal achteraan, crème
`#F5F0E0` op donkergroen `#1C3A2A`. Doorgetrokken (streepjes betekenen "verhard"), geen tekst in het icoon.

![Toetsvel kronkel](toets-kronkel.png)

Waarom deze en niet de twee andere (bekeken op de toetsvellen, niet op een echt toestel):
1. **Het is een pad, geen letter.** Doordat hij smaller wordt naar boven, lees je diepte: een weg die je
   in loopt. De lijn van gelijke dikte (variant **lijn**) leest als een S of een slang.
2. **Klein blijft het een vorm.** Op 16 px is het een lichte wig met een staartje op groen, op 29 px een
   herkenbare kronkel; in grijstinten blijft het contrast (crème op donkergroen 10,9:1, gemeten met de
   WCAG-formule).
3. **Rustig naast andere iconen.** Eén vorm op een effen vlak, zoals de leidraad vraagt, en dezelfde opbouw
   als Huttenkaart kan krijgen (eigen grondkleur, hetzelfde serif-woordmerk).

**Zon** (een zon erboven) is de ene extra vorm die de leidraad toestaat. Groot is hij mooi, maar op 16 px
wordt de zon een losse stip die met het topje van het pad een vraagteken lijkt te vormen.

| Variant | Bestanden |
|---|---|
| kronkel (gekozen) | `kronkel/symbool.svg`, `-donker.svg` (mint op zwart), `-getint.svg` (wit silhouet voor iOS) |
| zon | `zon/…`, toetsvel `toets-zon.png` |
| lijn | `lijn/…`, toetsvel `toets-lijn.png` |

## Woordmerk

"paadj.es" in Literata 700, met de punt in de kleur van onverhard (`#2F7D4A`, 4,7:1 op vlak, licht) of frisgroen
(`#C6E36A`, 8,7:1 op bosgroen, donker): de punt is het paadje, en een knipoog naar Nopav.es. Het doorgestreepte "pav" is weg
(een ontkenning). `woordmerk.svg` en `woordmerk-donker.svg`; in de app blijft de kop gewone tekst.

## Iconen (in `gekozen/` en `public/icons/`, zelfde bestandsnamen als voorheen)

`favicon.svg`, `favicon-32.png`, `favicon.ico` (16, 32, 48), `icon-192.png`, `icon-512.png`,
`icon-maskable-192.png`, `icon-maskable-512.png` (alles binnen de veilige cirkel; het pad loopt onderaan van
het vlak af), `icon-maskable.svg`, `apple-touch-icon.png` (180), `symbool-donker.svg`, `symbool-getint.svg`.
Controle van de maskervormen: `gekozen/controle-maskable.png`.

Niet gedaan: testen op een echt thuisscherm (iOS of Android); de "andere apps" op het toetsvel zijn neutrale
vlakken, geen echte merken.
