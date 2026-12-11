# Gravelbiken in Paadjes: onderzoek

Onderzoek, 11 dec 2026. Vraag van Oscar: "En gravelbiken", daarna: "Zoek verder uit hoe we dit kunnen doen. Kijk
naar bestaande gravelroutes en gravelbikepackingroutes online." Ronde 2 van het onderzoek staat in §9 en heeft
§0, §2, §6 en §7 bijgesteld. Alleen onderzoek, geen code in de app. Bij elke
bewering staat of hij **gecontroleerd** is (gemeten, gelezen in de code, of gelezen in een bron) of een
**aanname**. Waar ik iets niet weet, staat dat er gewoon.

## 0. Kort

**Aanbeveling: ja, als aparte modus "Gravel", maar pas na ronde 2, Paadjes en de tochten, en in vier kleine
stappen.** De router en de graaf kunnen het aan met beperkte aanpassingen. Het lastigste is niet de techniek
maar de vraag *mag je hier fietsen?* In de meeste bossen staat dat niet in OpenStreetMap.

**Wat ronde 2 (§9) eraan toevoegt:** 30 bestaande gravelroutes nagemeten. Een goede Nederlandse gravelroute is maar
voor de helft onverhard; de rest is fietspad (25%) en rustige weg (27%). Op de Veluwe kiezen de makers duidelijk de
paden waar OSM `bicycle=yes/permissive` op heeft staan: 49% van hun onverharde meters, terwijl maar 7% van alle
tracks daar zo'n tag heeft. En sinds 2025 zetten NTFU, KWbN en komoot met Staatsbosbeheer en Natuurmonumenten
landelijk in OSM waar fietsen in de natuur mag. Voor Paadjes betekent dat: **een bevestigde fietstag belonen,
geen tag licht bestraffen en tonen, en de graaf elke week verversen zodat die landelijke data vanzelf binnenkomt.**
Als meetlat: deze 30 routes plus de komoot-bikepackingroutes als referentieset, zoals de routegids voor wandelen.

| | Stand | Hoe bekend |
| --- | --- | --- |
| Router kan een tweede kostenprofiel aan zonder de graaf opnieuw te bouwen | ja, als de tags in de graaf zitten | gecontroleerd (code) |
| De graaf heeft de tags die gravel nodig heeft (bicycle, tracktype, smoothness, fijne surface) | **nee**, ze worden er bij de bouw uit gehaald | gecontroleerd (code) |
| Die tags zijn wel beschikbaar bij de bouw (Geofabrik-extract in `graaf-nl.yml`) | ja | gecontroleerd (workflow) |
| OSM legt in bossen vast of je mag fietsen | wisselend: op de Utrechtse Heuvelrug vaak wel, op de Veluwe bijna nooit | gemeten (§3) |
| Er is in Nederland een open, landelijke bron "hier mag de fiets" | niet gevonden | gezocht, niets gevonden |
| komoot en Strava hebben een gravelmodus | ja; RideWithGPS toont alleen de ondergrond | gelezen (§5) |
| Bestaande NL-gravelroutes zijn ongeveer half onverhard | ja: 48% (30 routes, mediaan 65 km) | gemeten (§9) |
| Er komt landelijke toegangsdata in OSM (NTFU, KWbN, komoot, Track Landscapes) | ja, gestart in 2025; hoe ver ze zijn weet ik niet | gelezen (NTFU-toolkit, komoot-nieuwsbericht) |
| Er zijn bewegwijzerde gravelroutes in NL | ja, 22 bij mtbroutes.nl, vooral Zuid-Limburg | geteld in de Gravel Gorilla-catalogus |

Volgende stappen die nu al kunnen zonder iets aan de app te veranderen: **stap 0, de meting in GitHub Actions**, en
**de referentieset `gravel-ref-v1`** (§7).

## 1. Wat gravelrijders willen

Grotendeels **aanname** op basis van hoe gravelroutes in de bronnen beschreven worden (komoot, Gravel Code,
NTFU) en hoe de gravelprofielen van andere routers werken. Het is nog niet aan echte rijders gevraagd.

- **Afstand en tempo**: rondjes van 40 tot 120 km, 15 tot 25 km/u. Dat is drie tot vijf keer een hardlooprondje.
- **Ondergrond**: liefst vaste zand- en grindwegen, schelpenpaden en bospaden met een harde ondergrond
  (in OSM `tracktype=grade2/grade3`, `surface=compacted/fine_gravel/gravel`). Stukken asfalt ertussen zijn
  prima als het een fietspad of een rustige weg is. Mul zand, natte graspaden, smalle singletracks en
  traptreden zijn vervelend of onmogelijk. Klinkers en kasseien liever niet.
- **Mag het?**: legaal rijden; de NTFU heeft daar een landelijke gedragscode voor (Gravel Code).
- **Rust**: weinig auto's. Anders dan bij hardlopen is een asfalt fietspad geen straf maar een prima verbinding.
- **Onderweg**: koffie, water, een station met fietsmogelijkheid. Bikepacking (meerdaags met tent) sluit aan
  op de kampeerplanner.

Het verschil met hardlopen per wegsoort, met de kosten zoals ze nu in `public/kern.js` (`kostenfactor`) staan
(**gecontroleerd**) en een eerste voorstel voor gravel (**aanname**, af te stellen met de lus uit §6):

| Wegsoort | Hardlopen nu | Gravel (voorstel) |
| --- | --- | --- |
| Vaste zandweg, grind, schelpen (`grade2/3`, compacted, fine_gravel) | 1,0 tot 1,1 | **1,0** |
| Toegang: onverhard met `bicycle=yes/permissive/designated` / zonder tag | n.v.t. | ×0,9 / ×1,3 (§2, §9) |
| Bospad of track zonder details | 1,0 tot 1,3 | 1,3 |
| Mul zand, gras, `grade4/5`, `smoothness=bad` of slechter | 1,0 | 2,5 tot 4 |
| Smal paadje (`highway=path`) | 1,0 (trail) | 2,5; verboden als `bicycle=no` |
| Singletrack (`mtb:scale` 1 of hoger) | n.v.t. | 4 of uitsluiten (aan/uit) |
| Asfalt fietspad (`cycleway`) | 4 | **1,3** |
| Rustige weg (`unclassified`, `residential`) | 4 | 1,6 |
| `tertiary` / `secondary` / `primary` | 4 / 6 / 8 | 3 / 6 / 10 |
| Voetpad (`footway`, `pedestrian`) | 2,5 | verboden tenzij `bicycle=yes/designated` |
| Ruiterpad (`bridleway`) | 1,3 | verboden tenzij `bicycle=yes/designated` |
| Trap (`steps`) | 2,5 | verboden |

## 2. Toegang: het echte probleem

**Gecontroleerd (bronnen, zie onderaan)**:

- Er is in Nederland geen algemene regel dat je op onverharde paden mag fietsen; de beheerder bepaalt het per
  terrein, met borden. Gebruikers op komoot melden dat Natuurmonumenten op de Veluwezoom maar een paar onverharde
  verbindingen voor fietsers openstelt, en dat in een bos bij Hilversum alleen de hoofdlaan mag en alle zijpaden
  niet. Een komoot-tip over de Veluwe zegt dat delen van het Staatsbosbeheer-bos niet open zijn voor fietsers.
  (Dit zijn gebruikerstips, geen beleidsteksten.)
- De NTFU schrijft in een toolkit voor terreinbeheerders (2025) dat gravelrijders met GPX-bestanden uit allerlei
  bronnen navigeren en daardoor **zonder het te weten paden gebruiken waar fietsen niet mag**. De Gravel Code
  (NTFU) zegt hetzelfde: lang niet elk onverhard pad is open, ook al zegt je GPS iets anders.
- Staatsbosbeheer ziet mountainbiken als "plusvoorziening" naast de basisopenstelling (wandelen, fietsen) die de
  SNL-subsidie dekt. Sommige MTB-routes vragen een MTB-vignet (bijvoorbeeld Austerlitz). Op die pagina staat ook
  een tijdelijke beperking vanwege de wolf (vanaf 1 aug 2025, gebieden tussen A12 en A28).
- Een officieel bewegwijzerd gravelnetwerk heb ik in Nederland niet gevonden. In Vlaanderen zijn er sinds 2026
  twee (Noorderkempen, Zuiderkempen). In Nederland zijn er particuliere routeplatforms (Gravelrides.cc) en de
  routes achter de Gravel Code.

- **Landelijk project (gecontroleerd, NTFU-toolkit en komoot-nieuwsbericht)**: in 2025 zijn de NTFU, de KWbN en
  komoot een onderzoek gestart naar waar fietsen in de natuur wel en niet mag. Track Landscapes voert het uit en
  zet de uitkomst in OpenStreetMap; Staatsbosbeheer en Natuurmonumenten leveren data aan. De toolkit raadt
  beheerders aan om elk jaar te controleren of de toegangsregels in OSM kloppen. Hoe ver het project is, en welke
  gebieden al klaar zijn, heb ik niet gevonden. **Aanname**: de hoge dekking op de Utrechtse Heuvelrug (§3) kan
  daar al een gevolg van zijn.
- **Tijd en seizoen (gecontroleerd, komoot)**: komoot meldt op de Veluwe Divide stukken die alleen open zijn van
  zonsopkomst tot zonsondergang, en een stuk waar je moet afstappen. Een komoot-tip meldt dat een pad bij
  Kootwijkerveen sinds de zomer van 2025 dicht is voor fietsers (reptielen). In OSM heet zoiets
  `access:conditional` / `bicycle:conditional`. De graaf leest dat nu niet.

**Gemeten**: hoe vaak OSM vastlegt of de fiets mag, zie §3. Kort: op de Utrechtse Heuvelrug heeft 62% van de
tracks `bicycle=no`, op de Veluwe 3%. Dat zegt niet dat op de Veluwe meer mag. **Aanname**: de Veluwe is daar
gewoon minder gekarteerd; de bronnen hierboven wijzen op veel verboden paden.

**Gevolg**: "geen bicycle-tag" betekent niet "fietsen mag". Een router die alles neemt behalve `bicycle=no`
(waarschijnlijk wat de meeste apps doen, **aanname**) stuurt mensen over verboden paden. Een router die alleen
`bicycle=yes` neemt, laat op de Veluwe 90% van de tracks liggen. Drie mogelijke houdingen:

| Houding | Wat de router doet | Gevolg |
| --- | --- | --- |
| A. Streng | onverhard alleen met `bicycle=yes/designated/permissive` of op een fiets- of MTB-route | veilig en eerlijk, maar weinig gravel in slecht gekarteerde gebieden |
| B. Ruim | alles behalve `bicycle=no` | veel gravel, maar soms verboden paden |
| **C. Midden (voorstel)** | leeg telt als "niet bevestigd": mag, maar duurder (×1,5), en het rapport toont die meters apart, zoals nu de twijfel over de ondergrond | eerlijk over wat we niet weten, en de rijder kiest |

Houding C past bij wat Paadjes al doet bij de toegangskaart (afgesloten paden mogen mee, maar 30% duurder, met
een melding) en bij de twijfelvlag voor de ondergrond. De keuze tussen A, B en C is aan Oscar.

**Na ronde 2 (§9)** wordt het voorstel scherper: C met een bonus. Onverhard met `bicycle=yes/permissive/designated`
krijgt ×0,9, zonder tag ×1,3 en een regel "fietsen niet bevestigd" in het rapport, `bicycle=no` blijft dicht. Dat is
precies wat de makers op de Veluwe doen: ze zoeken de bevestigde paden op. Waar OSM dun is (Salland, 91% zonder
tag), rijden ze gewoon over paden zonder tag; die mogen dus niet verboden zijn, anders vindt de router daar niets.

## 3. Wat er in de graaf zit

**Gecontroleerd in de code:**

- `tools/graaf/bron_pbf.py` haalt uit het Geofabrik-extract alleen `highway, surface, access, foot, service,
  bridge, tunnel, layer, area, natural` (veerponten ook `bicycle`). Geen `bicycle`, `tracktype`, `smoothness`,
  `mtb:scale`, `width`.
- `tools/graaf/osmtags.mjs` brengt dat terug tot wat de kaarttegels kennen: `surface` alleen `paved` of `unpaved`,
  `access` alleen `no`. Dat is bewust, zodat het oordeel van de graaf gelijk is aan dat van de app.
- De graafblokken (NPG1, `schrijf.mjs`) bewaren per wegstuk een index in een lijst tagteksten, plus klasse, vlaggen
  en hoogte op en af (AHN). `public/blokgraaf.js` rekent de kosten **in de browser** uit (`K.kostenfactor(eind,
  tags, trail)`). Een gravelprofiel kan dus zonder nieuwe graaf, zodra de tags erin staan.
- De graaf voor heel Nederland komt uit het Geofabrik-extract (`.github/workflows/graaf-nl.yml`), dus bij de bouw
  zijn alle ruwe tags beschikbaar.
- De BGT onderscheidt gesloten, open, half verhard en onverhard. Een zandpad en een grindpad zijn in de BGT allebei
  "onverhard" (**aanname** op basis van de waarden die `bgtKlasse` kent; niet per pad nagekeken). Voor zand
  tegenover grind blijft OSM dus de bron.
- De hoogte (AHN, op en af per wegstuk) zit al in de graaf. Handig voor gravel (heuvels op de Veluwe en de
  Heuvelrug, in Limburg).

**Gemeten** in de OpenFreeMap-tegels (zoom 14, OSM-stand van de tegels op 11 dec 2026), met
`tools/gravel/meet_tegels.mjs`; ruwe uitkomst in `docs/gravel/meting-tegels.ndjson`. Overpass en Geofabrik
waren vanuit de cloudomgeving niet bereikbaar, daarom de tegels. Percentages zijn van de lengte.

| Gebied | Soort | km | bicycle=no | bicycle=ja | geen bicycle-tag | surface bekend | mtb_scale |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Veluwe (Deelen–Hoenderloo) | track | 624 | 3% | 7% | **90%** | 38% | 0% |
| | path | 202 | 31% | 8% | 61% | 43% | 1% |
| Utrechtse Heuvelrug | track | 285 | **62%** | 8% | 30% | 54% | 0% |
| | path | 388 | 62% | 12% | 26% | 67% | 7% |
| | bridleway | 46 | 90% | 0% | 10% | 82% | 0% |
| Kampina–Oisterwijk | track | 232 | 2% | 8% | 90% | 66% | 0% |
| | path | 223 | 31% | 3% | 67% | 79% | 0% |
| Drents-Friese Wold | track | 285 | 1% | 3% | 96% | 58% | 0% |
| | path | 254 | 7% | 13% | 80% | 30% | 5% |
| Achterhoek (Lochem–Ruurlo) | track | 238 | 13% | 21% | 66% | 68% | 0% |
| | path | 162 | 21% | 31% | 48% | 53% | 6% |
| Groene Hart (polder) | track | 168 | 2% | 0% | 98% | 48% | 0% |
| | cycleway | 189 | 0% | 1% | 99% | 83% | 0% |

Wat dit zegt (**gecontroleerd**, uit de tabel): de tegels hebben `bicycle`, `foot`, `horse` en `mtb_scale` wel,
maar de bicycle-tag ontbreekt op 66 tot 98% van de tracks. Het verschil tussen gebieden is groot: waar
vrijwilligers de borden hebben ingetekend (Heuvelrug) is het bruikbaar, elders niet.

**Niet gemeten**: `tracktype`, `smoothness` en de fijne `surface` (gravel, sand, compacted). Die staan niet in de
tegels, en het extract was hier niet te downloaden. Dat is stap 0.

## 4. Wat de router nodig heeft

1. **Tags in de graaf** (bouw): `bicycle`, `tracktype`, `smoothness`, `mtb:scale`, de ruwe `surface` naast de
   versimpelde (bijvoorbeeld als `surface_osm`, zodat het oordeel tegenover de app gelijk blijft), en
   `oneway:bicycle`. Liefst ook lidmaatschap van fietsroutes (`route=bicycle`, LF en knooppunten) en
   MTB-routes (`route=mtb`); dat vraagt relaties lezen in `bron_pbf.py`, wat nu nog niet gebeurt.
   **Aanname**: meer verschillende tagcombinaties maken de blokken groter; hoeveel is in stap 1 te meten
   (de lijst per blok heeft ruimte tot 65.535 combinaties, Uint16).
2. **Een gravelprofiel** naast hardlopen en trail: een eigen functie (bijvoorbeeld `kostenfactorGravel`) zodat
   hardlopen aantoonbaar gelijk blijft. Tabel in §1, toegang volgens houding C uit §2.
3. **Grotere afstanden**: rondjes van 40 tot 120 km betekenen een veel grotere zoekruimte en meer blokken laden.
   **Aanname**: dat gaat goed met de blokgraaf, maar het moet gemeten worden met
   `tools/onverhard/benchmark_snelheid.mjs` (5× koud, 5× warm).
4. **Tempo en tijd**: 20 km/u in plaats van een looptempo; hoogtemeters wegen zwaarder mee in de tijd.
5. **Buiten de graaf**: nu valt A naar B terug op BRouter. BRouter heeft gravelprofielen uit de community (gelezen in
   forumdraden, niet zelf getest). Oscar wil juist minder BRouter, dus gravel liefst alleen binnen de graaf.

## 5. Hoe anderen het doen

**Gecontroleerd** (artikelen en hulppagina's, zie bronnen). Hoe zwaar elk merk de ondergrond weegt, staat
nergens; dat weet ik niet.

| App | Gravel | Toegang |
| --- | --- | --- |
| komoot | sport "Gravel" verandert de routering; scoort elke meter op OSM-ondergrond en -wegklasse; kant-en-klare Gravel Routes (2024) op basis van populaire trajecten; Trail View-foto's; ondergrond per route; per route een ondergrond vermijden | noemt "safe and responsible tracks", hoe ze dat bepalen staat er niet |
| Strava | sporttype gravel; voorgestelde routes met filter verhard, onverhard of maakt niet uit; op basis van wat anderen rijden (heatmap); abonnement | niets gevonden |
| Ride with GPS | toont verhard, onverhard of onbekend; een gravelvoorkeur bij het plannen niet gevonden | niets gevonden |

Waar Paadjes anders kan zijn (**aanname**, maar volgt uit wat er al staat): de ondergrond wordt gecontroleerd tegen
de BGT (komoot en Strava leunen op OSM en populariteit), eerlijk tonen wat we niet weten over toegang, hoogte uit
AHN, geen tracking en geen abonnement, en de koppeling met de kampeerplanner voor bikepacking.

## 6. Gevolgen voor de routekwaliteitslus (PR 43) en de tochten

- **Gidsscore**: die is gemaakt voor wandelen (dag 15–22 km, natuur 35, onverhard 20). Gravel heeft een eigen
  variant nodig: daglengte 40–120 km (bikepacking 60–100 km), meters "fietsen niet bevestigd" en "verboden" als
  harde fout, meters mul zand en singletrack, drukke wegen. **Aanname**: de rest van de lus (verkenner, ratel, trend,
  promoveren) kan zo mee met een extra modus.
- **Eigen set**: de startpunten uit `natura2000-v1` zijn bruikbaar, de afstanden niet. Voorstel `gravel-v1`, met
  bewust gebieden waar OSM goed (Heuvelrug) en slecht (Veluwe) is gekarteerd.
- **Referentie, zoals de routegids bij wandelen (§9)**: de 30 nagemeten routes plus de komoot-bikepackingroutes als
  `gravel-ref-v1`. Per route laat de lus Paadjes rekenen tussen dezelfde start en een paar tussenpunten, en
  vergelijkt: aandeel onverhard, fietspad, rustige weg, drukke weg, bevestigde toegang, en hoeveel van de lijn
  samenvalt. Doel: in de buurt van de makers (onverhard 40–70%, drukke weg < 7%, `bicycle=no` 0%), niet "zo veel
  mogelijk onverhard". De GPX-bestanden blijven buiten de repo (auteursrecht); de lus haalt ze op of krijgt ze als
  release-bijlage voor eigen gebruik, als de makers dat goed vinden.
- **Ratel per modus**: een verbetering voor gravel mag hardlopen niet raken, en andersom. Dat is ook de reden voor
  een aparte kostenfunctie.
- **CI-tijd**: een extra modus in de lus kost meer minuten per PR (**aanname**: ruwweg evenveel als de huidige ~4 min).
- **Kant-en-klare tochten**: die zijn voor wandelen en blijven zo. Bikepacking-tochten (2–3 dagen) zijn een logische
  uitbreiding, maar in veel nationale parken mag de fiets alleen op fietspaden (**aanname**, volgt uit §2). Dan
  worden het tochten *langs en tussen* de parken in plaats van erdoorheen.
- **Paadjes**: de modus-keuze hoort in het werk aan de interface (`docs/paadjes/WORKFLOW.md`), dus na Paadjes.

## 7. Plan in stappen

| Stap | Wat | Raakt de app? | Wanneer |
| --- | --- | --- | --- |
| 0 | **Meten**: een kleine workflow (zoals `fase0.yml`) telt per provincie de lengte met `tracktype`, `smoothness`, fijne `surface`, `bicycle`, `bicycle:conditional`, `mtb:scale`, en de lengte in `route=bicycle` en `route=mtb`; dezelfde run meet de 30 referentieroutes op de ruwe tags | nee | kan nu |
| 0b | **Referentieset `gravel-ref-v1`**: de 30 routes (en meer uit `docs/gravel/routes.md`) als vaste meetlat; makers vragen of we hun GPX mogen gebruiken | nee | kan nu |
| 1 | **Graaf verrijken**: de tags erbij, geen ander gedrag; de lus moet voor hardlopen exact gelijk blijven; blokgrootte meten | alleen de graafbestanden | na de drie lopende threads |
| 2 | **Proefmodus** achter een vlag (`?modus=gravel`, zoals `?router=`): gravelprofiel, toegang volgens de gekozen houding, rapport met "niet bevestigd", set `gravel-v1` in de lus | ja, achter een vlag | daarna |
| 3 | **Interface en tochten**: modus-keuze in Paadjes, teksten (`ux-copy`), Playwright-tests via de knoppen, bikepacking in de kampeerplanner | ja | als stap 2 goed scoort |

## 8. Open vragen voor Oscar

1. Toegang: houding A (streng), B (ruim) of C (midden met bonus voor bevestigde paden, voorstel na §9)?
2. Alleen gravel, of ook mountainbike (singletracks, MTB-routes met vignet)? Voorstel: eerst alleen gravel.
3. Is bikepacking (meerdaags met de kampeerplanner) het doel, of gaat het vooral om dagrondjes?
4. Mogen we de makers van de 30 routes (Stoopendaal, KokkieBikes, Cycling Destination) vragen of hun GPX in de
   referentieset mag? Dat is een bericht naar buiten, dus alleen als Oscar dat wil.

## 9. Ronde 2: bestaande gravel- en bikepackingroutes nagemeten

Gedaan op 11 dec 2026 (avond). Welke routes en waar ze staan: `docs/gravel/routes.md`. Meetscript:
`tools/gravel/meet_routes.mjs` (elke 25 m een punt, gekoppeld aan de dichtstbijzijnde weg in de OpenFreeMap-tegels
binnen 15 m); uitkomst: `docs/gravel/meting-routes.ndjson`, samenvatting met `tools/gravel/vat_routes.cjs`.

### 9.1 Dagroutes (30 GPX-routes, gemeten)

| Bron | Routes | km (mediaan) | Onverhard | Fietspad | Rustige weg | Tertiary en drukker | Smal pad | `mtb_scale` |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Veluwe (Stoopendaal) | 7 | 64 | 65% | 24% | 9% | 3% | 5% | 1,5% |
| Salland (KokkieBikes) | 12 | 67 | 42% | 15% | 39% | 7% | 4% | 0,6% |
| Heel NL (Cycling Destination) | 11 | 64 | 45% | 36% | 25% | 7% | 6% | 0,8% |
| **Alle 30** | 30 | 65 | **48%** | **25%** | **27%** | **6%** | 5% | 0,9% |

Toegang op de onverharde meters van die routes:

| Bron | `bicycle=yes/permissive/designated` | geen bicycle-tag | `bicycle=no` (hele route) |
| --- | ---: | ---: | ---: |
| Veluwe | **49%** | 47% | 2,9% |
| Salland | 8% | 91% | 0,6% |
| Heel NL | 19% | 80% | 0,6% |
| Alle 30 | 24% | 74% | 1,1% |

Wat dit zegt (**gecontroleerd**, uit de meting; de duiding is **aanname** waar het zo staat):

- **Half onverhard is normaal.** Gravelroutes van makers zijn niet "zo veel mogelijk onverhard": ze verbinden mooie
  onverharde stukken met fietspaden en rustige wegen. De NTFU noemt het padenprofiel "hybride" en ritten van 40 tot
  80 km (toolkit, gelezen). Een gravelprofiel moet fietspaden en rustige wegen dus goedkoop houden (§1: 1,3 en 1,6)
  en de lus moet sturen op een bandbreedte, niet op een maximum.
- **Op de Veluwe kiezen makers de bevestigde paden.** In het Veluwe-gebied uit §3 heeft 7% van de tracks een
  fietstag die het toestaat; in de Veluwe-routes is dat 49% van de onverharde meters. Dat is zeven keer zoveel als
  toeval. **Aanname**: de makers weten waar het mag (Kroondomein, Natuurmonumenten-verbindingen) en dat staat daar
  vaak al in OSM. Een bonus voor bevestigde paden doet hetzelfde.
- **Elders rijden makers over paden zonder tag.** In Salland heeft 91% van de onverharde meters geen bicycle-tag.
  Een strenge router (houding A) zou daar bijna niets vinden.
- **`bicycle=no` komt weinig voor (1,1%)**, maar is niet nul; Ermelo komt op 9,9%. **Aanname**: een deel is een
  meetfout (het punt hangt aan een voetpad naast het fietspad), een deel een verboden stuk of een tag die na het
  maken van de route is veranderd. Niet per stuk nagekeken.
- **Singletracks zijn zeldzaam** (`mtb_scale` op 0,9%, smalle paden 5%). Gravel is geen mountainbiken, zegt de
  NTFU ook.

### 9.2 Bikepacking (komoot, gelezen via de komoot-koppeling)

| Route | km | Hoogtemeters | Onverhard + verdicht | Asfalt + verhard | Fietspad | Wat komoot meldt |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| Veluwe Divide (Arnhem–Zwolle) | 191 | 832 | 54% + 20% | 16% + 9% | 18% | stukken alleen open van zonsopkomst tot zonsondergang, één keer afstappen, veel zand ("sandy hike-a-bike") |
| Brown Divide (Naarden–Zwolle) | 303 | 1.215 | 41% + 24% | 23% + 10% | 21% | natuurgebieden, één keer afstappen |
| Evergreens Kroondomein (Gravel Code-route) | 62 | 300 | 44% + 22% | 32% + 1% | 17% | vijf stukken "restricted", ook op deze route die als legaal wordt aangeboden |

- **Bikepacking is ruiger dan een dagrit**: meer onverhard (65–75%) en meer zand. Rijders accepteren dat op een
  meerdaagse tocht met brede banden (fietsvoeter.nl en gravelmtb.nl raden 45–50 mm aan voor Veluwe en Drenthe,
  gelezen in zoekresultaten). **Aanname**: de bikepacking-variant van het profiel kan zand iets minder bestraffen dan
  de dagrit-variant.
- **Bekende meerdaagse routes** (gelezen in zoekresultaten, niet gemeten): Green Divide (Veluwe, ±300 km, drie
  dagen), Veluwe Traverse (±220 km, drie dagen; let op: de onverharde paden door het park alleen met een
  toegangskaartje), Hunebed Gravel Highway (Drenthe, 177 km, twee dagen), Limburg Divide (Nijmegen–Maastricht, ±200 km)
  en de Gravel4daagse vanuit Appelscha (vier keer 100 km). Overnachten: kleine campings en boerencampings; wildkamperen
  mag niet. Dat sluit aan op de kampeerplanner.
- **"Restricted" bij komoot betekent niet altijd verboden.** Ook de Gravel Code-route van Gijs Bruinsma heeft vijf
  stukken met die melding. **Aanname**: het gaat om openingstijden of seizoensregels (zoals in Kroondomein). Paadjes
  moet `bicycle:conditional` en `access:conditional` dus kunnen lezen en tonen, niet blind verbieden.

### 9.3 Officiële routes en netwerken

- **22 bewegwijzerde gravelroutes** bij mtbroutes.nl, vooral in Zuid-Limburg (mediaan 31 km, ±60% onverhard), geteld
  in de catalogus van Gravel Gorilla. Daarnaast 83 GPX-routes van clubs en makers in dezelfde catalogus (mediaan
  62 km, ±61% onverhard). De catalogus zelf mag niet overgenomen worden; alleen de tellingen staan hier.
- In Vlaanderen zijn er sinds 2026 twee bewegwijzerde gravelnetwerken (Noorderkempen, Zuiderkempen); een landelijk
  Nederlands netwerk heb ik niet gevonden. De NTFU-toolkit noemt het "beperkte aanbod van formele routes" een
  knelpunt en stelt een groene markering voor, in de lijn van de MTB-bebording.

### 9.4 Wat dit verandert aan het plan

1. **Kostenprofiel**: fietspad en rustige weg goedkoop, bevestigd onverhard ×0,9, onverhard zonder tag ×1,3,
   `bicycle=no` dicht, `bicycle:conditional` lezen en tonen (§1, §2).
2. **Meetlat**: `gravel-ref-v1` uit deze routes (§6). Streefbeeld: onverhard 40–70%, drukke weg onder 7%,
   `bicycle=no` 0%, en zo veel mogelijk bevestigde toegang.
3. **Graaf**: naast de tags uit §4 ook `bicycle:conditional` en `access:conditional`, en lidmaatschap van
   `route=mtb` (de bewegwijzerde gravelroutes in Limburg hangen waarschijnlijk aan MTB-routenetwerken; **aanname**,
   te controleren in stap 0).
4. **Wekelijkse graafbouw is een voordeel**: wat het landelijke toegangsproject in OSM zet, zit een week later in
   Paadjes. Bij komoot en Strava gebeurt dat ook, maar Paadjes kan het zichtbaar maken ("bevestigd" tegenover
   "niet bevestigd").
5. **Bikepacking** past op de kampeerplanner, met een eigen daglengte (60–120 km) en wat meer ruimte voor zand.

## Bronnen

- komoot: [Gravel Routes (newsroom, 2024)](https://newsroom.komoot.com/238511-komoot-launches-gravel-routes-for-ready-made-off-road-adventures-worldwide),
  [routing uitgelegd](https://www.komoot.com/adventure-hub/7whv02BZHhPnx4CDjWfkN/why-am-i-hiking-on-a-road-and-other-routing-mysteries-solved),
  [MTB-routering per sport](https://www.komoot.com/adventure-hub/7DCwJ4h18jzLXJVM4WLVdR/six-insiders-tricks-for-planning-your-perfect-mtb-route-on-komoot),
  [Trail View (Cycling Weekly)](https://cyclingweekly.com/fitness/ever-wished-there-was-something-like-google-street-view-for-gravel-trails-komoot-launches-trail-view-to-help-riders-see-whats-rideable),
  [GearJunkie over ondergrond vermijden](https://gearjunkie.com/technology/apps/komoot-app-route-planning-sharing)
- Strava: [Suggested Routes (support)](https://support.strava.com/hc/en-us/articles/360039136692-Suggested-Routes),
  [trailroutes voor gravel (Cycling Weekly)](https://cyclingweekly.com/products/strava-expands-gravel-riding-support-with-trail-route-recommendations)
- Ride with GPS: [ondergrondtypes (The Radavist)](https://theradavist.com/ride-with-gps-introduces-road-surface-types-know-before-you-go)
- Toegang NL: [NTFU-toolkit voor terreinbeheerders (2025)](https://stakeholders.ntfu.nl/api/download/74dc8cd7-b3d1-f011-b201-005056a6b14d/modules/19),
  [Gravel Code](https://gravelcode.nl), [Staatsbosbeheer, MTB-route Austerlitz](https://www.staatsbosbeheer.nl/uit-in-de-natuur/mountainbikeroute-austerlitz),
  [komoot-tip Velperweg](https://www.komoot.com/highlight/2725013), [komoot-tip bos Hilversum](https://www.komoot.com/highlight/5406147),
  [OSM-forum: MTB-gebruik in Nederland](https://community.openstreetmap.org/t/mtb-gebruik-in-nederland/146435)
- Ronde 2: [NTFU-toolkit "Samen werken aan toekomstbestendig gravelbiken" (volledig gelezen)](https://stakeholders.ntfu.nl/api/download/74dc8cd7-b3d1-f011-b201-005056a6b14d/modules/19),
  [komoot: onderzoek NTFU, KWbN en komoot](https://newsroom.komoot.com/247796-fietsers-en-wandelaars-beter-geinformeerd-dankzij-onderzoek-ntfu-kwbn-en-komoot),
  [komoot-tip Kootwijkerveen](https://www.komoot.com/highlight/3229405),
  [Gravel Gorilla, catalogus](https://gravelgorilla.nl/tools/gravelroutes/), [Stoopendaal, Veluwe](https://www.stoopendaal.nl/gravelroads-veluwe/),
  [KokkieBikes, Salland](https://kokkiebikes.nl/fietsroutes/gravel/), [Cycling Destination](https://cyclingdestination.cc/verhalen/nederland/gravelroutes-winter-nederland),
  [fietsvoeter.nl, bikepacking NL](https://www.fietsvoeter.nl/blog/gravel-bikepacking-nederland/), [gravelmtb.nl](https://gravelmtb.nl/beste-gravelroutes-nederland/),
  [Veluwe Divide (komoot)](https://www.komoot.com/tour/305475818), [Brown Divide (komoot)](https://www.komoot.com/tour/450581667),
  [Evergreens Kroondomein (komoot)](https://www.komoot.com/tour/1021629404)
- Vlaanderen: [gravelnetwerk Noorderkempen (Sporza, 2026)](https://sporza.be/nl/2026/03/26/met-4-gloednieuwe-routes-zaterdag-opent-regio-noorderkempen-eigen-gravelnetwerk-en-daar-kun-jij-bij-zijn~1774541997739/)

Kanttekening bij de bronnen: de NTFU-toolkit is in ronde 2 volledig gelezen. De Strava-hulppagina, gravelcode.nl
en de Wielerflits-pagina over de Achterhoekse gravelafspraken kon ik niet openen (Wielerflits gaf een
robotcontrole, gravelcode.nl staat niet in de netwerkinstellingen). Wat erover in dit stuk staat, komt uit de
zoekresultaten (samenvattingen), niet uit de volledige tekst.
