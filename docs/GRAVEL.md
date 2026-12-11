# Gravelbiken in Paadjes: onderzoek

Onderzoek, 11 dec 2026. Vraag van Oscar: "En gravelbiken". Alleen onderzoek, geen code in de app. Bij elke
bewering staat of hij **gecontroleerd** is (gemeten, gelezen in de code, of gelezen in een bron) of een
**aanname**. Waar ik iets niet weet, staat dat er gewoon.

## 0. Kort

**Aanbeveling: ja, als aparte modus "Gravel", maar pas na ronde 2, Paadjes en de tochten, en in vier kleine
stappen.** De router en de graaf kunnen het aan met beperkte aanpassingen. Het lastigste is niet de techniek
maar de vraag *mag je hier fietsen?* In de meeste bossen staat dat niet in OpenStreetMap.

| | Stand | Hoe bekend |
| --- | --- | --- |
| Router kan een tweede kostenprofiel aan zonder de graaf opnieuw te bouwen | ja, als de tags in de graaf zitten | gecontroleerd (code) |
| De graaf heeft de tags die gravel nodig heeft (bicycle, tracktype, smoothness, fijne surface) | **nee**, ze worden er bij de bouw uit gehaald | gecontroleerd (code) |
| Die tags zijn wel beschikbaar bij de bouw (Geofabrik-extract in `graaf-nl.yml`) | ja | gecontroleerd (workflow) |
| OSM legt in bossen vast of je mag fietsen | wisselend: op de Utrechtse Heuvelrug vaak wel, op de Veluwe bijna nooit | gemeten (§3) |
| Er is in Nederland een open, landelijke bron "hier mag de fiets" | niet gevonden | gezocht, niets gevonden |
| komoot en Strava hebben een gravelmodus | ja; RideWithGPS toont alleen de ondergrond | gelezen (§5) |

Volgende stap die nu al kan zonder iets aan de app te veranderen: **stap 0, de meting in GitHub Actions** (§7).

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
| 0 | **Meten**: een kleine workflow (zoals `fase0.yml`) telt per provincie de lengte met `tracktype`, `smoothness`, fijne `surface`, `bicycle`, `mtb:scale`, en de lengte in `route=bicycle` en `route=mtb` | nee | kan nu |
| 1 | **Graaf verrijken**: de tags erbij, geen ander gedrag; de lus moet voor hardlopen exact gelijk blijven; blokgrootte meten | alleen de graafbestanden | na de drie lopende threads |
| 2 | **Proefmodus** achter een vlag (`?modus=gravel`, zoals `?router=`): gravelprofiel, toegang volgens de gekozen houding, rapport met "niet bevestigd", set `gravel-v1` in de lus | ja, achter een vlag | daarna |
| 3 | **Interface en tochten**: modus-keuze in Paadjes, teksten (`ux-copy`), Playwright-tests via de knoppen, bikepacking in de kampeerplanner | ja | als stap 2 goed scoort |

## 8. Open vragen voor Oscar

1. Toegang: houding A (streng), B (ruim) of C (midden, voorstel)?
2. Alleen gravel, of ook mountainbike (singletracks, MTB-routes met vignet)? Voorstel: eerst alleen gravel.
3. Is bikepacking (meerdaags met de kampeerplanner) het doel, of gaat het vooral om dagrondjes?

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
- Vlaanderen: [gravelnetwerk Noorderkempen (Sporza, 2026)](https://sporza.be/nl/2026/03/26/met-4-gloednieuwe-routes-zaterdag-opent-regio-noorderkempen-eigen-gravelnetwerk-en-daar-kun-jij-bij-zijn~1774541997739/)

Kanttekening bij de bronnen: de NTFU-toolkit, de Strava-hulppagina en de Wielerflits-pagina over de Achterhoekse
gravelafspraken kon ik vanuit de cloudomgeving niet openen. Wat erover in dit stuk staat, komt uit de zoekresultaten
(samenvattingen), niet uit de volledige tekst.
