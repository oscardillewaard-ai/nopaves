# OpenCycleMap, OpenWalkMap en bewegwijzerde routes: wat heeft Paadjes eraan?

Onderzoek, december 2026. Alleen documentatie; er verandert niets aan de app of de router.

## Kort advies

1. **OpenCycleMap niet gebruiken.** Het is een kaartstijl van Thunderforest bovenop OpenStreetMap. Paadjes heeft al een
   eigen kaart (OpenFreeMap-vectortegels in de huisstijl Veldboek) en al dezelfde OSM-data in de router. Wat
   OpenCycleMap extra laat zien (hoogtelijnen, fietsroutes) is in Nederland weinig waard en kost een API-sleutel,
   een quotum en een tweede kaartstijl die met de huisstijl botst.
2. **OpenWalkMap valt af.** Ik kon geen actief project onder die naam vinden (zie "Gecontroleerd"). Waarschijnlijk
   wordt een van de wandelkaarten bedoeld die de OSM-wiki noemt, zoals Waymarked Trails of OpenHikingMap.
3. **Het echte goud zit in de bewegwijzerde wandelroutes zelf**, niet in een kaart ervan. En die zitten al in de
   OpenFreeMap-tegels die Paadjes laadt: per wegstuk staat erbij of het in een lokale (`lwn`), regionale (`rwn`) of
   landelijke (`nwn`) wandelroute ligt, met naam en nummer. Dat is gratis, zonder nieuwe bron, en past in de
   huisstijl. Waymarked Trails laat precies die data zien, maar als losse kaart heb je die niet nodig.

Voorstel voor vervolg (elk apart werk, na de lopende rondes van de routekwaliteitslus):

- **A. Kaartlaag "bewegwijzerde routes"** (klein, alleen interface): een dunne stippellijn of rand langs wegstukken
  met een wandelroute, aan/uit in de kaartinstellingen. Bron: `transportation_name` in de tegels die er al zijn.
- **B. Meten vóór gebruik in de router**: hoeveel van de onverharde stukken in de graaf ligt in een wandelroute, per
  regio. Pas als dat zinnig is: het routenetwerk als *kenmerk* in de graaf zetten (`bron_pbf.py` leest nu geen
  relaties). Of het een bonus in de kosten wordt, beslist de routekwaliteitslus met zijn eigen meetlat; dit
  onderzoek raakt geen gewichten aan.
- **C. Informatie bij een route**: "deze route volgt 3,2 km het Groene Hartpad" of "LAW 6, etappe 7". Nuttig voor
  de kant-en-klare tochten en de kampeerplanner, want bewegwijzering helpt onderweg.

## Meting B: wat leveren bewegwijzerde routes op? (12 dec 2026)

Script: `tools/onverhard/meet_wandelroutes.mjs` (alleen meten, raakt de router niet). Per gebied 5×5 tegels op zoom 14
(ongeveer 12 × 12 km). Wegen en ondergrond zoals de app ze uit de tegels leest (`osmKlasse`); routes uit
`transportation_name`. Elke 5 m routelijn telt bij de dichtstbijzijnde weg binnen 3 m. Alle routemeters vonden een
weg, dus het koppelen werkt.

| Gebied | km weg | waarvan zacht | km wandelroute | route is zacht | zacht pad in een route |
|---|---:|---:|---:|---:|---:|
| Veluwe (Hoog Soeren) | 429 | 73% | 14 | 21% | 1% |
| Utrechtse Heuvelrug | 934 | 48% | 36 | 26% | 2% |
| Drenthe (Dwingelderveld) | 386 | 59% | 43 | 53% | 10% |
| Kennemerduinen | 932 | 25% | 42 | 17% | 3% |
| Brabant (Loonse en Drunense Duinen) | 600 | 55% | 24 | 29% | 2% |
| Delft en Midden-Delfland | 1583 | 12% | 14 | 31% | 2% |

"Zacht" is onverhard plus half verhard. "Route is zacht": welk deel van de wandelroutemeters onverhard is.
"Zacht pad in een route": welk deel van alle zachte meters in een wandelroute ligt.

**Wat dit zegt (gecontroleerd):**

- In de tegels liggen wandelroutes **vaker op verhard dan op onverhard**: 17 tot 53% zacht, terwijl het gebied zelf
  vaak meer zacht pad heeft (Veluwe: route 21% zacht, gebied 73%). Ook de lange-afstandspaden: de Koninklijke Weg
  in het Veluwe-vak is maar 4% zacht.
- Een bonus voor "ligt in een wandelroute" zou de router dus **naar verhard** kunnen trekken. Alleen als bonus
  *binnen* de zachte klassen (onverhard of half verhard en in een route) is het veilig.

**Waarom de dekking een ondergrens is (sterk vermoeden, niet bewezen):**

- In het Veluwe-vak hebben alle 54 wegstukken met een wandelroute in `transportation_name` ook een naam; geen
  enkel naamloos stuk heeft er een. Van de 387 paden en zandwegen in `transportation` hebben de meeste geen naam.
  Ik vermoed dus dat OpenMapTiles naamloze stukken (de meeste bospaden) uit deze laag laat, ook als ze in een route
  liggen. Dan zijn de 1 tot 10% te laag en is ook "route is zacht" scheef naar verhard (wegen hebben vaker een naam).
- De echte meting moet daarom uit het Geofabrik-extract komen, met de routerelaties erbij. Dat is ook precies wat
  nodig is om het als kenmerk in de graaf te zetten (zie hieronder).

**Al in de app (gecontroleerd):** bij BRouter-routes kent de app de LAW-paden al: BRouter geeft
`route_hiking_nwn`/`iwn` mee, `isLaw` en `lawAandeel` in `public/kern.js` gebruiken die, en `routeKosten` heeft een
`lawFactor`. De eigen router en de vooraf bewerkte graaf hebben dit niet, omdat `bron_pbf.py` geen relaties leest.

**Voorstel aan de routekwaliteitslus** (die beslist met zijn eigen meetlat en ratel):

1. `bron_pbf.py` leest wandelrelaties (`type=route`, `route=hiking|foot|walking`, netwerk `lwn|rwn|nwn|iwn`) en geeft
   per way een vlag mee, zoals de app al met BRouter-tags doet (`route_hiking_<netwerk>=yes`). Kenmerk in de graaf,
   geen gewicht.
2. Eerst de dekking meten op de echte graaf (deze tabel opnieuw, maar uit Geofabrik), per regio.
3. Dan één ronde met de ratel: kleine bonus (bijvoorbeeld ×0,95) **alleen** op zachte stukken die in een route
   liggen, als tiebreaker tussen gelijkwaardige zachte paden. Nooit op verhard. Verwachting: weinig effect op de
   score, wel meer routes over paden die echt open en bewegwijzerd zijn.

## Wat elk van de drie is

| | Wat het is | Data | Kosten en voorwaarden | Nut voor Paadjes |
|---|---|---|---|---|
| OpenCycleMap | Rasterkaartstijl van Thunderforest, met fietsnetwerken en hoogtelijnen | OSM + hoogtemodel | API-sleutel; gratis "Hobby Project" tot 150.000 tegels per maand, daarna vanaf $125 per maand (1,5 mln) | Laag: dubbel met de eigen kaart, botst met de huisstijl |
| OpenWalkMap | Niet gevonden als actief project | onbekend | onbekend | Geen |
| Waymarked Trails | Kaart en overlay van bewegwijzerde routes (wandel, fiets, MTB, paard, skate) uit OSM-routerelaties | OSM (ODbL) | Open source (GPL v3); gebruiksvoorwaarden voor de tegels niet kunnen lezen | Als kaart laag, als *data* hoog, maar die data hebben we al |

## Gecontroleerd

- **OpenFreeMap-tegels bevatten wandelroutes.** In de laag `transportation_name` staan de velden
  `route_N_network`, `route_N_name` en `route_N_ref` (tot 21 routes per wegstuk). Steekproef op 12 dec 2026: 45
  tegels (zoom 14, 3×3 rond Veluwe, Delft, Heuvelrug, Drenthe en Kennemerduinen). Gevonden netwerken: `lwn`, `rwn`,
  `nwn`, plus wegnummers (`NL:A`, `NL:N`, `e-road`). Voorbeelden: Groene Hartpad (rwn, SP12) bij Delft, Duinlustroute
  (lwn) in de duinen, Wandelroute Moersbergen Rood (lwn) op de Heuvelrug, knooppuntverbindingen als `55-78` (rwn) in
  Drenthe. Ze hangen ook aan `path` en `track`, dus aan onverharde stukken.
- **Fietsnetwerken zitten er niet in**: in dezelfde 45 tegels geen enkele `rcn`, `lcn` of `ncn`. Voor een latere
  gravelmodus (docs/GRAVEL.md, PR #46) moet het fietsnetwerk dus uit het Geofabrik-extract komen.
- **De graafbouw leest geen routerelaties**: `tools/graaf/bron_pbf.py` schrijft alleen ways met een vaste set tags
  (`TAGS`, regel 20), plus veerponten. Routelidmaatschap gaat nu verloren.
- **Thunderforest-prijzen** (via zoekresultaat van thunderforest.com/pricing, niet zelf geopend): Hobby Project gratis
  tot 150.000 tegels per maand; Solo Developer 1,5 mln voor $125, Small Business 15 mln voor $255. Thunderforest
  rekent zelf met 15 tot 20 tegels per paginaweergave, dus het gratis quotum is ruwweg 7.500 tot 10.000 kaartbezoeken
  per maand. Boven het quotum knippen ze niet meteen af maar nemen ze contact op.
- **OpenWalkMap**: twee zoekopdrachten, geen site, wiki-pagina of nieuws onder die naam. De OSM-wikipagina "Hiking
  maps" noemt wel Waymarked Trails, OpenHikingMap (in januari 2026 herstart op basis van OpenTopoMap), Freemap en
  HikeBikeMap.
- **Knooppuntennetwerk en `rwn`**: in Nederland is `rwn` grotendeels in gebruik voor het wandelknooppuntennetwerk
  (`network:type=node_network`), niet alleen voor echte regionale routes. Dat staat in een discussie op het
  OSM-forum. Voor Paadjes betekent het: `rwn` zegt vaak "knooppuntverbinding", `nwn` zegt "lange-afstandspad".

## Aannames en wat ik niet weet

- **Dekking**: zie meting B. De tegels geven een ondergrens; de echte dekking komt pas uit het Geofabrik-extract.
- **Volledigheid van `transportation_name`**: ik neem aan dat OpenMapTiles routes alleen meeneemt op wegstukken die
  in die laag terechtkomen. Of er stukken zonder naam wegvallen, heb ik niet gecontroleerd. Het Geofabrik-extract is
  de volledige bron.
- **Waymarked Trails-voorwaarden**: de site, de tegelserver, Thunderforest en openwalkmap.org waren vanuit deze
  omgeving niet bereikbaar (netwerkinstellingen). Wat ik over hun voorwaarden schrijf komt uit zoekresultaten en
  oudere bronnen.
- **Offline**: of Thunderforest het bewaren van tegels voor offline tochten toestaat, heb ik niet kunnen lezen. Met
  de eigen OpenFreeMap-kaart speelt die vraag niet.
- **Hoogtelijnen**: in Nederland zijn de hoogtelijnen van een wereldwijd hoogtemodel grof. Paadjes gebruikt al AHN
  (10 m raster) voor hoogtes; een eigen reliëfschaduw of hoogtelijnen uit AHN zou beter zijn dan die van
  OpenCycleMap, maar dat is een apart idee.

## Waarom bewegwijzerde routes interessant zijn voor hardlopers

- Ze lopen bijna altijd over paden die echt toegankelijk zijn: de beheerder heeft er paaltjes neergezet. Dat helpt
  tegen het oude probleem "pad bestaat in OSM maar mag je niet op".
- Ze zijn vaak gekozen omdat ze mooi zijn, wat past bij "liever over zand, gras en bospad".
- Maar: wandelroutes gaan ook over asfalt als dat de enige verbinding is, en knooppuntverbindingen zijn soms gewone
  landweggetjes. Een bonus zonder ondergrond-check zou de app dus juist naar verhard kunnen sturen. Daarom eerst
  meten (stap B), en de ondergrond blijft leidend.

## Bronnen

- Thunderforest pricing: https://thunderforest.com/pricing (via zoekresultaat)
- OSM-wiki, Hiking maps: https://wiki.openstreetmap.org/wiki/Hiking_Map
- OSM-wiki, Waymarked Trails: https://wiki.openstreetmap.org/wiki/Waymarked_Trails
- OSM-wiki, node networks: https://wiki.openstreetmap.org/wiki/Tag:network:type%3Dnode_network
- OSM-forum, knooppuntnetwerken scheiden van routes: https://community.openstreetmap.org/t/knooppuntnetwerken-scheiden-van-routes/86914
- OpenFreeMap TileJSON: https://tiles.openfreemap.org/planet (velden van `transportation_name`)
