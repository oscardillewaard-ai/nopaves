# Visuele richtingen voor Nopav.es (C1)

Drie richtingen, elk als css op de **echte app** (niet als losse schets): `tools/ontwerp/richtingen/<naam>.css`
overschrijft de tokens, `_basis.css` (voor alle drie gelijk) lost de structuurpunten uit
[../UI-REVIEW.md](../UI-REVIEW.md) op, en `<naam>.kaart.mjs` legt andere kaartkleuren over `kaarttokens.js`.
public/ is niet veranderd. Beelden: telefoon 390 × 844 (vier toestanden op één vel) en pc 1440 × 900, scherpte 2×.

| | Telefoon | Pc |
|---|---|---|
| Nu (v1.3.0) | [huidig-telefoon.png](huidig-telefoon.png) | [huidig-pc.png](huidig-pc.png) |
| **A Veldboek, af** (gekozen) | [veldboek-af-telefoon.png](veldboek-af-telefoon.png) | [veldboek-af-pc.png](veldboek-af-pc.png) |
| B Overdruk | [overdruk-telefoon.png](overdruk-telefoon.png) | [overdruk-pc.png](overdruk-pc.png) |
| C Kaarthouder | [kaarthouder-telefoon.png](kaarthouder-telefoon.png) | [kaarthouder-pc.png](kaarthouder-pc.png) |

![A Veldboek, af, telefoon](veldboek-af-telefoon.png)

In de beelden is de winkellaag uitgezet en de route passend gemaakt (de review noemt beide als fout in de app).

## Wat alle drie delen (`_basis.css`)

- **Kaders alleen om invoer.** Knoppen zijn vlakken in een tint dieper dan het paneel; de gekozen keuze is vol.
  Weg is het wireframe-gevoel uit C0.
- **Soort als één spoor** met de gekozen soort erin; bij "Meer" open verliest Rondje zijn vulling (één keuze
  tegelijk) en het menu is een lijst in plaats van een raster.
- **Afstand op één regel**: stepper en snelkeuzes naast elkaar, links uitgelijnd, geen gat.
- **Voorkeuren als instelling**: "Voorkeuren" links, de samenvatting rechts, een vlak met een pijltje.
- **De uitgeschakelde hoofdknop zegt waarom** ("Tik eerst je start op de kaart", bij A naar B "start en eind",
  tijdens het rekenen "Even rekenen…"). In C3 hoort die tekst in de html, niet in css.
- **Kaartbediening**: geen zoomknoppen op een aanraakscherm, op de pc 44 px rechtsonder; zwevende knoppen met de
  zwevende schaduw, geen zwarte rand; kleinere attributie.
- **Telefoon compacter**: paneel bij het begin van 53% naar 45% van het scherm (446 → 385 px, gemeten met
  `doelen.mjs`). Met een kortere starttekst op één regel ("Tik je start op de kaart") wordt het ongeveer 42%.
- **Pc: het paneel zweeft links op de kaart** en is zo hoog als de inhoud; geen half leeg zijpaneel meer, de kaart
  krijgt de volle breedte. Links, omdat de kampeerplanner daar ook de planning heeft (zie onder).

## A. Veldboek, af (gekozen)

De huidige huisstijl, afgemaakt. Zelfde kleuren (papier `#E9EBE1`, vlak `#F7F7F1`, veen `#26291F`, mos `#3E5A24`,
heide `#8E4A73` voor tekenen en focus), één nieuwe token `--knop: #DCE0D0` voor wat je aantikt.

- **Letters**: Literata alleen nog voor wat je onthoudt: woordmerk, hoofdknop, score en grote cijfers. Alle andere
  bediening (soort, snelkeuzes, Andere route, Bewaar, Link) in Karla 600. Rustiger, en de hiërarchie komt terug.
- **Vorm**: hoeken 4/6 px, geen rand op knoppen, lijnen van 1,5 px alleen op invoervelden en de strook.
- **Kaart en routelijnen**: ongewijzigd (de review vond ze goed; contrast en kleurenblindheid waren al gemeten).
- **Donker (Bosgroen)**: het frisgroen alleen nog voor de hoofdknop, de gekozen keuze en het scorecijfer; de score
  is een vlak in `--vlak-2` met een frisgroen cijfer in plaats van een groot limoenblok.
- **Woordmerk**: de streep door "pav" wordt dikker (een pad, geen haarlijn); zie [../logo/](../logo/).
- Sterk: herkenbaar, de eigenaar koos deze stijl op 21 november, laagste risico voor C3. Zwak: het minst
  uitgesproken van de drie.

## B. Overdruk

Nopav.es als oriëntatieloopkaart. Wit papier `#FFFFFF`, inkt `#1B1A17`, één accent: overdrukpaars `#9B1F86`
(de kleur waarmee een baan op een o-kaart wordt gedrukt). Alleen Karla, ook voor cijfers.

- **Kaart** (`overdruk.kaart.mjs`): o-kaartkleuren: open terrein geel `#FFE08E`, bos bijna wit, ruigte groen, water
  blauw, paden en wegranden zwart, geen korrel.
- **Routelijnen**: alle klassen in paars, van diep (onverhard) tot licht (open verharding), verhard in zwart; de
  klasse zit vooral in dikte en streep.
- **Vorm**: de score in een postcirkel, cijfers als een postomschrijving met een zwarte lijn erboven, start en
  finish als paarse cirkels.
- Sterk: het meest eigen en het meest "hardlopen"; zonder kleur te lezen door dikte en streep. Zwak: de kaart wordt
  druk (oranje wegen, veel geel) en concurreert met de route; het accent is bijna dezelfde kleur als onverhard
  (ΔE 3,7), dus een gekozen knop en een stuk onverhard lijken op elkaar; vreemd voor wie geen oriëntatieloper is;
  past slecht bij kamperen.

## C. Kaarthouder

De kaart is het papier, het paneel het instrument: altijd een donker veenbruin paneel `#241E18` (ook overdag), tekst
`#F3EDE3`, accent zand/oker `#E3B65A` voor de hoofdknop, de keuze en het scorecijfer. Zoals donkere bediening rond een
foto: de lichte kaart springt eruit. Kaart en routelijnen blijven Veldboek (licht) of Bosgroen (donker).

- Sterk: de kaart is écht het lichtste en belangrijkste op het scherm; op de pc heel mooi (zie het pc-beeld).
  Zwak: het zandaccent lijkt op half verhard (ΔE 12,6, net boven de grens, maar in het beeld zie je de GPX-knop en de
  okerkleurige stukken route als één kleur); lange teksten licht op donker lezen zwaarder; in de zon op een telefoon
  minder goed; overdag donker is een keuze die niet iedereen wil.

## Waarom A

1. **Het lost op wat C0 vond, zonder de identiteit weg te gooien.** De eigenaar noemde de aardse kleuren, de rustige
   kaart en het woordmerk als goed; dat blijft. Wat niet goed was (kaders overal, gelijk gewicht, half scherm
   sheet, leeg pc-paneel, spookknop) zit in de structuur, en die lost `_basis.css` op in alle drie de richtingen.
2. **Het accent blijft los van de ondergrond.** Mos tegen onverhard ΔE 13,7; bij B (3,7) en C (12,6, in beeld
   verwarrend) gaat het accent op een routeklasse lijken. In een app waar de kleur van de lijn iets betekent, is dat
   doorslaggevend.
3. **Laagste risico voor C3.** De tokens blijven bijna gelijk; contrast- en kleurenblindmetingen van v1.3.0 blijven
   gelden. B vraagt een nieuwe kaartstijl en een nieuwe lijntaal, C een tweede set statuskleuren.
4. **Past bij de kampeerplanner** (hieronder). Een veldgids werkt voor hardlopen, wandelen en kamperen; een o-kaart
   alleen voor hardlopen.

Uit B en C neem ik mee: het zwevende paneel en de "kaart is het lichtste vlak"-gedachte (C, nu via `_basis.css`), en
de dikte en streep als drager van de klasse (B, zat al in de routetaal).

## Controle (gemeten, niet aangenomen)

| | A Veldboek, af | B Overdruk | C Kaarthouder |
|---|---|---|---|
| Krapste tekstcontrast (≥ 4,5) | 4,54 (donker, inkt-3 op vlak-2) | 5,88 | 6,01 |
| Focusring tegen paneel (≥ 3) | 5,16 licht · 6,42 donker | 17,4 · 15,5 | 8,61 |
| Routelijn of rand tegen elk kaartvlak (≥ 3) | ja, via de rand (8,8 / 11,0) | ja, via de rand (6,9 / 5,1) | ja (8,8) |
| Kleinste ΔE tussen de 5 klassen, kleurenblind (≥ 12) | 14,0 (protanopie) | 14,6 | 14,0 |
| Accent tegen dichtstbijzijnde klasse (ΔE) | 13,7 | **3,7** | 12,6 |
| Aanraakdoelen < 44 px in paneel en kaartbediening | geen (alleen de tekstlinks van de attributie en de greep van 24 px) | idem | idem |
| Paneel bij het begin (telefoon) | 46% | 45% | 46% |

Bronnen: `node tools/ontwerp/richtingen/kleurcheck.mjs` (rekent met `tools/ontwerp/kleurcheck.mjs`),
`node tools/ontwerp/richtingen/doelen.mjs`. Niet gedaan: axe-core (niet beschikbaar in deze omgeving) en een echte
schermlezer.

## Hoe A op de kampeerplanner past

De kampeerplanner wordt pc-eerst met drie kolommen: links tocht en dagplanning, midden de kaart, rechts details.

```
┌──────────────┬───────────────────────────────────┬──────────────┐
│ papier        │                                   │ papier        │
│ Tocht         │            kaart (Veldboek)       │ Camping X     │
│ Dag 1  ▸ 18km │                                   │ vlak-2 blok   │
│ Dag 2    22km │      route: dikte = ondergrond    │ (lezen)       │
│ [Plan dag 3]  │                                   │ [Bewaar]      │
└──────────────┴───────────────────────────────────┴──────────────┘
```

- **Zelfde tokens en letters**: papier voor de kolommen, `--vlak-2` voor wat je leest (een camping, een etappe),
  `--knop` voor wat je aantikt, mos alleen voor de hoofdactie per kolom, heide voor tekenen en focus.
- **Links = plannen, rechts = details**, net als het zwevende paneel links in Nopav.es; op de telefoon worden beide
  kolommen dezelfde onderste sheet met piek, half en vol.
- **Kaart en routelijnen** komen uit dezelfde `kaarttokens.js`, dus een kampeertocht over onverhard ziet er hetzelfde
  uit als een rondje. Kampeerpictogrammen in dezelfde lijnstijl (1,6 px), zonder emoji.
- **Geen kaarten in kaarten**: een dag in de planning is een regel met een lijn eronder, geen kader; alleen de
  gekozen dag krijgt de mosstreep links (`--keuze-rand`).
- Let op het verschil met Huttenkaart (zelfde eigenaar): die gebruikt crème `#f7f5f0`, een terracotta accent, hoeken
  van 10 px en zachte schaduwen; dat is precies het "niet doen" uit CLAUDE.md. De kampeerplanner zou ik dus op
  Veldboek bouwen, niet op Huttenkaart.

## Opnieuw maken

```bash
python3 tools/serve.py 8790 &
node tools/ontwerp/richtingen/schermen.mjs              # huidig, veldboek-af, overdruk, kaarthouder
node tools/ontwerp/richtingen/kleurcheck.mjs
node tools/ontwerp/richtingen/doelen.mjs
```

Daarna zijn de PNG's met ImageMagick tot 256 kleuren verkleind (`convert x.png -dither None -colors 256 PNG8:x.png`),
zoals `tools/ontwerp/verklein.py` doet.
