# Kampeerplanner en graaf voor heel Nederland

## Ronde 2 (gestart 11 dec 2026)

### Samenvatting in gewone taal

*Bijgewerkt na elke stap.* Stand 11 dec, 18:30 (NL-tijd): alle stappen gebouwd, PR 42 open; Brabant-poort goed; samenvoegen na de browsertests.

**Het belangrijkste: waar de routes lopen.**

- **Het heen-en-weer is weg.** Een tussenpunt op een doodlopend pad gaf 450–950 m heen en terug; zo'n punt schuift
  nu naar de splitsing. Over de hele testset: van 1.070 m naar 0 m (alleen een rondje in Valkenburg houdt 120 m).
- **De planner kijkt nu naar natuur en bebouwing** (nieuw, `kamperen/natuur.js`): hoeveel van een dag door bos,
  heide, duin, moeras of een natuurreservaat gaat, en hoeveel door een woonwijk of over een bedrijventerrein. Dat
  komt uit dezelfde kaarttegels als de kaart. Al vóór het routeren schat hij dat langs de rechte lijn, zodat hij
  eerst de dagen door het bos uitrekent. Zichtbaar bij elke dag: "62% natuur: Veluwe".
- **Nachten met echte dagafstanden**, rond je km per dag (de routegids: 15–20 km). De Brabant-tocht uit de gids
  ging van 4 × 9 km rond Tilburg naar 17 / 20 / 21 / 17 km via de Oisterwijkse bossen, de Kampina en dwars door de
  Loonse en Drunense Duinen: verhard van 31% naar 11%, natuur van 14% naar 53%. Brabant is nu een harde poort op
  de criteria van de gids (zie hieronder), en die is goed. Een groene omweg maakt een dag nooit langer
  dan je doel, en gaat nooit minder door de natuur dan de gewone route.
- **Eerlijk vergeleken**: omdat de nachten anders zijn, zijn veel dagen anders. Daarom ook een vergelijking met
  precies dezelfde begin- en eindpunten per dag (zie Testset): in 7 van de 12 tochten is de route dan gelijk, en
  komt de winst uit de keuze van de nachten; in de andere 5 werd de route zelf beter (geen heen-en-weer, omweg
  binnen je dagdoel, een korte dag door het bos).
- **Fouten in de testset: van 10 naar 1.** Die ene is Oscars eigen tocht met vaste nachten (dag 1 is 28,6 km).

**De rest van de opdracht.**

- **Eén app** (R3): bovenin *Rondje | A naar B | Kamperen | Meer*; Station staat onder Meer. Wisselen is één tik
  en je raakt niets kwijt. De planner opent op de kaartuitsnede waar je was.
- **Ov of auto is een keuze** (R4): *Met het ov* (station en bushaltes, link naar 9292 en NS), *Met de auto*
  (parkeerplaatsen) of *Maakt niet uit*. Het stationsfilter en de knop over de kaart zijn weg; afbreken staat
  rustig in het menu van een dag.
- **Zelf plannen** (R2): beginnen zonder voorstel, nachten toevoegen (komen vanzelf op volgorde), een dag splitsen
  (de planner zoekt een plek bij het midden), samenvoegen, een nacht eerder of later, en Opnieuw doen. Een dag
  die veel te lang is krijgt de vraag "Nacht toevoegen tussen X en Y?".
- **Bevoorrading** (R5): "Eerste winkel pas op dag 3" als je meer dagen achter elkaar geen winkel passeert.
- **Testset en skill** (R6): 12 vaste tochten, kaartbeelden en een voor/na-tabel; skill `nopaves-routecheck`.

**Wat nog niet goed is** (eerlijk, met beeld):

- Heuvelrug, dag 2: de nacht ligt in Leusden, dus de route gaat noordelijk om en steekt bij Overberg 1,9 km langs
  een drukke weg over ([beeld](ronde2/nog-r1-4-heuvelrug-dag2.png)). Een nacht op de rug zelf zou beter zijn.
- Brabant dag 3 loopt ~1 km door Helvoirt (binnen de criteria van de poort, maar mooier kan;
  [beeld](ronde2/nog-brabant-dag3.png)). Voor de testlus.
- De natuurmaat zit (nog) niet in de router zelf, alleen in de keuze van nachten en omwegen: binnen een dag kiest
  de router per stap het meest onverharde pad, niet per se het pad door het natuurgebied.
- Friesland en Terschelling hebben een dag van 29–38 km omdat er geen legale slaapplek tussen ligt; de planner
  zegt dat zelf, en met *Dag splitsen* kun je het proberen.
- Knooppunten (rwn) niet gecontroleerd: Geofabrik en Overpass waren vanuit hier steeds onbereikbaar.

### Status

| Stap | Status | Toelichting |
|---|---|---|
| R1a Reproduceren en diagnose | klaar | testset in `tools/routecheck/` (12 tochten), oorzaken hieronder |
| R1b Kwaliteitsmaat | klaar | `public/kamperen/kwaliteit.js`, 10 unit-tests (`tests/test_kamperen_kwaliteit.mjs`) |
| R1c Repareren | klaar (eerste ronde) | nachten op de kaart (`reeks.js`), kalibreren met echte routes, groene omweg herschreven, uitstulpingen weg, aanvullen tot je dagafstand |
| R3 Eén app | klaar | `public/modus.js`; de planner draait in een vlak over de app (zie R3 hieronder) |
| R4 Station en ov anders | klaar | ov of auto als keuze bij begin en eind (Oscar, 11 dec); afbreken in het dagmenu |
| R2 Zelf plannen | klaar | zelf beginnen, splitsen, samenvoegen, eerder/later, op volgorde, gat-hulp, opnieuw doen (zie R2 hieronder) |
| R5 Routegids | klaar (behalve knooppunten) | criteria sturen de planner; natuurmaat en bebouwing; bevoorrading; knooppunten niet gecontroleerd (netwerk) |
| R6 Testset en skill | klaar | testset na R1c en na R2/R5 gedraaid (tabel hieronder), skill `nopaves-routecheck`, browsertests |

### Testset (R6) en hoe je hem draait

Vaste tochten in `tools/routecheck/tochten.json`: Oscars Veluwetocht (nagebouwd), Veluwe met de planner, de vijf
testtochten uit ronde 1, het Brabant-geval uit de routegids, twee rondjes en twee A-naar-B-routes.

```bash
NODE_USE_ENV_PROXY=1 node --max-old-space-size=8000 tools/routecheck/draai.mjs /tmp/rc/na   # plannen + rapport (Node, NL-graaf)
python3 tools/serve.py & CHROMIUM_PAD=/opt/pw-browsers/chromium node tools/routecheck/schermen.mjs /tmp/rc/na  # kaartbeeld per dag
node tools/routecheck/tabel.mjs /tmp/rc/voor /tmp/rc/na                                       # voor/na-tabel
```

Vereist de NL-graaf in `public/graaf-nl/` (release `graaf-nl20261209-r4`, uitpakken; staat niet in git).

**Twee vergelijkingen, want "voor" en "na" zijn niet altijd dezelfde dagen.** De grootste verandering van ronde 2
is dat de planner *andere slaapplekken* kiest (meer natuur, minder bebouwing, 15–20 km per dag). Dan begint en eindigt
een dag ergens anders en is de route vanzelf anders: Brabant dag 2 was eerst Beekse Bergen → ArcheryFarm (9,9 km) en
is nu PietershoeK → Anne Marie Hoeve (20 km). Dat is een eerlijke vergelijking van *het voorstel* (wat je in de app
krijgt), maar niet van *de route tussen twee punten*. Daarom staan hier twee tabellen.

**1. Het hele voorstel** (voor = main f218f12 met zijn eigen nachten; na = deze branch met zijn eigen nachten):

| Tocht | km per dag (voor → na) | Oordeel | Fouten | Heen en weer (m) | Grootste omweg | Verhard | Drukke wegen (km) | Natuur |
|---|---|---|---|---|---|---|---|---|
| ab-ermelo-garderen | 13,2 → 13,2 | goed → goed | 0 → 0 | 0 → 0 | 1,27 → 1,27 | 19% → 19% | 0,7 → 0,7 | 77% → 77% |
| ab-middelburg-veere | 8,1 → 8,1 | goed → waarschuwing | 0 → 0 | 0 → 0 | 1,19 → 1,19 | 29% → 29% | 0,1 → 0,1 | 0% → 0% |
| brabant | 8,5 / 9,9 / 9,8 / 9,3 → 16,8 / 20,0 / 21,2 / 17,1 | waarschuwing → waarschuwing | 0 → 0 | 0 → 0 | 1,52 → 1,97 | 31% → 11% | 2,2 → 1,3 | 14% → 53% |
| r1-1-friesland | 16,8 / 29,6 / 15,1 / 18,4 → 16,8 / 29,6 / 15,1 / 18,4 | fout → waarschuwing | 1 → 0 | 0 → 0 | 1,64 → 1,64 | 44% → 44% | 6,7 → 6,7 | 8% → 8% |
| r1-2-lus-hoogsoeren | 23,3 / 24,3 / 20,1 → 23,3 / 24,3 / 20,0 | fout → waarschuwing | 1 → 0 | 120 → 0 | 2,05 → 1,84 | 20% → 20% | 1,1 → 1,1 | 58% → 58% |
| r1-3-ermelo-nijmegen | 26,1 / 16,5 / 24,6 / 15,4 / 32,8 → 23,4 / 21,0 / 22,0 / 18,9 / 15,0 | fout → waarschuwing | 4 → 0 | 950 → 0 | 2,61 → 2,03 | 21% → 22% | 4,1 → 2,0 | 61% → 67% |
| r1-4-heuvelrug | 18,6 / 15,9 / 3,8 → 19,1 / 15,2 / 14,0 | fout → waarschuwing | 2 → 0 | 0 → 0 | 1,50 → 1,65 | 18% → 15% | 0,1 → 1,9 | 56% → 65% |
| r1-5-terschelling | 38,0 / 8,7 / 5,7 → 38,0 / 8,7 / 5,7 | fout → waarschuwing | 1 → 0 | 0 → 0 | 1,50 → 1,50 | 8% → 8% | 0,1 → 0,1 | 86% → 86% |
| rondje-kootwijkerzand | 10,7 → 10,7 | goed → goed | 0 → 0 | 0 → 0 | – → – | 8% → 8% | 0,2 → 0,2 | 100% → 100% |
| rondje-valkenburg | 9,3 → 9,3 | goed → goed | 0 → 0 | 120 → 120 | – → – | 17% → 17% | 0,3 → 0,3 | 37% → 37% |
| veluwe-oscar | 28,6 / 26,0 / 7,4 → 28,6 / 26,0 / 12,3 | fout → fout | 1 → 1 | 0 → 0 | 1,64 → 2,17 | 15% → 14% | 0,6 → 0,6 | 73% → 75% |
| veluwe-planner | 11,9 / 20,2 / 30,6 → 18,5 / 22,7 / 19,7 | fout → goed | 1 → 0 | 0 → 0 | 1,44 → 1,88 | 3% → 10% | 0,2 → 0,3 | 94% → 79% |

**2. Zelfde begin en eind per dag** (de nachten van "na" vastgezet, main rekent precies dezelfde dagen;
`NACHTEN_UIT=<map> node tools/routecheck/draai.mjs` in een worktree van main). Dit laat zien wat er aan de route
zelf veranderde. Drukke wegen: main geeft de wegsoort niet mee aan de routestukken, dus daar niet te meten (–).

| Tocht | km per dag (voor → na) | Oordeel | Fouten | Heen en weer (m) | Grootste omweg | Verhard | Drukke wegen (km) | Natuur |
|---|---|---|---|---|---|---|---|---|
| ab-ermelo-garderen | 13,2 → 13,2 | goed → goed | 0 → 0 | 0 → 0 | 1,27 → 1,27 | 19% → 19% | – → 0,7 | 77% → 77% |
| ab-middelburg-veere | 8,1 → 8,1 | goed → waarschuwing | 0 → 0 | 0 → 0 | 1,19 → 1,19 | 29% → 29% | – → 0,1 | 0% → 0% |
| brabant | 16,8 / 20,0 / 18,7 / 12,0 → 16,8 / 20,0 / 21,2 / 17,1 | waarschuwing → waarschuwing | 0 → 0 | 0 → 0 | 1,97 → 1,97 | 13% → 11% | – → 1,3 | 47% → 53% |
| r1-1-friesland | 16,8 / 29,6 / 15,1 / 18,4 → 16,8 / 29,6 / 15,1 / 18,4 | fout → waarschuwing | 1 → 0 | 0 → 0 | 1,64 → 1,64 | 44% → 44% | – → 6,7 | 8% → 8% |
| r1-2-lus-hoogsoeren | 23,3 / 24,3 / 20,1 → 23,3 / 24,3 / 20,0 | waarschuwing → waarschuwing | 0 → 0 | 120 → 0 | 1,84 → 1,84 | 20% → 20% | – → 1,1 | 58% → 58% |
| r1-3-ermelo-nijmegen | 32,4 / 31,4 / 22,2 / 18,9 / 15,0 → 23,4 / 21,0 / 22,0 / 18,9 / 15,0 | waarschuwing → waarschuwing | 0 → 0 | 180 → 0 | 2,36 → 2,03 | 16% → 22% | – → 2,0 | 77% → 67% |
| r1-4-heuvelrug | 19,1 / 15,2 / 14,0 → 19,1 / 15,2 / 14,0 | waarschuwing → waarschuwing | 0 → 0 | 0 → 0 | 1,65 → 1,65 | 15% → 15% | – → 1,9 | 65% → 65% |
| r1-5-terschelling | 38,0 / 8,7 / 5,7 → 38,0 / 8,7 / 5,7 | waarschuwing → waarschuwing | 0 → 0 | 0 → 0 | 1,50 → 1,50 | 8% → 8% | – → 0,1 | 86% → 86% |
| rondje-kootwijkerzand | 10,7 → 10,7 | goed → goed | 0 → 0 | 0 → 0 | – → – | 8% → 8% | – → 0,2 | 100% → 100% |
| rondje-valkenburg | 9,3 → 9,3 | goed → goed | 0 → 0 | 120 → 120 | – → – | 17% → 17% | – → 0,3 | 37% → 37% |
| veluwe-oscar | 28,6 / 26,0 / 7,4 → 28,6 / 26,0 / 12,3 | fout → fout | 1 → 1 | 0 → 0 | 1,64 → 2,17 | 15% → 14% | – → 0,6 | 73% → 75% |
| veluwe-planner | 11,9 / 22,7 / 19,7 → 18,5 / 22,7 / 19,7 | goed → goed | 0 → 0 | 0 → 0 | 1,40 → 1,88 | 11% → 10% | – → 0,3 | 75% → 79% |

Wat dit zegt (gecontroleerd op de kaartbeelden):
- In 7 van de 12 tochten is de route met dezelfde punten gelijk: daar komt de winst uit de keuze van de nachten.
- Waar de route zelf veranderde: geen heen-en-weer meer (lus Hoog Soeren 120 m, Ermelo → Nijmegen 180 m); de
  groene omweg blijft binnen ~10% van je dagdoel (Ermelo → Nijmegen dag 1 32,4 → 23,4 km); een korte dag krijgt een
  omweg door de natuur (Veluwe dag 1 11,9 → 18,5 km door de Ginkel); en een dag met weinig natuur gaat door de
  natuurgebieden langs de dag (Brabant dag 3 door de Kampina, dag 4 17 km dwars door de Loonse en Drunense Duinen).
- Minder goed dan main: Ermelo → Nijmegen dag 2. Main maakt er een omweg van 31,4 km van (meer natuur, maar 8 km
  boven het doel); wij houden de dag op 21 km, langs de westrand bij Harskamp (natuur over de hele tocht 77% → 67%).
  Eerder gaf deze dag 26,1 km door het bos, maar dat was BRouter omdat de Nopave-router toen geen route vond.
- Oordeel "fout → waarschuwing" bij Friesland in tabel 2 komt alleen doordat met vaste nachten de melding van de
  planner ontbreekt; de route is gelijk.

### Brabant als harde poort (de routegids als meetlat)

Oscar wees er op 11 dec op dat de voorbeeldroutes uit de gids bij het testen faalden terwijl het werk gewoon
doorging. Terecht: Brabant was een gewone tocht in de testset, en een dag langs de rand van de duinen was alleen
een waarschuwing. Nu is het een poort (`tools/routecheck/poort.mjs`, criteria in `tochten.json`; alleen de
criteria, geen route uit de gids): elke dag 15–23 km, natuur ≥ 30% (de hele tocht ≥ 40%), verhard ≤ 20%,
bebouwd ≤ 10%, drukke wegen ≤ 1 km, en door de Kampina (≥ 2 km) en de Loonse en Drunense Duinen (≥ 3 km).
Faalt de poort, dan gaat de PR niet door (stap in de skill).

Wat de poort liet zien: de router nam per dag de directe onverharde weg, niet de weg door het natuurgebied. Met de
campings uit de gids kwam onze router op 14 / 16 / 18 / 12 km en 17% natuur op de dag door de Kampina (de gids:
20,5 / 22,5 / 20 km). Reparatie (`planner.js`): een dag met minder dan 35% natuur krijgt een omweg via een of twee
natuurgebieden langs de dag (`natuurlijker`, `gebiedPunten`, `gebiedParen`; de gebieden komen uit de laag park van
de kaarttegels), hooguit 20% boven je dagafstand, en alleen als die echt meer natuur heeft en niet meer verhard.

Uitkomst (planner, eigen nachten): 16,8 / 20,0 / 21,2 / 17,1 km, natuur 49 / 40 / 40 / 88%, verhard 6 / 14 / 16 / 5%,
Kampina 5,3 km, duinen 17,6 km: **poort goed**. Open punt: dag 3 loopt nog ~1 km door Helvoirt
([beeld](ronde2/nog-brabant-dag3.png)); binnen de criteria, maar mooier kan (voor de testlus).

Beelden, zelfde punten (voor → na): Ermelo → Nijmegen dag 1 ([voor](ronde2/zelfde-voor-r1-3-ermelo-nijmegen-dag1.png),
[na](ronde2/zelfde-na-r1-3-ermelo-nijmegen-dag1.png)) en dag 2 ([voor](ronde2/zelfde-voor-r1-3-ermelo-nijmegen-dag2.png),
[na](ronde2/zelfde-na-r1-3-ermelo-nijmegen-dag2.png)), Veluwe dag 1 ([voor](ronde2/zelfde-voor-veluwe-planner-dag1.png),
[na](ronde2/zelfde-na-veluwe-planner-dag1.png)), Brabant dag 2 (gelijk: [voor](ronde2/zelfde-voor-brabant-dag2.png),
[na](ronde2/zelfde-na-brabant-dag2.png)), dag 3 (door de Kampina: [voor](ronde2/zelfde-voor-brabant-dag3.png),
[na](ronde2/zelfde-na-brabant-dag3.png)) en dag 4 (door de duinen: [voor](ronde2/zelfde-voor-brabant-dag4.png),
[na](ronde2/zelfde-na-brabant-dag4.png)).

Beelden, hele voorstel (andere nachten, dus andere dagen): Brabant dag 2 ([voor](ronde2/voor-brabant-dag2.png),
[na](ronde2/na-brabant-dag2.png)), Ermelo → Nijmegen dag 1 ([voor](ronde2/voor-r1-3-ermelo-nijmegen-dag1.png),
[na](ronde2/na-r1-3-ermelo-nijmegen-dag1.png)) en dag 3 ([voor](ronde2/voor-r1-3-ermelo-nijmegen-dag3.png),
[na](ronde2/na-r1-3-ermelo-nijmegen-dag3.png)), lus Hoog Soeren dag 3 ([voor](ronde2/voor-r1-2-lus-hoogsoeren-dag3.png),
[na](ronde2/na-r1-2-lus-hoogsoeren-dag3.png)), Veluwe dag 3 ([voor](ronde2/voor-veluwe-planner-dag3.png),
[na](ronde2/na-veluwe-planner-dag3.png)).

Fouten die blijven, en waarom (gecontroleerd op de kaartbeelden):
- *Friesland dag 2 (29,6 km)* en *Terschelling dag 2 (8,7 km bij 6 km doel)*: er ligt geen passende slaapplek; de
  planner meldt dat zelf. In de testset telt een gemelde te lange dag als waarschuwing (R6: "geen dag ver boven het
  doel zonder melding").
- *Oscars tocht dag 1 (28,6 km)*: de nachten liggen vast (zoals Oscar ze had); met R2 stelt de app dan een extra nacht
  voor.

### R1a. Wat ik zag en waarom (diagnose)

Nagebouwd in Node met dezelfde planner als de app op de NL-graaf `nl20261209-r4`, per dag een kaartbeeld dat ik zelf
heb bekeken. Oscars precieze tocht ken ik niet: ik nam Ede-Wageningen → Nunspeet, 25 dec, met zijn twee nachten.
Dag 2 (Ruimzicht → Beans-Hill) wordt hier 26,0 km en loopt **inderdaad met een grote boog via Drie en Leuvenum**,
maar zonder heen-en-weer; dat zag ik wel bij een groene omweg in hetzelfde gebied (zie oorzaak 1). Aanname: Oscar had
een groene omweg of een andere variant aan.

| # | Oorzaak (kandidaat uit de opdracht) | Gezien? | Bewijs | Hoe vaak in de testset |
|---|---|---|---|---|
| 1 | Tussenpunt van groene omweg/lus op een doodlopend pad → heen en weer | **ja** | Ermelo → Nijmegen dag 1: tussenpunt op de heide bij De Beek, 450 m heen en terug ([voor](ronde2/voor-r1-3-ermelo-nijmegen-dag1.png), [na](ronde2/na-r1-3-ermelo-nijmegen-dag1.png)); dag 3: 500 m, plus 3,1 km langs een drukke weg ([voor](ronde2/voor-r1-3-ermelo-nijmegen-dag3.png)); lus Hoog Soeren dag 3: 120 m ([voor](ronde2/voor-r1-2-lus-hoogsoeren-dag3.png)) | 3 van de 26 dagen; elke dag met een tussenpunt loopt het risico |
| 2 | Schatting 1,3 × hemelsbreed, pas daarna echt routeren | **ja** | Ermelo → Nijmegen: geschat 27,8 / 22,0 / 21,8 / 17,4 / 47,7, echt 26,1 / 16,5 / 24,6 / 15,4 / 32,8; Veluwe dag 3 geschat 27,6, echt 30,6; met +50% omweg werd Oscars dag van 26 km 39,7 km | in 5 van de 8 tochten > 20% verschil op minstens één dag |
| 3 | Slaapplekken tot 12 km naast de route trekken dagen scheef | deels | de schatting langs de basisroute klopt niet voor plekken ver ernaast (ronde 1 zag het al: geschat 17, echt 6 km) | samen met 2 |
| 4 | Basisroute in één keer en knippen ≠ dag voor dag | **ja, anders dan gedacht** | de basisroute (de kortste weg) bepaalde welke plekken meetelden: Brabant werd 4 × 9 km langs Tilburg (Stadscamping, Beekse Bergen), terwijl de routegids 20 km per dag door de natuur loopt | Brabant, Heuvelrug |
| 5 | Kostenfunctie kiest "rare" wegen | klein | drukke wegen 0–2,3 km per dag; proef met zwaardere kosten (tertiary 5,5, secondary 8, primary 10): totaal 15,2 → 14,5 km, maar Friesland 6,7 → 10,2 km, want de router kiest daarna op de Nopav.es-score, niet op kosten. Niet doorgevoerd | Friesland, Heuvelrug |
| 6 | Iets anders | ja | een pontje van 26 m (Brabant) zette de hele tocht op de oude verdeling voor veerboten | Brabant |

### R1b. De kwaliteitsmaat

`public/kamperen/kwaliteit.js` (geen DOM), gebruikt in de planner (elke dag krijgt `route.kwaliteit`) en de testset.

| Maat | Hoe | Drempel | Waarom deze drempel |
|---|---|---|---|
| Heen en weer | om de 10 m kijken of de route er eerder in tegengestelde richting langs kwam (12 m) | > 150 m fout, 40–150 m waarschuwing | onder 40 m is het een kruispunt of een punt naast het pad; 150 m zie je op de kaart |
| Omwegfactor | km / hemelsbreed (via tussenpunten) | > 1,6 waarschuwing, > 2,0 fout; met groene omweg × (1 + omweg) × 1,5/1,6 | in de testset liggen gewone dagen (zonder omweg of lus, vóór R1c) op 1,19–1,64, mediaan 1,38 (22 dagen) |
| Lengte tegen doel | km / doel per dag | > 20% waarschuwing, > 35% fout | 20 km → 27 km is voor een wandelaar met bepakking een andere dag |
| Verhard | eindklasse open/gesloten verharding | > 50% waarschuwing | de routegids: onverhard waar het kan |
| Straten | verharde residential/unclassified/service/living_street | > 25% waarschuwing | maat voor "bewoonde wereld"; de graaf kent geen landgebruik |
| Drukke wegen | highway=primary/secondary/tertiary(_link) | > 1 km waarschuwing, > 3 km fout | een vrijliggend fietspad is in OSM een eigen weg: op deze wegen loop je op de rijbaan |
| Zonder toegang | access=no/private zonder foot=yes | > 50 m fout | minder is meestal een slagboom |

Niet gemeten (eerlijk): echte natuur langs de route en drukte (verkeer). Voorstel: de graafbouw zet de vlag NATUUR nu
alleen op afgesloten wegen (`bouw.mjs`); op alle wegen zetten kost niets extra in de app en geeft een echte
natuurmaat. Vraagt een nieuwe build (issue volgt).

### R1c. Wat er veranderd is

1. **Nachten op de kaart** (`public/kamperen/reeks.js`): elke slaapplek in een ellips rond start en eind is een
   knoop; dynamisch programmeren over de plekken, gesorteerd richting het eind (O(dagen × plekken²)).
2. **Kalibreren met echte routes** (`planner.js` `planOpKaart`): de dagen van de beste voorstellen echt routeren,
   opnieuw kiezen met de echte lengte én de kwaliteit (8 × verhard, 10 × straten, 4 per km drukke weg, 25 per fout),
   hooguit drie rondes en 24 routes. De voorstellen tonen daardoor echte km in plaats van een schatting.
3. **Dagafstand**: bij een vast aantal nachten is het doel max(basisroute / dagen, je km per dag). Een dag die veel
   korter is dan je doel wordt aangevuld met een groene omweg (hooguit 1,6 × direct), met een melding. Uit te zetten
   (`aanvullen: false` in de tocht).
4. **Groene omweg herschreven**: tot acht tussenpunten (helft, een derde, twee derde; dichtbij en verder), elk zonder
   uitstulping en met het kwaliteitsrapport; drukke weg, geen toegang of heen en weer valt af. Nooit langer dan je
   dagafstand.
5. **Uitstulpingen weghalen** (`zonderUitstulping`): bij elk tussenpunt (lus, gesleept punt, omweg).
6. **Tochten met een boot** houden de oude verdeling langs de basisroute; een pontje onder 1 km telt niet.
7. **Geheugen voor routes** (`routeerGecached`): uitwerken en varianten gebruiken de routes van het kiezen.

Snelheid (Node, één meting per tocht): voorstellen maken duurt nu 4–33 s in plaats van 1–29 s, omdat de dagen echt
gerekend worden; uitwerken is daarna bijna gratis. In de browser nog meten (R6).

### R5. Natuur en bebouwing (de routegids als meetlat)

- **Maat** (`public/kamperen/natuur.js`): punten om de 50 m langs de route; per punt: in een natuurvlak (bos,
  heide, struweel, grasland, duin, zand, moeras uit de laag landcover) of een natuurgebied (natuurreservaat,
  beschermd gebied; niet de nationale parken nieuwe stijl zoals Van Gogh, die ook boerenland omvatten), of in
  bebouwd gebied (woonwijk, bedrijventerrein, winkelgebied uit de laag landuse). Tegels van OpenFreeMap op zoom 12
  (~6 km), dezelfde bron als de kaart, één keer per tegel.
- **In de planner**: elke echte dag kost 6 × (1 − natuur) + 12 × bebouwd extra (naast verhard, straten, drukke
  wegen en fouten). Nog niet gerouteerde dagen krijgen een schatting langs de rechte lijn (`natuurRaster`,
  `lijnMaat`). Bij de laatste keuze telt een niet-gerouteerde dag als duur, zodat er geen ongeziene dag door een
  stad in een voorstel komt (dat gebeurde: Brabant dag 2 door Tilburg-West). De groene omweg kiest ook op natuur.
- **Rapport**: natuur, park, bebouwd, de namen van de gebieden; waarschuwing onder 20% natuur of boven 20% bebouwd.
- **Niet gedaan**: de natuurmaat in de router zelf (de keuze van paden binnen een dag). Dat vraagt natuur per
  wegstuk in de graaf (de vlag NATUUR staat nu alleen op afgesloten wegen, `tools/graaf/bouw.mjs`); een nieuwe
  graafbouw. Voorstel voor ronde 3.
- **Knooppunten** (rwn): niet gecontroleerd, het netwerk naar Geofabrik en Overpass viel steeds weg. De graaf heeft
  geen routerelaties; een knooppuntenroute vraagt die in de graafbouw.
- **Tijd**: het voorstel voor Brabant duurt in Node 21 s in plaats van 13 s (de tegels voor het hele gebied, de
  eerste keer); in de browser blijven de tegels bewaard.

### R3 en R4. Eén app, en ov of auto

- **Hoe**: `index.html` heeft de soortkeuze *Rondje | A naar B | Kamperen | Meer*. Kamperen opent de planner
  (`kamperen.html?ingebed=1`) in een vlak (iframe) over de hele app; de planner heeft bovenaan dezelfde soortkeuze.
  Waarom een vlak en niet alles in één pagina: de planner heeft zijn eigen drie kolommen, kaart, sneltoetsen en
  toestand. Samenvoegen in één DOM zou id's, stijlen en toetsen laten botsen en Rondje op de telefoon trager maken
  (de planner laadt pas bij de eerste tik op Kamperen). Kop, werkbalk en paneel zijn dezelfde Veldboek-onderdelen.
- **Links**: `?modus=kamperen#tocht=…` opent de planner met de tocht. De oude links blijven werken:
  `kamperen.html…` en `?kamperen=1` sturen door, met de vlaggen en `#tocht=`. Terug in de browser wisselt terug.
  De tocht staat ook in de opslag van de browser, zoals voorheen.
- **Ov of auto** (`trip.komen`: `'ov'`, `'auto'` of leeg): met het ov het dichtstbijzijnde station (uit de graaf,
  hemelsbreed) en hooguit drie bus- en tramhaltes binnen 1,2 km (live uit OpenStreetMap via Overpass), met links
  naar 9292 en de NS-reisplanner (het station van het begin ingevuld). Geen eigen reisplanner. Met de auto de
  parkeerplaatsen bij het begin (bestaande laag uit de graaf). Bij een rondtocht zonder keuze blijven de
  parkeerplaatsen staan zoals voorheen. "Rondje vanaf de auto" heet nu "Rondtocht", omdat je er ook met het ov kunt
  beginnen.
- **Weg**: het filter "Station in de buurt van de slaapplek" (oude links zetten het niet meer stil aan), de rij
  Station bij elke slaapplek en de knop "Station vanaf hier" over de kaart. Afbreken staat als tekstknop onder
  *Aanpassen* in elke dag en zoekt nu ook bushaltes.
- **Tests**: nieuwe Playwright-stappen via de knoppen (wisselen heen en terug zonder verlies, terug in de geschiedenis,
  het logo, oude links; ov/auto; afbreken). De kampeertests lopen nu door het vlak van de app.
- **Niet gecontroleerd**: Overpass was vanuit de testomgeving niet bereikbaar (tunnel viel weg), dus de bushaltes
  zijn getest met een vaste, verzonnen set in de test. Het formaat van de NS-link (`#/?aankomst=…`) komt niet uit
  officiële documentatie; werkt hij niet, dan opent gewoon de reisplanner. 9292 heeft geen openbare link met
  van/naar, dus die link opent de startpagina.

### R2. Zelf plannen

Alles werkt op hetzelfde model als een voorstel (`trip.etappes`), dus een voorstel is een begin dat je daarna net
zo bewerkt.

- **Zelf beginnen**: onder de hoofdknop *Liever zelf je slaapplekken kiezen* (alleen A naar B). Eén dag van start
  naar eind, met uitleg. Zonder dagdoel: de planner vult zo'n dag niet aan met een omweg.
- **Nacht toevoegen**: tik een plek op de kaart, *Extra nacht*. Die komt op de plek in de reeks met de kleinste
  omweg (bestaand, `plan.js` `bewerkOpties`), zoals een routeplanner tussenstops ordent.
- **Dag splitsen** (`plan.js` `plekVoorGat`): een plek die door je filters komt, binnen 2,5 km van de route en
  tussen 30% en 70% van de dag; kosten = km uit het midden + 2 × km van de lijn af (heen, en de volgende dag terug).
- **Gat-hulp**: een dag boven 1,35 × je doel én minstens 6 km erboven (`teLang`) krijgt in het plan de vraag
  "Nacht toevoegen tussen X en Y?" (hooguit twee tegelijk). Waarom 1,35: dat is ook de foutgrens "te lang" van de
  kwaliteitsmaat; de 6 km voorkomt meldingen bij korte doelen.
- **Samenvoegen met de dag erna** (was "Nacht N weghalen"); bij A naar B mag ook de laatste nacht weg.
- **Volgorde**: *<slaapplek> een nacht eerder/later* en *Nachten in de kortste volgorde* (vanaf 2 nachten; `besteVolgorde`: tot 7 nachten alle
  volgordes, daarboven langs de lijn plus 2-opt, hemelsbreed). Knoppen in plaats van slepen in de lijst: slepen op
  een telefoon in een blad dat zelf sleept werkt slecht en is niet met het toetsenbord te doen. Een nachtpin op de
  kaart slepen (andere plek in de buurt) bestond al.
- **Opnieuw doen**: Ctrl+Shift+Z of Ctrl+Y, een knop in de werkbalk (pc) en in de melding na Ongedaan (telefoon,
  waar de werkbalk vol is).
- **Kwaliteit per dag**: de ernstigste melding van het kwaliteitsrapport staat bovenaan *Let op* in de dag.
- **Tests**: 5 unit-tests (`tests/test_kamperen_zelf.mjs`), Playwright: zelf beginnen, splitsen, samenvoegen,
  ongedaan en opnieuw doen (knop en Ctrl+Z / Ctrl+Shift+Z), een nacht later, eerder en weer op volgorde (via een
  link met twee nachten tussen Rotterdam en 's-Gravenzande).

### Code-review (vóór de PR)

`/code-review` op de hele branch gaf 10 punten; alle 10 verwerkt:

- Routecache: een route die onder een afgebroken berekening liep, werd hergebruikt en faalde dan als "Geen route"
  (bijvoorbeeld na Ongedaan tijdens het rekenen). Nu niet meer hergebruikt; ook voor de dagrondjes.
- Paneel op de telefoon: na Kamperen en terug kon het omlaag zetten van het paneel de planner weer openen
  (geschiedenis). De app vergeet zijn paneelstap nu bij het wisselen.
- Een gedeelde tochtlink in een tab waar de app al open staat, deed niets (de planner zit in een eigen vlak). Nu
  krijgt de planner hem en komt naar voren (met Playwright-test).
- Opnieuw doen na Ongedaan tijdens het rekenen gaf dagen zonder route; die worden nu alsnog uitgerekend.
- Na het verschuiven van nachten hield de dag erna een oud gesleept punt en oude varianten; nu gewist.
- De natuurschatting langs de rechte lijn liep voor elk paar plekken alle vlakken langs; nu een index per vak van
  ±2 km en een geheugen per hokje van ±100 m (geen bevroren tab bij veel campings).
- Ov-haltes: de Overpass-vraag gebruikte `out tags`, en dat geeft volgens de documentatie geen coördinaten (dan geen
  afstand). Nu `out body`. **Niet live gecontroleerd**: Overpass was vanuit hier onbereikbaar; de test gebruikt een
  nagebootst antwoord. Haltes zonder naam vallen niet meer samen.
- "km van de route" bij voorstellen kwam van de rechte lijn; weggelaten bij voorstellen op de kaart.
- Knop *Opnieuw doen* in de melding is nu 44 px hoog (`--doel`).
- Ontbrekende knoptests toegevoegd (zie hierboven).

Testset opnieuw na deze reparaties (`/tmp/rc/r5` tegen r4): alleen Brabant schuift iets (dag 3 15,5 → 17,4 km,
drukke wegen 1,3 → 0,6 km, verhard 12% → 15%, natuur 37% → 38%); de rest gelijk, nog steeds 1 fout (Oscars
vaste nachten). De tabel hierboven is bijgewerkt.

Daarnaast: de bestaande test "verbinding weg en terug" op de telefoon was wankel (ook op main: de route kon klaar
zijn vóór de klik op *Opnieuw proberen*); de test klikt nu terwijl de graaf nog wordt tegengehouden.

### Keuzes en aannames (Ronde 2)

- Eén sessiebranch `claude/project-thread-mgm2df` (de omgeving dwingt hem af); PR-titel `feat: …`.
- Oscars tocht nagebouwd met een geschatte start en eind (aanname, zie R1a).
- Km per dag bij een vast aantal nachten: standaard 18 (bestaand veld `dagKm`). Dit verandert voorstellen voor korte
  tochten met veel nachten: die worden langer en groener. Bewust, volgens de routegids; uit te zetten.
- Kostenfunctie van de router niet aangepast (zie oorzaak 5).

### Voor Oscar

- **Online**: zoals je vroeg gaat ronde 2 als eerste van de drie threads naar main (daarna Paadjes, dan de tochten).
  Na het samenvoegen zet de workflow `deploy` de site bij.
- **Zelf hervatten**: elke ~90 minuten staat een vervolgbericht klaar dat verdergaat vanuit dit document. Zeg anders
  "ga verder volgens docs/KAMPEERPLANNER.md, Ronde 2".
- **Proberen**: open de app, tik *Kamperen*, Ede-Wageningen → Nunspeet met 2 nachten: kijk per dag naar "% natuur".
  En *Liever zelf je slaapplekken kiezen*, dan *Dag 1 splitsen*.
- **Beslissen (ronde 3)**: natuur per wegstuk in de graaf (nieuwe graafbouw), zodat ook de paden binnen een dag
  door het bos gaan. En knooppunten opnieuw proberen als het netwerk meewerkt.
- De routegids-pdf staat niet in de repo en is alleen als leidraad gebruikt.

---

## Ronde 1

## Samenvatting (gewone taal)

*Wordt bijgewerkt na elke mijlpaal.* Stand 2026-12-09, 09:00 UTC:

- **Kampeerplanner werkt** (nog achter `?kamperen=1`, eigen pagina `kamperen.html`): start en eind kiezen,
  datum, nachten, filters met tellingen → 2–3 voorstellen → een voorstel uitwerken tot een dagplanning met
  echte routes per dag, hoogteprofiel, zonsondergang, waarschuwingen, boekingen, checklist, GPX, reisgids
  en een deelbare link. Nieuw: **rondje vanaf de auto** (nachten op een ring, met parkeertips en een meting
  van hoeveel je dubbel loopt), **vaste camping met dagrondjes**, **groene omweg** (+50%/+100%) en per dag
  **drie varianten naast elkaar** met GPX per variant, **afsluitingen op je datum** (uit OpenStreetMap),
  **offline klaarzetten** (de tocht opent zonder netwerk voor de routes) en **slepen op de kaart** (nachtpin
  naar een andere plek, route via een gesleept punt). Getest met Playwright op pc en telefoon.
- **Graaf heel NL met POI-lagen**: release `graaf-nl20261209-r4` (1.676 blokken, waarvan 409 zee; 3.129
  campings, 72.314 parkeerplaatsen, 579 veerponten, 12.005 paden met afsluitingen). Werkt in de app achter
  `?graaf=nl`; nog niet live (`goedgekeurd.txt`). Drie eilandpunten (Texel, Terschelling, Ameland) missen een
  blok, waardoor die eilanden traag via de tegels rekenen: oorzaak gevonden, oplossing in de build (issue).
- **De vijf testtochten** zijn gereden op pc en telefoon, op de echte NL-data. Ze vonden zes fouten; alle zes
  zijn opgelost (zie "Testtochten").
- **Nieuwe look doorgevoerd (C3)** en de kampeerplanner staat in de gewone app: Meer → Kampeertocht. De
  veerpont noemt nu naam, rederij en vaartijd uit OpenStreetMap.
- **Heel NL gemeten in de browser**: 67–86% sneller dan de tegels, maar de score is niet overal gelijk of hoger
  (3 van 5, issue #39). Op verzoek van Oscar toch de standaard; de graaf gaat live via een aparte kleine PR.
- Nog te doen: de PR naar main (code-review, samenvoegen als `test` groen is), daarna de PR met `goedgekeurd.txt`.

## Hervatten

Begint een sessie met "ga verder": lees dit bestand en ga verder bij de eerste stap die niet `klaar` is.
Werkbranch: `ccr-1c759432-qufpev` (de omgeving dwingt deze sessiebranch af; PR's gaan van hier naar
`main`). Er staat één vervolgbericht gepland ("ga verder volgens docs/KAMPEERPLANNER.md", ~5 uur na de
start en opnieuw na elke mijlpaal).

## Status

| Stap | Status | Toelichting |
|---|---|---|
| A0 Stand van zaken | klaar | zie hieronder |
| A1 Losse eindjes | klaar | testsstap bewezen (run 48112270001 faalt na 12 s), beslisregel op het totaal |
| A2 Heel Nederland | klaar | heel NL is de standaard (op verzoek van Oscar; terugval regio, dan tegels); poort in 5 regio's (Node) en browsermeting: 67–86% sneller, score 3 van 5 gelijk of hoger (issue #39); graaf live via een aparte PR met `goedgekeurd.txt`; kustgaten issue #36 |
| A3 POI-lagen | klaar | release `graaf-nl20261209-r4` (run 48216269247, OSM 2026-12-08); volledigheid per laag in "A3. Volledigheid van de POI-lagen"; in de planner gebruikt voor campings, parkeren, afsluitingen en veerponten |
| B11 Huttenkaart | klaar | acht modules overgenomen (herkomst per bestand), lessen in docs/HUTTENKAART-LESSEN.md |
| B0 Kampeerdataset | klaar | `public/data/kampeerplekken.geojson` (468 plekken), samen met de OSM-campinglaag zodra die er is |
| B1 Datamodel | klaar | `kamperen/model.js`: tocht in de link (`#tocht=`) en localStorage, met versie |
| B2 Modi | klaar | A naar B; rondje vanaf de auto (ring, tussenpunten, parkeertips, dubbel lopen gemeten tegen je maximum 0–20%); vaste camping met dagrondjes (`kamperen/lus.js`) |
| B3 Etappes | klaar | corridor, DP, omweg, onverhard, open/onbekend, vermoeidheid, tijd, eerlijke meldingen, wisselen (alleen buurdagen opnieuw), rustdag, nacht weghalen, verslepen (zie B10) |
| B4 Varianten | klaar | per dag drie naast elkaar (onverhard, kort, groene omweg) met verschil t.o.v. A; < 30% anders → alternatief van de router, anders eerlijk "lijkt voor x% op A"; kiezen en GPX per variant |
| B5 Groene omwegen | klaar | 0 / +50% / +100% per tocht: tussenpunt links of rechts, de groenste kant wint; geen groenere kant → gewone route met melding |
| B6 Filters | klaar | soorten, open op je data, onbekend toestaan, hele jaar, station; telling en strengste filter |
| B7 Info en waarschuwingen | klaar | km, % onverhard, klimmen, tijd, datum, zonsondergang; waarschuwingen donker, water, veerpont (met vaartijd), Natuurkampeerkaart, open onbekend, winter; afsluitingen op je datum én je looptijd uit `access:conditional`/`foot:conditional` (`kamperen/afsluitingen.js`). Op echte NL-data bekeken in testtochten 2 en 3 |
| B8 Boeken | klaar | website, mailto met tekst, tel:, status per nacht; eerlijk geen beschikbaarheid |
| B9 Export en onderweg | klaar | checklist, GPX per dag en tocht, link, reisgids, noodknop station (GPS alleen op verzoek), offline klaarzetten (`kamperen/offline.js`: routes en plekken in Cache Storage `nopaves-tochten`, de app-schil via `sw.js`; kaarttegels niet, zie Keuzes) |
| B10 Interface | klaar | 3 kolommen (≥1200), tablet 2, telefoon sheet, toetsen, rechtsklik, hover, profiel, vergelijktabel; nachtpin slepen (dichtstbijzijnde passende plek binnen 5 km), routegreep slepen (tussenpunt, "Tussenpunt weghalen"); de kaart past de route boven het blad op de telefoon |
| C1/C2 Onderzoek, richting, logo | klaar | hulpagent; logo, favicon en PWA-pictogrammen |
| C3 Doorvoeren | klaar | hulpagent, samengevoegd in a2b8774; zie "C3 en de knop in de gewone app" |
| Knop in de gewone app | klaar | Meer → Kampeertocht (9519f98) |

## A0. Stand van zaken (2026-12-08)

Gelezen: docs/VOORTGANG.md, docs/GRAAF-PROEF.md, docs/PLAN-heel-nederland.md (op main én op de branch van
PR #26), de open issues en PR's, de workflows en `git log` sinds begin november.

**Wat er van de graaf af is**
- Regio Delft (48 blokken, 14,7 MB): de vooraf bewerkte graaf is daar **sinds v1.1.0 (2026-11-20) de
  standaard** voor rondje en station, en sinds v1.2.0 rekent de Nopave-router daar ook A naar B.
  `?graaf=tegels` geeft de oude werking. Open punt 1 uit de opdracht (de vooraf bewerkte graaf standaard maken in Delft)
  is dus al gedaan; alleen de beslisregel in GRAAF-PROEF.md meet nog "route A" in plaats van het totaal (A1).
- De wekelijkse workflow `graaf.yml` (Delft) draait elke maandag met succes (runs van 30-11 en 7-12) en
  opent een PR `chore: graaf vJJJJMMDD-rN`. Drie van die PR's staan open en zijn nooit samengevoegd
  (#28, #34, #35); live staat nog `v20261120-r4`.
- **Heel Nederland (PR #26, open, niet samengevoegd)**: fase 0 (metingen), fase 1 (BGT voor heel NL via
  de PDOK-download, 2,34 GB afgeleid bestand, oordeel 99,93–100% gelijk), fase 2 (12 provincies parallel in
  29 min) en fase 3 (samenvoegen: 1.260 blokken, 14,5 mln wegstukken, 156 MB gzip, 605 stations) zijn klaar.
  De graaf staat als proefrelease `graaf-nl20261121-r1`; de deploy zet hem pas in de site als
  `public/graaf-nl/goedgekeurd.txt` een versie noemt (bestaat nog niet). Open: fase 4 (de app leest hem),
  fase 5 (kwaliteitspoort per provincie), fase 6 (livegang).

**Wat er sinds de proef is veranderd**
- Bron: Geofabrik in plaats van OpenFreeMap-tegels (v20261120-r4); BGT via de PDOK-download (PR #26).
- De Nopave-router kiest uit 5 kandidaten op de Nopav.es-score; standaard voor A naar B binnen de graaf.
- Nieuwe huisstijl Veldboek (v1.3.0).
- De deploy van de laatste commit op main (b00d142, 26-11) is mislukt door een storing bij GitHub
  ("No artifacts named github-pages"); live staat dus de versie van 26-11 11:28. De volgende push naar main
  deployt opnieuw.

**Bekende open punten uit de opdracht, nagekeken**
1. `?graaf=vooraf` standaard in Delft: **al gedaan** (v1.1.0). Beslisregel nog aanpassen: A1.
2. "Tests"-stap 0 s: **er draaiden wel tests.** De log van run 47828461771 toont `# tests 51, # pass 51`
   in 0,56 s; de stappenlijst rondt af op seconden. Wel verbeterd: zie A1.
3. Geofabrik en Overpass zijn in deze sandbox nog steeds geblokkeerd. GitHub-releases zijn wél bereikbaar
   (de NL-graaf van 157 MB in 6,5 s gehaald): lokaal testen met de echte NL-graaf kan dus.

**Ongeluk tijdens het samenvoegen (opgelost)**: de eerste push van de werkbranch startte via hun
push-trigger ook `fase0.yml` (12 BGT-downloads) en `graaf-nl.yml`. Beide binnen een halve minuut gestopt.
De push-triggers van `fase0.yml` en `bgt.yml` zijn weggehaald (alleen nog met de hand). `bgt.yml` loopt
bewust door: zijn artifact (bewaard 7 dagen) was verlopen, en `graaf-nl.yml` heeft het nodig voor een nieuwe
NL-build met de POI-lagen (A3). Het artifact wordt nu 30 dagen bewaard.

## A1. Losse eindjes

**Testsstap in de graafworkflow** (gecontroleerd):
- Er draaiden altijd tests (zie hierboven). Verbeterd: de unit-tests draaien nu **vóór** download en bouw
  (ze hangen niet van de nieuwe graaf af), dus een fout stopt de run binnen een minuut; `shell: bash` zet
  `pipefail` aan zodat `tee` een fout niet verbergt; en de stap faalt ook als er nul tests draaiden.
  `graaf-nl.yml` had geen unit-tests; nu wel (ook `test:graaf`).
- Lokaal gecontroleerd: dezelfde stap geeft exit 0 bij 57 geslaagde tests en exit 1 met één falende test.
- Bewijs in GitHub Actions: branch `exp/falende-test-bewijs` met een bewust falende test, `graaf.yml` daarop
  met de hand gestart (run 48112270001): **faalt na 12 s** bij "Unit-tests" (`# tests 58, # fail 1`), download,
  bouw en PR overgeslagen. De branch is vastgelegd in docs/branches-archief.md; verwijderen kan ik hier niet
  (de proxy weigert het), zie "Voor Oscar".

**Beslisregel** (GRAAF-PROEF.md, sectie "Beslisregel bijgesteld"): voortaan de koude mediaan van de tijd tot het
definitieve resultaat, niet tot route A. Waarom: dat is het wachten dat de gebruiker merkt, en de voorbewerking
haalt juist het wachten op data weg dat ná route A kwam. Met de nieuwe regel is regel 1 achteraf gehaald
(70–90% sneller).

## A2. Heel Nederland

**App (fase 4)**: `?graaf=nl` laadt `graaf-nl/actueel.json` (heel NL, uit de release); ontbreekt die, dan
`graaf/` (regio Delft), daarbuiten de kaarttegels zoals altijd. Blokken van beide in de datacache
(Cache Storage, `nopaves-data-v1`). De opdracht noemt IndexedDB; Cache Storage is hier al de opslag voor
tegels en blokken, werkt offline en bewaart HTTP-antwoorden zonder omzetten, dus die blijft (zelfde doel).
Lokaal getest met release `graaf-nl20261121-r1` (157 MB in 6,5 s gehaald via de REST-API).

**Kwaliteitspoort in vijf regio's** (gemeten in Node, `tools/graaf/regios_nl.mjs`, ruwe cijfers
`docs/graaf-nl/regios.json`; tijd is rekentijd in Node zonder worker, geen browsermeting):

| Regio | Geval | Graaf | Score | km | Onverhard | Oordeel gelijk | BRouter (score, s) |
|---|---|---|---|---|---|---|---|
| Veluwe | rondje-10 Kootwijkerzand | vooraf | 88 | 10,7 | 92% | 100% | |
| Veluwe | Ermelo station → Garderen | vooraf | 75 | 13,5 | 82% | 99,8% | 75 (6,1 s; Nopave 0,5 s) |
| Zuid-Limburg | rondje-10 Valkenburg | vooraf | 76 | 9,3 | 83% | 99,95% | |
| Zuid-Limburg | Valkenburg → Gulpen | vooraf | 70 | 9,7 | 80% | 100% | 71 (4,3 s; 0,3 s) |
| Zeeland | rondje-10 Domburg | vooraf | 62 | 9,7 | 72% | 99,3% | |
| Zeeland | Middelburg → Veere | vooraf | 66 | 8,2 | 71% | 100% | 64 (3,9 s; 0,3 s) |
| Drenthe | rondje-10 Appelscha | vooraf | 81 | 10,3 | 91% | 100% | |
| Drenthe | Assen → Rolde | vooraf | 64 | 7,5 | 68% | 100% | 62 (4,5 s; 0,3 s) |
| Drenthe | station-15 Appelscha | – | – | – | – | – | geen station op ~15 km (klopt: Appelscha heeft geen station dichtbij) |
| Wadden | rondje-10 West-Terschelling | **tegels** | 84 | 10,6 | 88% | – | terugval: zeeblokken ontbreken |
| Wadden | West-Terschelling → Formerum | vooraf | 73 | 8,4 | 83% | 100% | 68 (12,0 s; 0,2 s) |

- Oordeel per regio 99,6–100% (eis 98%): gehaald. Nopave tegen BRouter: score gelijk of hoger op 4 van 5.
- **Gat**: aan de kust ontbraken de zeeblokken in het manifest (open punt 1 van PR #26), dus een rondje op
  Terschelling viel terug op de tegels (wel juist, maar traag). In r4 staan 409 zeeblokken, maar er blijven
  vijf gaten aan de kust; drie zijn eilandpunten (zie Testtochten, tocht 5).
- Lange afstand voor de kampeerplanner: Leeuwarden → Appelscha als één A-naar-B: 72,4 km, 5,8 s, 277 MB
  geheugen in Node (Nopave op de NL-graaf). Ermelo → Nijmegen: de ellips raakt Duitsland, dus BRouter
  (75,6 km, 10,4 s). Beide bruikbaar als basisroute.

**Browsermeting (2026-12-09)**: `tools/onverhard/benchmark_snelheid.mjs` groep `nl`, `?graaf=nl` tegen
`?graaf=tegels`, 3× koud en 3× warm (mediaan; de opdracht vraagt lichte metingen), tijd tot het definitieve
resultaat. Alle 30 runs per kant geslaagd, 0 m verboden stukken. Ruwe cijfers: `docs/graaf-nl/browser-nl-tegels.json`.

| Geval | Koud tegels → NL (s) | Winst | Warm tegels → NL (s) | Score tegels → NL | Router/graaf (tegels → NL) |
|---|---|---|---|---|---|
| rondje-10 Kootwijkerzand | 9,8 → 1,5 | 85% | 3,7 → 1,8 | 79 → 88 | Nopave op tegels → Nopave op NL |
| A naar B Ermelo station → Garderen | 12,3 → 1,8 | 86% | 3,3 → 1,8 | **75 → 69** | BRouter → Nopave op NL |
| rondje-10 Valkenburg | 8,6 → 2,8 | 67% | 4,4 → 3,3 | **78 → 76** | Nopave op tegels → Nopave op NL |
| A naar B Middelburg station → Veere | 8,0 → 1,1 | 86% | 5,0 → 1,5 | 64 → 66 | BRouter → Nopave op NL |
| rondje-10 Appelscha | 8,3 → 2,5 | 70% | 3,7 → 2,8 | 80 → 81 | Nopave op tegels → Nopave op NL |

**Beslisregel 1 voor `?graaf=nl`: niet gehaald.** Sneller: ja (67–86%, eis ≥ 40%). Oordeel: ja (99,3–100% in de
Node-poort). Score gelijk of hoger: 3 van 5 (eis ≥ 90%). Waarom Ermelo → Garderen in de browser 69 haalt en in
de Node-poort 75 weet ik niet; issue #39.

**Bijgesteld op verzoek van Oscar (2026-12-09, na deze meting): heel NL is toch de standaard**
(`STANDAARD_GRAAF = 'nl'`, commit 8af07ce), zonder nieuwe meting: de snelheidswinst is groot en de score
gemiddeld gelijk. Issue #39 blijft open voor de twee lagere scores. Hieronder het eerste besluit, ter vastlegging.

**Eerste besluit (de veiligste keuze):**
- De standaard van de app blijft zoals hij is (`STANDAARD_GRAAF`: regio Delft, daarbuiten de tegels). Heel NL
  alleen met `?graaf=nl`.
- `goedgekeurd.txt` (de graaf in de site, zonder dat hij de standaard wordt) in een **aparte kleine PR, ná** de
  grote PR en een geslaagde deploy daarvan. Waarom: de kampeerplanner leest standaard `nl` en haalt daar zijn
  POI-lagen uit (OSM-campings, parkeren, afsluitingen, veerponten); zonder die graaf valt hij terug op de eigen
  dataset (468 plekken) zonder die lagen, en rekent hij buiten Delft via de tegels of BRouter. De gewone app
  verandert er niet door. Mislukt die deploy, dan blijft de site zoals hij was; terugdraaien is één regel.
- Gecontroleerd: de bijlage via de REST-API (159 MB in 7 s), uitgepakt en `controleer.mjs`: 1.676 blokken,
  alle hashes in orde, `actueel.json` erbij. Niet gecontroleerd: `gh release download` zelf (die gebruikt hier
  GraphQL en dat is in deze omgeving dicht; in GitHub Actions niet).

**Pipeline**: `bgt.yml` (run 48111214783) is geslaagd (68 min); het artifact `bgt-afgeleid` blijft 30 dagen.
Daarmee kan `graaf-nl.yml` opnieuw bouwen met de POI-lagen en veerponten zodra A3 klaar is.

## A3. Volledigheid van de POI-lagen (nl20261209-r4)

Gemeten uit `poi/stats.json` van de release (OSM 2026-12-08). "Gevuld" = aandeel items met die tag in OSM.

| Laag | Aantal | Gevuld | Wat de planner ermee doet |
|---|---:|---|---|
| campings | 3.129 | naam 99%, website 92%, telefoon 69%, tents 61%, opening_hours **7%**, dog 8%, fee 12% | slaapplekken naast de eigen dataset; zonder openingstijden "open: onbekend" en bellen |
| parkeren | 72.314 | fee 20%, capacity 9%, naam 6% (overgeslagen: 147.358 langs de straat, 22.782 privé/klanten/geen toegang) | parkeertips bij een rondje; "gratis" alleen bij fee=no |
| afsluitingen | 12.005 | access:conditional 80%, foot:conditional 57%, seasonal 17%, naam 19% | afsluitingen op je datum en looptijd |
| veerponten | 579 | foot 85%, opening_hours 44%, duration **23%**, seasonal 19% | naam, rederij en vaartijd in de waarschuwing; zonder `duration` een schatting |
| drinkwater | 3.007 | seasonal 10%, opening_hours 3% | stukken zonder water; in de winter staan veel kranen dicht (niet in de data) |
| supermarkten | 4.846 | opening_hours 76% | idem |
| stations | 397 | naam 100% (overgeslagen: 169 metro/tram, 48 museumlijnen, 13 zonder trein) | noodknop en station bij een plek |

Een eerdere build (run 48171311406, 2026-12-08) telde iets meer (3.183 campings, 75.621 parkeerplaatsen, 586
veerponten); het verschil is niet uitgezocht (aanname: andere OSM-datum).

## Testtochten (einde B, 2026-12-09)

Op de NL-graaf `nl20261209-r4` (lokaal), via de knoppen, pc 1440×900 en telefoon (iPhone 13, 390×844). Script:
een Playwright-script dat de tocht als link opent en dan "voorstellen", "uitwerken", dag 1 en (tocht 3) de
varianten aantikt. Eerst een proefrit op de oude graaf (`nl20261121-r1`, zonder POI-lagen), daarna de echte.
Tijden zijn **één meting** per tocht op pc (geen mediaan), met warme browsercache voor BRouter.

| # | Tocht | Uitkomst (gemeten) | Tijd voorstellen / uitwerken |
|---|---|---|---|
| 1 | Leeuwarden → Appelscha (Drents-Friese Wold), 3 nachten, alleen Groene Boekje | zoekstrook vanzelf 3 → 8 km; 41,7 / 17,9 / 6,0 / 18,7 km; dag 1 eerlijk "geen legale slaapplek binnen bereik", met In de Boomgaard als alternatief (23 km) | 3,8 s / 3,6 s |
| 2 | Veluwe, rondje vanaf een parkeerplaats bij Hoog Soeren, 2 nachten, 20 km/dag | 3 parkeertips (1,2–1,9 km, twee gratis); 23,5 / 21,9 / 17,8 km, 98–100% onverhard; drie voorstellen met Groene Boekje en OSM-campings | 0,6 s / 4,7 s |
| 3 | Ermelo → Nijmegen, 4 nachten, groene omweg +50%, varianten | geschat 120 km, uitgewerkt 97 km (15,3 / 33,0 / 20,1 / 16,2 / 12,4); varianten dag 2: A 18,0 km 76%, B 15,9 km 39% (72% anders), C 33,0 km 91% (73% anders) | 16,8 s / 9,2 s |
| 4 | Novembertocht Driebergen-Zeist → Rhenen, 2 nachten, 12 nov | 10,4 / 8,1 / 13,7 km, 83–94% onverhard; winterwaarschuwing: van 5 plekken in de voorstellen is de opening onbekend; zon onder 16:52, aankomst uiterlijk 12:37 | 3,1 s / 3,1 s |
| 5 | Harlingen → Oosterend (Terschelling), 2 nachten, met de boot | 5,6 / 5,7 / 5,6 km lopen, plus 34,4 km boot (~2 u 28 met wachten; OSM zegt `duration=PT2H`); boot telt niet als lopen of als stuk zonder water | 52 s (pc) en 30 s (telefoon) / 4,7 s |

Op de telefoon liepen alle vijf ook door, zonder fouten in de console. Schermafbeeldingen: `t<n>-<pc|mobiel>-<opzet|voorstellen|plan|dag1|varianten>.png`
(in de scratchpad van de sessie; een selectie gaat mee in de PR).

**Gevonden en opgelost** (elk met een unittest):

1. *Tocht 1*: "geen combinatie die op je data open is", terwijl er maar één plek in de zoekstrook lag. Nu zoekt
   de planner breder (5, 8, 12 km), zegt dat, en noemt bij falen de echte reden (`planner.js` `zoekStroken`).
2. *Tocht 3*: met +50% omweg beloofden de voorstellen 88 km en werd het 119 km. De schatting telt de omweg nu
   mee (`omwegFactor`); de rest van het verschil komt van dagen waar geen groenere kant bestaat (dat staat per dag).
3. *Tocht 5*: de boot telde als lopen (dag 1: 38 km, 8 uur, "35 km zonder drinkwater"). BRouter geeft `route=ferry`
   door, de planner kende alleen `highway=ferry` uit de graaf. Nu: `kamperen/veer.js`, dagverdeling over km lopen,
   vaartijd apart (aanname 15 km/u + 10 min), strook en percentages zonder de boot.
4. *Tocht 2 en 3*: "misschien afgesloten (no @ sunset-sunrise)" en "(no @ 00:00-06:00)" terwijl je er midden op de
   dag loopt. Nu telt een afsluiting met uren alleen als ze je looptijd raakt (30 min marge).
5. *Tocht 4*: geen woord over de winter. Nu een melding boven de voorstellen.
6. *Tocht 3*: dubbele punt achter "dit is de gewone route".

**Gevonden, niet opgelost** (de uitkomst klopt, maar is traag of onvolledig):

- **Kustgaten in de graaf**: vijf ontbrekende blokken met zee én land als buur: (2085, 1363) bij Knokke (België,
  terecht), (2123, 1322) Rottumerplaat (niet toegankelijk), en drie eilandpunten: (2102, 1330) noordpunt Texel,
  (2106, 1326) Noordsvaarder op Terschelling en (2115, 1324) noordkant Ameland. Oorzaak: het NL-extract heeft daar een
  pad (`wegtegels.py`), maar het midden van het blok ligt buiten de provinciegrens, dus geen provincie bouwt het en
  `samenvoeg.mjs` houdt het voor buitenland. Eén ontbrekend blok zet het hele eiland op de tegels
  (`voorafBlokUrls` geeft dan null) en de boot naar Terschelling op BRouter (24 s zoeken in de graaf vooraf).
  Voorstel: de provinciepolygonen voor de bouw ~3 km zeewaarts verbreden (`tools/fase0/grenzen.mjs`), of in
  `samenvoeg.mjs` zo'n kustblok melden en de bouw laten falen. Vraagt een nieuwe build; zie issue #36.
- **Dag 1 van tocht 1 is 42 km**: in de eerste ~40 km ten zuiden van Leeuwarden ligt geen Groene Boekje-terrein.
  Klopt met de data; wie korter wil, zet trekkersvelden of OSM-campings aan, of start bij een later station.
- **Schatting tegen echt** bij twee plekken die allebei ver van de route liggen (tocht 1, dag 3: geschat 17 km,
  echt 6 km): de schatting rekent via de route, maar de plekken liggen dicht bij elkaar. Na het uitwerken klopt het.

### Veerponten uit OpenStreetMap (2026-12-09)

Per overtocht zoekt `veer.js` `koppelVeren` de veerpont in de POI-laag waarvan de lijn op vijf punten van
steiger tot steiger (5, 25, 50, 75 en 95% van de overtocht) binnen 500 m van de route ligt. De waarschuwing
noemt dan naam, rederij en vaartijd (bv. "Harlingen - Terschelling snelboot of Harlingen - Terschelling,
2 u 00 min varen (Rederij Doeksen)"). Heeft de dichtstbijzijnde dienst een `duration`, dan telt die plus 10 min
wachten; anders blijft het de schatting (15 km/u + 10 min) en staat er "(schatting)".

- Gemeten: 133 van de 579 veerponten (23%) hebben `duration`.
- Eerst nam ik drie punten (25/50/75%): toen kwam Harlingen - Vlieland mee, want die boot deelt de vaargeul tot
  ~80% van de overtocht (29–47 m van de route) en zit pas op 90% 3,3 km ernaast. Met 5% en 95% erbij valt hij af;
  de unittest legt dat vast.
- Tocht 5 opnieuw: dag 1 noemt alleen de boten naar Terschelling. De snelboot (de dichtstbijzijnde) heeft geen
  `duration`, dus de tijd blijft een schatting (2 u 28 met wachten). Eerlijk, maar de snelboot doet er in het echt
  ~45 min over; dat staat niet in OSM.
- Het hoogteprofiel tekent het stuk met de boot als eigen klasse met het merkteken "boot" (al bij de codereview).

## B. Kampeerplanner (stand)

- **Pagina**: `public/kamperen.html` + `kamperen.css` + `kamperen/ui.js` (toestand en knoppen),
  `kamperen/paneel.js` (HTML, puur), `kamperen/kaart.js`. De gewone app stuurt `?kamperen=1` door
  (inline in `index.html`, met de andere vlaggen en de tocht). Rekenwerk in modules zonder DOM.
- **Router**: standaard `?graaf=nl` (heel NL), anders de regio, buiten de graaf BRouter. Gemeten in de
  browser met de NL-graaf (lokaal, release nl20261121-r1): Leeuwarden → Appelscha, 2 nachten: voorstellen
  10–15 s, uitwerken (3 dagen routeren) 4–5 s erna. Eén meting, geen mediaan.
- **Eerlijk over de data**: in Friesland liggen weinig Groene Boekje-terreinen en trekkersvelden langs de
  route; het eerste voorstel Leeuwarden → Appelscha is daardoor scheef (9, 40, 27 km) en zegt dat ook
  ("geen slaapplek op de goede afstand", met het beste alternatief). Met de OSM-campings (A3) wordt dat beter.
- **Tests**: `npm run test:kamperen` (unit, 70+), `npm run test:kamperen-ui` (Playwright, pc 1440×900 en
  telefoon 390×844, alles via de knoppen; tocht Delft → Maassluis binnen de graaf van de regio Delft).

- **Lus en vaste camping** (B2, 2026-12-09): `kamperen/lus.js`. Lus: ring met omtrek ≈ de hele tocht / 1,3,
  12 richtingen × 2 draairichtingen, per nacht de beste plek binnen 30% van de dagafstand (minstens 2,5 km)
  van het ideale punt, elke dag een tussenpunt op de ring. Gemeten in de browser (graaf regio Delft): Delft →
  Stadscamping Rotterdam → Delft, 1 nacht, 2 × 18 km gevraagd: 20,7 + 21,7 km, **1% dubbel** (0,5 km).
  Vaste camping: alle rondjes in één routeervraag; te weinig verschillende → nog één vraag 15% langer.
  Stadscamping Rotterdam, 3 nachten × 18 km: drie rondjes van 18–19 km, 35% dubbel (de uitvalswegen bij de
  camping). Elk één meting.
- **Varianten en omweg** (B4, B5): `planner.js` `variantenVan` en `groeneOmweg`. Delft → Het Zonneveld:
  A 7,2 km 33% onverhard, B (kort) 7,0 km 14% en 32% anders, C (groen) 11,3 km 57% en 96% anders.

## C3 en de knop in de gewone app (2026-12-09)

**C3 (hulpagent, 19 commits, samengevoegd in a2b8774).** Veldboek in `tokens.css` en `styles.css` zonder losse
laag, de hoofdknop zegt waarom hij uit staat ("Tik je start op de kaart"), de zeven punten uit de UI-review,
favicon en PWA-pictogrammen (ook maskable), en `DESIGN.md` in de root (één verwijzing in CLAUDE.md). Het rapport
van de agent, gecontroleerd door mij: geen wijzigingen in `.github`, `.claude` of `package.json`; geen nieuwe
netwerkverzoeken (alleen de Leaflet-link in de bronvermelding). Conflict alleen in `sw.js` (cacheversie).
Gemeten door de agent: kleurcheck 44/44, ΔE ≥ 13,3 in alle vier de zichten, axe geen overtredingen, aanraakdoelen
≥ 44 px op drie beschreven uitzonderingen na. Open (staat in DESIGN.md): de rand van een knop tegen het paneel
is 1,1:1 (licht), bewust, want de knop heeft tekst.

**De knop.** In het menu Meer, tussen de soorten plannen en de bestanden: "Kampeertocht" met het tentje uit de
planner. Een link (`<a>`), want het is een andere pagina; hij neemt de vlaggen mee, en het logo in de planner
brengt je terug met dezelfde vlaggen. `?kamperen=1` blijft werken. De oude interface (`?ui=oud`) toont hem niet.

- Waarom Meer en geen vierde soort naast Rondje/Station/A naar B: een tocht van meerdere dagen is een ander
  soort plan met een eigen pagina; de drie soorten blijven zo de snelle keuze.
- Naam: eerst "Meerdaagse tocht", na ux-copy "Kampeertocht", zodat het menu en de pagina hetzelfde woord
  gebruiken (kop en tabtitel van de planner).
- Gemeten: 44 px hoog; na een reparatie uitgelijnd met de knoppen (pictogram 27 px, tekst 53,4 px; eerst 4 px
  ernaast door een rand en marge die de knoppen niet hebben); axe op het open menu, licht en donker: geen
  overtredingen; met Tab in 4 stappen bereikbaar, focusring in heide, Enter opent de planner.
- Schermafbeeldingen: docs/ui-review/kampeerknop/ (na); voor: docs/ui-review/na/telefoon-05-meer.png en
  pc-04-meer.png.

## Testronde na C3 en de knop (2026-12-09)

Volledig, na het samenvoegen van C3 en de knop (commit 6faa11e): lint schoon, unit 159, Playwright telefoon
49 stappen en pc 48 stappen, kampeerplanner 32 stappen (telefoon en pc). Vlaggen in de suite: `?ui=oud`,
`?router=eigen` (= nopave), `?router=brouter`, `?graaf=tegels` en nu ook `?stations=ringen` (had geen test; nu
Station 15 km vanaf je locatie met `?graaf=tegels`, want de ringen werken alleen bij de tegels: 4 routes).

**De planner nagekeken na C3** (testtocht 2 opnieuw, pc en telefoon, licht en donker): de panelen zijn pixel voor
pixel gelijk aan vóór C3 (alleen de kaart verschilt: tegels nog aan het laden). Wel gevonden, al van vóór C3: de
dagtegel zei "100% onverhard" en de strook eronder "onverhard 98% · half verhard 2%". Opgelost (72ad984):
onverhard betekent nu overal in de planner alleen de klasse onverhard, net als de strook en de gewone app
("31% onverhard · 44% half"); de planner plant nog wel op zacht (grind is voor een loper ook goed). Tocht 2
gaat daarmee van 99% naar 87% onverhard.

**Visuele test** (in CI niet-blokkerend): alle 16 basisbeelden vielen om door de nieuwe look, met een lege kaart
(het zwevende paneel laat de kaart de hele breedte gebruiken, dus andere tegels dan in de opname). Opnieuw
opgenomen en vernieuwd, nagekeken (kaart, paneel, route), daarna 16 van 16. Ook groen: `test:graaf` (2) en
`test:pbf` (8).

Onderweg twee testfouten, geen fouten in de app:
- De nieuwe kampeerknop-test wachtte op de kop "Kampeertocht", die op de telefoon verborgen staat; nu de tabtitel.
- De test "trage bron" (uit C3) hing af van de volgorde: los gedraaid kwam de melding na 20 s (nagespeeld), in
  de suite stonden de blokken al in Cache Storage en kwam er terecht een route. Nu in een eigen context.

## Keuzes en afwijkingen van de opdracht

- **Eén sessiebranch** in plaats van korte branches per onderdeel: de omgeving dwingt
  `ccr-1c759432-qufpev` af. PR's gaan per mijlpaal van daar naar main.
- **Eigen pagina voor de planner** (`kamperen.html`) in plaats van een modus in `index.html`: de drie
  kolommen en de toestand van een meerdaagse tocht passen niet in het paneel van de app, en zo blijft de app
  zelf ongemoeid. `?kamperen=1` werkt zoals gevraagd (doorverwijzing).
- **Datacache in plaats van IndexedDB** voor de graaf: zie A2 (zelfde doel, al aanwezig).
- **Veerpont**: kosten 2× de lengte plus in BRouter een vaste wachtprijs (initialcost 1000 ≈ 1 km), zodat een
  pontje alleen wint als het echt scheelt. Aanname; de eigen router kent nog geen vaste prijs.
- **Vaste camping: elke nacht een rondje, ook op de aankomstdag**, niet op de vertrekdag (n nachten = n
  rondjes). Aanname; wie anders wil, zet een rustdag.
- **Lus: groene omweg niet op dagen met een tussenpunt**: de omweg zit dan al in de ring; de keuze geldt
  voor A naar B. Varianten per dag werken wel.
- **Offline zonder kaarttegels**: de tegels komen van een derde partij (OpenFreeMap/OSM); die in bulk
  downloaden doe ik niet (gebruiksvoorwaarden, opslag). Offline staan de routes, nachten en dagdetails klaar;
  de achtergrondkaart toont wat de browser toevallig nog in de cache heeft. Dat staat ook in de interface.
- **Slepen**: een nachtpin springt naar de dichtstbijzijnde plek die door je filters komt (max. 5 km),
  niet naar een willekeurig punt: een nacht zonder plek kan niet. Een gesleepte route krijgt één tussenpunt.
- **Hulpagenten parallel** (op verzoek "werk aan meerdere dingen tegelijk"): POI-lagen + veerponten,
  Huttenkaart, UI-onderzoek + logo, elk in een eigen worktree; hun werk wordt na controle samengevoegd.

## Metingen

Zie A2 (regio's) en de tijden bij de testtochten (één meting per tocht). Browsermetingen (koud/warm,
mediaan van 3) volgen op de mijlpaal.

## Aannames

- Ring-factor 1,3 (pad ÷ hemelsbreed langs de ring) bij de lus; gelijk aan de omwegfactor, niet apart gemeten.
- Omwegfactor 1,3 voor het stukje van de route naar een slaapplek en terug (hemelsbreed × 1,3 ≈ lopen);
  niet gemeten, wordt na het echte routeren per etappe zichtbaar (geschat tegen echt).
- Varen: 15 km/u plus 10 min wachten en aan boord gaan (`kamperen/veer.js`). Harlingen–Terschelling wordt
  ~2 u 28; de gewone boot doet er volgens OSM 2 u over. Niet gemeten.
- Afsluitingen met uren: 30 min marge rond je geschatte vertrek en aankomst.
- Standaardtempo 12 min/km (5 km/u met bepakking), 8 min per 100 m klimmen, 10 min pauze per 2 uur: vuistregels,
  instelbaar.

## Bug gevonden door CI: Gestopt bij Plannen

De test 'Weer verbonden' faalde drie keer in CI (PR #40). Nagebouwd zonder `public/graaf-nl` (zoals in CI) en met
de graafverzoeken vastgehouden: na de klik meteen "Gestopt. Er is geen route gemaakt." Oorzaak: `laadManifest`
deelde één belofte en haalde het manifest op met het signal van de eerste aanvrager, het voorladen. `planNu`
roept `stopVooraf()` aan, dus het stoppen van het voorladen brak ook het plannen af, zolang het manifest nog
onderweg was (bij een trage verbinding ook voor gewone gebruikers). Nu haalt de gedeelde belofte zonder signal op
(de tijdslimiet van 15 s blijft) en wacht elke aanvrager met zijn eigen signal, net als `haalJson` in de
planner. Gecontroleerd: drie keer nagebouwd (nu "Even rekenen…"), unit 161, telefoon zonder NL-graaf groen,
desktop met NL-graaf groen.

## Open punten

- Kustgaten in de NL-graaf (Texel, Terschelling, Ameland): zie Testtochten; vraagt een nieuwe build (issue #36).

- Artifacts van GitHub Actions downloaden lukt hier niet (de proxy weigert de Azure-opslag); releases wel.
- Drie wekelijkse graaf-PR's voor Delft (#28, #34, #35) staan open. Vervallen als heel NL live gaat.

## Voor Oscar

- De release van de NL-graaf faalde met 403 omdat het GITHUB_TOKEN geen tag mag zetten op een commit met
  workflowwijzigingen die nog niet op main staan. Opgelost door op main te taggen; mocht het toch weer
  falen, kijk dan bij Settings → Actions → Workflow permissions.

- Branch `exp/falende-test-bewijs` verwijderen (de proxy laat mij dat niet doen; vastgelegd in
  docs/branches-archief.md).
- Om 16:52 UTC startte een push per ongeluk `fase0.yml`; binnen 30 s gestopt, geen downloads bij PDOK.

## Voor later

- De app zelf (`kern.js` `isVeer`) ziet `route=ferry` uit BRouter niet als veerpont; de test legt dat vast.
  Voor de planner opgelost in `koppeling.js`; voor de app een aparte keuze (raakt de score). Issue #37.
- Bij een lange eerste dag een later station voorstellen om te starten (tocht 1: Heerenveen). Issue #38.

- Korte gebruikersmeldingen per camping (vraagt een server, dus niet nu).
- Budget per tocht.
- Koppeling met boekingsplatforms.

## Online (2026-12-09)

- PR #40 samengevoegd (cf3b676) na groene `test`; deploy geslaagd (github-pages, cf3b676).
- Daarna een kleine PR met `public/graaf-nl/goedgekeurd.txt` = `nl20261209-r4`, zodat de deploy de graaf voor heel
  NL uit release `graaf-nl20261209-r4` in de site zet (`tools/graaf/haal_release.sh`, controle per blok met
  sha256). Begin van de tar nagekeken: `./actueel.json` bovenaan, zoals de app verwacht. Gaat de deploy mis, dan
  terugdraaien met een revert van die PR: de app valt zonder graaf-nl vanzelf terug op de regio en de tegels
  (in CI zo getest, want daar ontbreekt graaf-nl).
