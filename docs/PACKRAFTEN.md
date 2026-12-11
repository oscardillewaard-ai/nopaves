# Packraften: wandelen en varen in één tocht

Onderzoek, 11 december 2026. Alleen onderzoek, geen code in de app. Aanleiding: de kant-en-klare tochten
(PR 45) vonden in de waterparken (Weerribben-Wieden, Biesbosch, Alde Feanen, Oosterschelde, Nieuw Land) geen
enkele goede wandeltocht, omdat de routes daar over dijken en asfalt lopen (docs/TOCHTEN.md op die branch).
Oscar: "Misschien idee om eens te kijken naar packyacken". Ik ga ervan uit dat **packraften** bedoeld is:
lopen met een opblaasbootje van een paar kilo in de rugzak, en varen waar het pad ophoudt.

Overal staat bij wat ik zelf heb **nagekeken** (bron of meting erbij) en wat een **aanname** is.

## Kort advies

**Ja, het past bij Paadjes, maar als eigen spoor in drie stappen, en begin klein.**

- Het past inhoudelijk heel goed: packraften lost precies het gat op dat de tochten lieten zien. Het water ís in
  die parken het onverharde pad. En de vaarnetwerken liggen al in OpenStreetMap (zie metingen): de kreken in de
  Biesbosch en de vaarten in Weerribben-Wieden staan er als lijnen in waar een router overheen kan.
- Het is wel lastiger dan lopen, op drie punten: **regels** (per gebied, per seizoen en zelfs per uur, zie de
  Biesbosch), **in- en uitstappen** (je kunt niet overal de oever op) en **veiligheid** (koud water, wind op open
  meren, beroepsvaart). Een router die daar niets van weet, maakt routes die mooi lijken en niet mogen.
- BRouter helpt hier niet (nagekeken, zie "Andere apps"). Een eigen vaargraaf past dus bij het doel om
  onafhankelijk van BRouter te worden, en de graafbouw heeft met veerponten al een voorbeeld van "stukken
  over water".

Voorstel:

1. **Stap 1, klein (aanname: één thread):** een handvol *wandel-en-vaartochten* met de hand samengesteld, in het
   formaat van de kant-en-klare tochten. Eerst Biesbosch en Weerribben-Wieden. Het vaarstuk volgt een officiële
   kanoroute van Staatsbosbeheer, de regels staan als tekst bij de tocht (seizoen, uren). Geen routerwerk.
2. **Stap 2, de vaargraaf (aanname: groot, meerdere threads):** waterlijnen uit OSM als aparte laag in de graaf,
   overstappen alleen op bekende instapplekken, en vaarregels met datum (het mechanisme van `afsluitingen.js`
   bestaat al).
3. **Stap 3, een planmodus "Lopen en varen"**, pas als stap 1 laat zien dat mensen het gebruiken (de lokale
   teller zegt dan genoeg).

Niet doen: vrij routeren over al het water zonder regellaag, en sloten meenemen (vaak privé, dammen, stuwen).

## 1. Regels in Nederland

### Nagekeken

- **Uitgangspunt: op openbaar water mag je kanoën, vaak met voorwaarden.** Het afwegingskader kanoën van de WUR
  zegt: "Het wettelijk uitgangspunt is dat je overal in Nederland op het openbare water mag kanovaren. In een
  flink aantal gevallen zijn er echter voorwaarden aan het varen verbonden en/of prevaleert een ander belang." Het
  kader deelt water in zones in, van A (vrij kanoën) tot C (verboden), en noemt tijdelijke vaarverboden bij laag
  water. Het document is ouder; of beheerders die zones nog zo gebruiken weet ik niet.
  Bron: [Afwegingskader kanoën (WUR)](https://edepot.wur.nl/544230) (via zoekresultaat, pagina niet zelf geopend).
- **Biesbosch, de strengste van de waterparken:**
  - **Nachtrust:** in de kreken alleen varen tussen zonsopkomst en zonsondergang; niet op de hoofdvaarwegen.
    Bron: [Staatsbosbeheer, Biesbosch toegankelijkheid](https://www.staatsbosbeheer.nl/uit-in-de-natuur/locaties/biesbosch/toegankelijkheid).
    Overnachten op een boot mag wel; kanotochten 's nachts alleen met ontheffing, in de zomer (raadsinformatiebrief
    Dordrecht, via zoekresultaat).
  - **Winterrust:** in genoemde rustgebieden (o.a. Zuidergat van de Visschen, Kooigat, Gat van Kampen, Gat van den
    Kleinen Hil, Zuidmaartensgat) geen recreatievaart in de winter (zelfde Staatsbosbeheer-pagina).
  - **Broedrust:** vaarverbod van 1 januari tot 1 augustus in de vaarwegen binnen de broedrustregeling, en extra
    tijdelijke verboden waar een beschermde soort gaat broeden (aanwijzingsbesluit Dordrecht, via zoekresultaat).
  - **Kanokreken:** de gemeenten Dordrecht en Drimmelen verbieden varen met ingeschakelde motor op de kreken die
    op hun kaart als kanokreek staan. Bron: [aanwijzingsbesluit Drimmelen](https://lokaleregelgeving.overheid.nl/CVDR653166),
    [aanwijzingsbesluit Dordrecht](https://repository.officiele-overheidspublicaties.nl/CVDR/CVDR652983/1/html/CVDR652983_1.html).
  - Alles valt onder de Biesboschverordening van het Parkschap. Bronnen spreken elkaar tegen over snelheden en
    over een "kanovergunning" voor smalle kreken; dat heb ik niet kunnen beslechten.
- **Weerribben-Wieden:** Staatsbosbeheer heeft kanoroutes (o.a. Kanoroute Ossenzijl, Kanoroute Weerribben), en
  verhuurders rond Kalenberg verbieden soms varen naar Giethoorn. Een kaart met kanoverboden heb ik niet
  gevonden; dat is een open punt, geen bewijs dat er geen zijn.
  Bronnen: [Visit Weerribben-Wieden, kanoroutes](https://www.visitweerribbenwieden.com/weerribben-wieden/kanoparadijs/kanoroutes-weerribben-wieden/),
  [Tracestrack, Kanoroute Ossenzijl](https://routes.tracestrack.com/route/8543186).
- **Waterschappen** kunnen "recreatief medegebruik" van hun water beperken in hun algemene regels (gezien in een
  zoekresultaat van één waterschap, niet zelf gelezen). Per waterschap verschilt dat dus.
- **Friesland, overnachten aan het water:** de Marrekrite-ligplaatsen zijn open data (publiek domein, ook WMS en
  WFS). Volgens NavShip bijna 700 locaties met ruim 3000 plekken, meestal één tot drie dagen gratis (die termijn
  komt van een app-maker, niet van de officiële regeling).
  Bronnen: [data.overheid.nl, Ligplaatsen Marrekrite](https://data.overheid.nl/en/dataset/57172-ligplaatsen-marrekrite),
  [NavShip](https://navship.org/en/marrekrite-berths/).
- **Getij:** in de Biesbosch kan het water dagelijks zo'n 40 cm stijgen, en sommige kreken vallen bij laag water
  bijna droog. Bronnen: [Join For Water, packraft-trail Biesbosch](https://joinforwater.ngo/en/news/rafting-through-the-tides/),
  [geocache-beschrijving](https://www.geocaching.com/geocache/GC33343).

### Aannames (niet nagekeken in dit onderzoek)

- Voor een kano of packraft heb je geen vaarbewijs nodig (dat geldt pas voor boten vanaf 15 m of sneller dan
  20 km/u).
- Op vaarwegen met beroepsvaart geldt het Binnenvaartpolitiereglement; een kano moet daar uit de weg blijven. Of
  je in sluizen mag meeschutten verschilt per sluis en provincie (een Flevolands document noemt het "vervallen van
  het passeerverbod voor kano's bij sluizen"). Voor een planner betekent dat: sluis is draagstuk tot het tegendeel
  bekend is.
- Wildkamperen mag niet; slapen blijft op kampeerplekken (zoals de kampeerplanner nu al doet).
- Broedseizoen in het algemeen ongeveer half maart tot half juli; koud water (onder ~15 °C) maakt omslaan echt
  gevaarlijk, dus het vaarseizoen voor beginners is eigenlijk mei tot september.

## 2. OpenStreetMap: wat ligt er al?

### Nagekeken: waterlijnen en watervlakken (meting)

Gemeten met `tools/packraft/water_steekproef.mjs` op de OpenFreeMap-tegels (zoom 14, versie 20261122). Kaders zijn
ruw, lengtes zijn een paar procent te hoog door de tegelranden.

| Gebied (kader) | Waterlijnen (km, per soort) | Watervlakken |
|---|---|---|
| Biesbosch, kern (51,73–51,79 N, 4,76–4,86 O) | river 128 (30 namen), ditch 54, drain 27, stream 22, canal 10 | meer 18,6 km², rivier 2,8 km² |
| Weerribben (52,76–52,82 N, 5,92–6,02 O) | canal 88 (13 namen), ditch 11, river 2 | meer 4,5 km² |
| Wieden (52,66–52,74 N, 5,98–6,10 O) | canal 151 (40 namen), ditch 39, drain 12, stream 3 | meer 26,4 km² |
| Alde Feanen (53,10–53,15 N, 5,87–5,96 O) | canal 81 (41 namen), ditch 55 | meer 12,1 km² |

Wat dat zegt:

- **Er ligt een routeerbaar vaarnet.** De Biesbosch-kreken staan als `waterway=river` met naam, de vaarten in
  Weerribben-Wieden en Alde Feanen als `waterway=canal`. Een router kan daar overheen.
- **Meren zijn vlakken zonder lijn.** In de Wieden is 26 km² meer (Belter- en Beulakerwijde). Wie wil oversteken,
  heeft vaarwegaslijnen (`waterway=fairway`) nodig of eigen rekenwerk over het vlak. Voor een packraft is de oever
  volgen toch verstandiger (wind), dus "langs de rand" is een betere regel dan "rechtdoor".
- **Sloten (`ditch`, `drain`) zijn er veel**, maar die horen niet in een vaarnet (privé, dammen, duikers).

### Niet gemeten: kanotags en instapplekken

Overpass en de Geofabrik-downloads waren vandaag vanuit deze omgeving niet bereikbaar (de verbinding brak telkens
af), en de kaarttegels hebben deze tags niet. Dus onbekend hoe vaak deze er in Nederland in staan:

- `canoe=yes|no|portage`, `boat=*`, `canoe:conditional`, `boat:conditional` (vaarrecht en seizoen op de lijn)
- `canoe=put_in|egress` (instap zonder helling), `leisure=slipway` (helling), `route=canoe` (bewegwijzerde
  kanoroutes), `waterway=weir`, `lock_gate` (draagstukken)

Volgens de OSM-wiki zet je een instap als knoop op de waterkant met `canoe=put_in`, gebruik je `leisure=slipway`
voor een helling, en `canoe=portage` voor een draagstuk ([wiki canoe=put_in](https://wiki.openstreetmap.org/wiki/DE:Tag:canoe%3Dput_in),
[wiki canoe=portage](https://wiki.openstreetmap.org/Tag:canoe=portage), [wiki route=canoe](https://wiki.openstreetmap.org/Tag:route=canoe)).
**Aanname:** in Nederland zijn instapplekken schaars getagd; dat moet gemeten worden voordat stap 2 begint.

Volgende stap voor de meting (niet gedraaid): de graafbouw leest het Geofabrik-extract al (`tools/graaf/bron_pbf.py`,
`poi_pbf.py`). Een telling van bovenstaande tags in die stap, in de workflow `graaf.yml` die wel bij Geofabrik kan,
geeft de cijfers voor heel Nederland. Voor een snelle proef met Overpass:

```
[out:json][timeout:120];
( way[waterway][canoe](51.68,4.70,51.82,4.95);
  nwr["canoe"~"put_in|egress|portage"](51.68,4.70,51.82,4.95);
  node[leisure=slipway](51.68,4.70,51.82,4.95);
  relation[route=canoe](51.68,4.70,51.82,4.95); );
out tags center;
```

### Andere bronnen

- Marrekrite-ligplaatsen (Friesland), open data, publiek domein (zie boven): mogelijke in- en uitstapplekken en
  rustplekken.
- Kanoroutes van de provincie Utrecht, open data (CC0), wel uit 2013.
  Bron: [Nationaal Georegister, Kanoroutes](https://nationaalgeoregister.nl/geonetwork/srv/metadata/adc07713-1cf8-44f2-a8a7-5f084aada9a2).
- Staatsbosbeheer publiceert kanoroutes als pdf (bijv. [Kanoroute Hollandse Biesbosch](https://www.staatsbosbeheer.nl/-/media/biesbosch/kanoroute-hollandse-biesbosch.pdf),
  ~6 km vanaf het Biesboschcentrum). Licentie onbekend: voor stap 1 overtekenen op OSM-lijnen, niet kopiëren.
- Een landelijke kanoroutedataset heb ik niet gevonden.

## 3. Hoe andere apps het doen

- **packraft-go** (België, open source): de dichtste vergelijking. Je tikt punten aan, looptrajecten volgen paden
  en vaartrajecten volgen rivieren, allebei via BRouter. In- en uitstap worden gemarkeerd waar je wisselt, stuwen
  zijn korte looptrajecten (draagstukken), kampen verdelen de tocht in dagen, export naar GPX. In v2 kwamen
  vaarregels per rivier en officiële instapplekken (met toestemming van de Waalse overheid). Op hun lijstje:
  automatisch routes zoeken, en een eigen oplossing "als BRouter's experimentele rivierprofiel faalt op echte
  rivieren". Hun waarschuwing: "packraft-go doesn't know whether a river may be paddled."
  Bron: [README](https://github.com/elslander-cedric/packraft-go), TODO.md (nagekeken via GitHub).
- **PaddleMap**: planner voor kano en kajak op BRouter, met profielen "paddle" en "waterway", en draagstukken over
  wegen via `canoe=portage`; `canoe=no` op een dam stuurt de route naar het draagstuk.
  Bron: [OSM-wiki PaddleMap](https://wiki.openstreetmap.org/wiki/PaddleMap).
- **Paddle Routes** (commerciële app voor kajak, kano en packraft): instap, uitstap, draagstukken, rivierstand;
  geen wandelroutering. Bron: [App Store](https://apps.apple.com/tt/app/paddle-routes-kayak-canoe/id6793426628).
- **BRouter zelf (nagekeken):** het rivierprofiel op brouter.de (`river.brf`) kent alleen `waterway=canal|river|
  fairway` en `lock_gate` (kosten 1, al het andere 100000): geen vaarrecht, geen seizoen, geen beken. De
  standaard-opzoektabel van brouter.de (`lookups.dat`) heeft geen `canoe` en geen `stream` of `ditch`, dus ook een
  eigen profiel op de publieke server kan dat niet oplossen. Proef: Biesbosch 10,5 km route, helemaal over
  `waterway=river`; Wieden 9,0 km over canal en fairway; Kalenberg naar Ossenzijl gaf geen route (oorzaak niet
  uitgezocht).
- **Conclusie:** geen enkele grote app combineert lopen en varen goed met regels. packraft-go laat zien dat het
  idee werkt en waar het pijn doet (regels, instap, stuwen). Een Nederlandse versie met regels per datum zou echt
  iets nieuws zijn.

## 4. Wat planner en router nodig hebben

In volgorde van stap 2. Verwijzingen zijn naar de huidige code.

1. **Vaarstukken als eigen laag, niet in de loopgraaf.** De graafvlag is een Uint8 met bits 1 tot 32 in gebruik
   (`public/blokgraaf.js`, `VLAG`), dus bit 64 "VAAR" is vrij. Maar: oude app-versies negeren onbekende bits en
   zouden dan lopers over het water sturen. Daarom water in aparte blokken (of een nieuwe graafversie) die alleen
   de modus "Lopen en varen" laadt. Bron: `waterway=river|canal|stream` (geen sloten), `fairway` voor meren.
2. **Overstappen alleen op bekende plekken:** `canoe=put_in|egress`, `leisure=slipway`, Marrekrite-ligplaatsen,
   begin en eind van officiële kanoroutes, en eventueel steigers (`man_made=pier`) aan een pad. Niet bij elke brug
   of oever (riet, privé, steil). Elke overstap kost vaste tijd (aanname: 10 tot 15 minuten opblazen of inpakken).
3. **Kostenfunctie:** peddelsnelheid (aanname: 3 tot 4 km/u met een packraft op vlak water, tegen ~5 km/u lopen),
   tegenstroom en getij als toeslag, open water en grote meren duur (wind), vaarwegen met beroepsvaart duur
   (`CEMT`-klasse in OSM), sluis en stuw als draagstuk. `canoe=no` en `boat=no` zijn dicht.
4. **Regels met datum en tijd:** `canoe:conditional` en `boat:conditional` kunnen door hetzelfde mechanisme als
   `public/kamperen/afsluitingen.js` (leest al "no @ (Mar 15-Jul 15)" en "no @ (sunset-sunrise)", en zegt
   "misschien afgesloten" als het onzeker is). Gebiedsregels die niet in OSM staan (nachtrust, winterrust,
   broedrust in de Biesbosch) als vlakken met een periode, zoals de gebiedsvlakken van de tochten.
5. **Kampeerplanner:** slaapplekken die je vanaf het water bereikt (Marrekrite, natuurkampeerterreinen aan het
   water) en etappes die varen en lopen apart tellen.
6. **Interface (Veldboek):** een eigen lijnstijl voor vaarstukken, met token in `kaarttokens.js`, die bij de vijf
   ondergrondklassen en de kleurenblindheidscontrole past; geen tweede accentkleur. In- en uitstap als markering
   op de lijn. Bij elke vaartocht een vaste regel: "Controleer de vaarregels van de beheerder" plus de regels die
   we kennen.
7. **Routecheck:** de vaste testset krijgt wandel-en-vaargevallen (Biesbosch, Weerribben, Alde Feanen) met
   kaartbeelden, zodat de lus van PR 43 ook vaarroutes keurt.

### Stap 1 in iets meer detail

- Tochtbestand krijgt per stuk een soort (`lopen` of `varen`), plus een lijst regels met periode.
- Vaarstukken handmatig langs bestaande OSM-waterlijnen, aan begin en eind een bekende instapplek, gekeurd aan de
  hand van de Staatsbosbeheer-kanoroutes.
- Drie tot vijf tochten: Biesbosch (dagtocht en 1 nacht), Weerribben-Wieden (1 en 2 nachten), Alde Feanen.
- Kanttekening: zo'n tocht vraagt een packraft of huurkano. Een kanoverhuur aan het begin maakt de tocht ook voor
  mensen zonder packraft bruikbaar (aanname, het aanbod is niet geïnventariseerd).

## 5. Open punten

- Meting van kanotags en instapplekken in heel Nederland (zie hierboven, via `graaf.yml`).
- Actuele Biesbosch-regels in de verordening (de nachtrust was eerst tijdelijk tot 1 november 2025; Staatsbosbeheer
  noemt hem nu gewoon). Vóór stap 1 nalezen bij Staatsbosbeheer en het Parkschap.
- Kanoverboden in Weerribben-Wieden: navragen bij het Buitencentrum Weerribben (Staatsbosbeheer, Ossenzijl).
- Hoe groot de groep is die dit wil: onbekend. De teller van stap 1 is het goedkope antwoord.
