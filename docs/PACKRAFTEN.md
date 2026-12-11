# Varen in Paadjes: kajakmodus en packraften

Onderzoek, 11 december 2026. Alleen onderzoek, geen code in de app (wel een meetscript en een eenmalige meting).

Aanleiding: de kant-en-klare tochten (PR 45) vonden in de waterparken (Weerribben-Wieden, Biesbosch, Alde Feanen,
Oosterschelde, Nieuw Land) geen enkele goede wandeltocht, omdat de routes daar over dijken en asfalt lopen. De vraag
was of varen dat gat kan vullen: eerst packraften, daarna ook een kajakmodus, en wat Nederlandse kajakapps ons
daarvoor kunnen leren.

Twee begrippen:

- **Kajakmodus**: alleen varen. Je start bij een instapplek (vaak met parkeerplaats of kanoverhuur), vaart een
  rondje of van A naar B, en draagt de boot hooguit een paar honderd meter om een stuw of sluis heen.
- **Packraften**: lopen met een opblaasbootje van een paar kilo in de rugzak, en varen waar het pad ophoudt. Dat is
  de kajakmodus plus de loopgraaf die we al hebben, met overstappen ertussen.

Overal staat bij wat **nagekeken** is (bron of meting erbij) en wat een **aanname** is.

## Kort advies

**Bouw de kajakmodus als fundament, en packraften erbovenop. Begin met de hand gemaakte tochten.**

- Kajak en packraft hebben dezelfde basis nodig: een **vaargraaf** met vaarregels per datum en bekende
  instapplekken. De kajakmodus is daarvan de eenvoudigste toepassing (alleen water). Packraften voegt de loopgraaf
  toe die er al is. Eerst kajak is dus geen omweg maar de kortste weg.
- Het vaarnet ligt al in OpenStreetMap (gemeten, zie 2). BRouter kan er weinig mee (nagekeken, zie 3), dus een
  eigen vaargraaf past bij het doel om los te komen van BRouter.
- Wat Nederlandse kajakapps ons leren (zie 3): **gecureerde routes en vaste punten winnen het van vrij routeren.**
  Canua plant alleen tussen bekende punten, Kanoweb en de kanokaarten tonen gekeurde routes met instappunten en
  afsluitingen, en de Krimpenerwaard heeft een kanoknooppuntennetwerk zoals bij fietsen. En: de regels zitten
  vooral bij de **waterschappen**, per beek en per seizoen, soms afhankelijk van de waterstand.

Voorstel in vier stappen:

1. **Tochten op het water (klein, aanname: één thread).** Drie tot vijf kajak- en wandel-en-vaartochten met de
   hand, in het formaat van de kant-en-klare tochten: Biesbosch, Weerribben-Wieden, Alde Feanen. Vaarstukken langs
   de kanoroutes van Staatsbosbeheer en de verhuurders, regels als tekst bij de tocht.
2. **Vaargraaf (groot, aanname: meerdere threads).** Waterlijnen uit OSM als eigen laag, instapplekken als enige
   overstappunten, vaarregels met datum via het mechanisme van `afsluitingen.js`, en een regellaag per gebied voor
   wat niet in OSM staat (Biesbosch-rust, waterschapsverboden).
3. **Kajakmodus.** Rondje varen vanaf een instapplek, of A naar B over water, met korte draagstukken.
4. **Packraftmodus.** Kajakgraaf plus loopgraaf, overstappen bij instapplekken. Pas als stap 1 en 3 gebruikt worden
   (de lokale teller zegt dat).

Niet doen: vrij routeren over al het water zonder regellaag, en sloten en bovenlopen meenemen (meestal verboden of
onbevaarbaar, zie 1).

## 1. Regels in Nederland

### Nagekeken

- **Een kano is een "klein schip"; de Wet Pleziervaartuigen geldt niet.** "De Wet Pleziervaartuigen is niet van
  toepassing op kano's. De Scheepvaartverkeerswet rangschikt de kano onder 'klein schip'. Gemeenten kunnen
  beperkingen of gedragingen opleggen via een Algemene Plaatselijke Verordening." Bron:
  [Kanovaarwegen in Nederland, handleiding (Watersportverbond en TKBN)](https://www.watersportverbond.nl/media/nldps1l3/rapport_kanovaarwegen.pdf), deel 4.
- **Waterschappen: kanoën mag, maar niet overal en niet altijd.** Het *Afwegingskader kanoën* van Waterschap Aa en
  Maas (Arcadis en Torenbeek, 17 maart 2021) vergeleek zes waterschappen: "Alle waterschappen hebben als uitgangspunt
  dat er gekanood mag worden op de wateren binnen het beheergebied", met beperkingen in periode en uitzonderingen;
  regels staan in een nota recreatief medegebruik of de Keur; "Smalle en/of ondiepe wateren, zoals sloten of
  bovenlopen zijn veelal verboden voor kanoërs", grotere wateren en benedenlopen meestal vrij. Voorbeelden uit dat
  stuk:
  - Waterschap Limburg: verboden van 31 maart tot 1 oktober op Swalm en Uffeltse beek, van 31 maart tot 15 juni op
    de Tungelroysche beek, van 1 juni tot 1 oktober op de Roer; geen kanoën in bovenlopen.
  - Waterschap De Dommel: een online vaarkaart, alleen de grotere waterlopen (Dommel, Essche Stroom) open, en een
    **flexibel vaarverbod** bij laag water, hoog water of werkzaamheden.
  - Hunze en Aa's: in sommige natuurgebieden een verbod om uit de kano te stappen.
  - Het kader zelf deelt water in vier klassen: A vrij kanoën, B onder voorwaarden (max. 20 boten per dagdeel),
    C verboden, D niet geschikt. Ondiepte telt: verstoring van de bodem vanaf ca. 40 cm diepte (35 cm kajak).
  Bron: [Afwegingskader kanoën (edepot.wur.nl)](https://edepot.wur.nl/544230). Het is beleid van 2021 voor één
  waterschap; de actuele regels per waterschap heb ik niet allemaal nagelopen.
- **Biesbosch, de strengste van de waterparken** (bron: [Staatsbosbeheer, Biesbosch bezoekersinformatie](https://www.staatsbosbeheer.nl/uit-in-de-natuur/locaties/biesbosch/toegankelijkheid), gelezen 11 dec 2026):
  - **Nachtrust:** "Bezoekers mogen alleen tussen zonsopkomst en zonsondergang varen in de kreken van de
    Biesbosch." Niet op de hoofdvaarwegen. Overnachten blijft mogelijk; ontheffing via Staatsbosbeheer.
  - **Winterrust:** in vijf rustzones (Zuidergat van de Visschen, Kooigat, Gat van Kampen, Gat van den Kleinen Hil,
    Zuidmaartensgat) geen recreatievaart; "Vanaf 2027 worden de rustzones ieder jaar van 1 november tot 1 maart met
    betonning aangegeven."
  - **Broedrust:** "De broedrust is van 1 januari tot 1 augustus"; delen gaan dan tijdelijk dicht.
  - Kanoverhuurders met routes van 11, 17 en 20 km: Docks Vissershang (Hank) en Jachthaven Van Oversteeg
    (Werkendam). Alles valt onder de Biesboschverordening.
  - De gemeenten Dordrecht en Drimmelen verbieden motorvaart op de kanokreken
    ([Drimmelen](https://lokaleregelgeving.overheid.nl/CVDR653166), [Dordrecht](https://repository.officiele-overheidspublicaties.nl/CVDR/CVDR652983/1/html/CVDR652983_1.html)).
- **Weerribben-Wieden:** Staatsbosbeheer-kanoroutes (o.a. Ossenzijl); verhuurders rond Kalenberg verbieden soms
  varen naar Giethoorn. Een kaart met kanoverboden heb ik niet gevonden (open punt, geen bewijs dat ze er niet zijn).
  Bron: [Visit Weerribben-Wieden, kanoroutes](https://www.visitweerribbenwieden.com/weerribben-wieden/kanoparadijs/kanoroutes-weerribben-wieden/).
- **Sluizen kosten geld en verschillen per beheerder:** van hetzelfde tarief als een jacht tot "het tarief van een
  boomstam" (10%) of gratis meeschutten (handleiding kanovaarwegen, deel 4).
- **Friesland, overnachten aan het water:** de Marrekrite-ligplaatsen zijn open data (publiek domein, WMS en WFS);
  volgens NavShip bijna 700 locaties met ruim 3000 plekken, meestal één tot drie dagen (termijn van een app-maker,
  niet officieel). Bronnen: [data.overheid.nl](https://data.overheid.nl/en/dataset/57172-ligplaatsen-marrekrite),
  [NavShip](https://navship.org/en/marrekrite-berths/).
- **Getij:** in de Biesbosch kan het water dagelijks zo'n 40 cm stijgen, en sommige kreken vallen bij laag water
  bijna droog ([Join For Water](https://joinforwater.ngo/en/news/rafting-through-the-tides/),
  [geocache](https://www.geocaching.com/geocache/GC33343)).
- **Hoe ver vaart men:** de kanotoerist vaart "dagtochten van 10 tot 25 / 35 kilometer" (handleiding kanovaarwegen,
  deel 1). Bruikbaar als standaard dagafstand.

### Aannames (niet nagekeken)

- Geen vaarbewijs nodig voor een kano of packraft (dat geldt pas vanaf 15 m of 20 km/u).
- Op vaarwegen met beroepsvaart blijft een kano uit de weg (Binnenvaartpolitiereglement). Voor de planner: sluis is
  een draagstuk tot het tegendeel bekend is.
- Wildkamperen mag niet; slapen blijft op kampeerplekken, zoals de kampeerplanner al doet.
- Koud water (onder ~15 °C) maakt omslaan gevaarlijk: voor beginners is het vaarseizoen eigenlijk mei tot september.
- De TKBN houdt een overzicht bij van vaarverboden per provincie (tkbn.nl, gezien in een zoekresultaat); niet
  gelezen, de site staat niet open vanuit deze omgeving.

## 2. OpenStreetMap: wat ligt er al?

### Gemeten: waterlijnen en watervlakken in de waterparken

Met `tools/packraft/water_steekproef.mjs` op de OpenFreeMap-tegels (zoom 14, versie 20261122). Kaders zijn ruw,
lengtes een paar procent te hoog door de tegelranden.

| Gebied (kader) | Waterlijnen (km, per soort) | Watervlakken |
|---|---|---|
| Biesbosch, kern (51,73–51,79 N, 4,76–4,86 O) | river 128 (30 namen), ditch 54, drain 27, stream 22, canal 10 | meer 18,6 km², rivier 2,8 km² |
| Weerribben (52,76–52,82 N, 5,92–6,02 O) | canal 88 (13 namen), ditch 11, river 2 | meer 4,5 km² |
| Wieden (52,66–52,74 N, 5,98–6,10 O) | canal 151 (40 namen), ditch 39, drain 12, stream 3 | meer 26,4 km² |
| Alde Feanen (53,10–53,15 N, 5,87–5,96 O) | canal 81 (41 namen), ditch 55 | meer 12,1 km² |

- **Er ligt een routeerbaar vaarnet.** De Biesbosch-kreken staan als `waterway=river` met naam, de vaarten in
  Weerribben-Wieden en Alde Feanen als `waterway=canal`.
- **Meren zijn vlakken zonder lijn.** Oversteken kan alleen via vaarwegaslijnen (`waterway=fairway`) of eigen
  rekenwerk. Voor kajak en packraft is de oever volgen toch verstandiger (wind).
- **Sloten (`ditch`, `drain`) horen er niet in** (meestal verboden, smal, dammen).

### Gemeten: kanotags in heel Nederland

Met `tools/packraft/vaartags.py` op het Geofabrik-extract van heel Nederland (11 dec 2026, workflow
`packraft-meting`). Volledige uitkomst: [docs/packraft/vaartags-nl-20261211.json](packraft/vaartags-nl-20261211.json).
"Punten" telt knopen en losse wegen met die tag; kaders van de parken zijn ruw.

| | Heel Nederland | Biesbosch | Weerribben-Wieden | Alde Feanen |
|---|---|---|---|---|
| Waterlijnen river / canal / stream (km) | 3.429 / 10.427 / 9.316 | 203 / 42 / 55 | 11 / 330 / 15 | 0 / 97 / 0 |
| Waterlijnen met `canoe=yes` (stuks) | 7.047 (ca. 3.300 km) | 202 | 287 | 128 |
| Waterlijnen met `canoe=no` (stuks) | 180 (ca. 46 km) | 5 | 2 | 3 |
| `canoe:conditional` op waterlijnen | 3 | 0 | 0 | 0 |
| Instap `canoe=put_in` (+ `put_in;egress`) | 225 (+15) | 9 | 3 | 0 |
| Helling `leisure=slipway` | 919 | 21 | 15 | 6 |
| Draagstuk `canoe=portage` | 829 | 34 | 10 | 47 |
| Kanoverhuur `amenity=boat_rental` | 202 | 7 | 25 | 3 |
| Stuw / sluisdeur / dam | 7.839 / 1.569 / 836 | 14 / 15 / 1 | 42 / 34 / 6 | 4 / 7 / 2 |

Verder: 338 relaties `route=canoe`; de 80 die in het log staan zijn allemaal `network=rpn` zonder naam, dus
verbindingen van kanoknooppuntennetwerken (zoals `rwn` bij wandelen). `CEMT` (vaarwegklasse) staat op ca. 4.500
waterlijnen, `tidal=yes` op 6.014, `intermittent=yes` (soms droog) op 11.318. 31.957 steigers (`man_made=pier`).

Wat dat zegt:

- **Vaarrecht staat er redelijk in, seizoensregels niet.** `canoe=yes` dekt de waterparken goed, maar
  `canoe:conditional` komt in heel Nederland drie keer voor. De Biesbosch-rust (nacht, broed, winter) staat dus
  niet in OSM: een eigen regellaag is nodig.
- **Instapplekken zijn schaars:** 240 in heel Nederland, 3 in Weerribben-Wieden. Hellingen, verhuurders en
  steigers aan een pad vullen dat aan, maar de waterparken vragen een met de hand gekeurde lijst.
- **De kanoknooppuntennetwerken staan er al in** (`route=canoe`, `network=rpn`): de router kan ze als voorkeur
  gebruiken, en de knooppunten zijn natuurlijke start- en overstapplekken.
- **Beroepsvaart en getij zijn meetbaar** via `CEMT` en `tidal`.
- **Dinkel:** geen enkele kanotag, wel `boat=no` op vijf stukken. Beken buiten de parken zijn dus onbekend terrein;
  daar geldt de regel "alleen met `canoe=yes` of een kanoroute".

### Wereldwijd, ter vergelijking (taginfo, 11 dec 2026)

`canoe=yes` 66.441×, `canoe=no` 18.924×, `canoe=put_in` 2.395× plus `put_in;egress` 1.744×, `canoe=portage`
2.348×, `canoe:conditional` enkele honderden (bijv. "no @ (Jan-Jun)"). `boat=no` 397.797×. Instapplekken zijn dus
wereldwijd schaars getagd; de tags voor seizoensregels bestaan wel en lezen we al (zie 4).
Bron: [taginfo canoe](https://taginfo.openstreetmap.org/keys/canoe#values).

### Andere bronnen

- Marrekrite-ligplaatsen (Friesland), open data (zie 1).
- Kanoroutes van de provincie Utrecht, open data (CC0, uit 2013):
  [Nationaal Georegister](https://nationaalgeoregister.nl/geonetwork/srv/metadata/adc07713-1cf8-44f2-a8a7-5f084aada9a2).
- Kanoknooppuntennetwerk Krimpenerwaard (Staatsbosbeheer): genummerde knooppunten, tien startpunten met adres en
  meestal parkeerplaats, kanosteigers, overdraagplaatsen bij enkele knooppunten, twee kanoverhuurders.
  Bron: [folder](https://www.staatsbosbeheer.nl/-/media/groene-hart-krimpenerwaard/krimpenerwaard-kanoroutenetwerk-folder.pdf).
- De vaarkaarten van waterschappen (De Dommel en andere): actuele open of dicht. Of die als open data te halen
  zijn, heb ik niet uitgezocht.
- Kanoweb en fun2paddle (Kanokaart Nederland): gekeurde routes, instappunten, overdraagplaatsen en afsluitingen.
  Licentie onbekend; niet kopiëren, wel als voorbeeld.

## 3. Hoe anderen het doen

### Kajak in Nederland

- **Canua** (app, ook in het Nederlands): data uit de waterendatabase van de Duitse kanobond (DKV), kaart op
  OpenStreetMap, met per water karakter, hindernissen, bereikbaarheid met ov en "Befahrungsbeschränkungen". Plannen
  kan **alleen tussen punten die al in de database staan** (zoals bruggen), niet vrij tekenen. Offline routeren en
  GPX zitten in het betaalde abonnement. Bronnen: [App Store](https://apps.apple.com/nl/app/canua-kano%C3%ABn-peddelen/id1232570366),
  [appgefahren](https://www.appgefahren.de/?p=322931), [iphone-ticker](https://www.iphone-ticker.de/canua-app-tipp-fuer-kanuten-und-stand-up-paddler-146156).
- **Kanoweb / Kanokaart Nederland**: meer dan 365 SUP- en kanoroutes met instappunten, overdraagplaatsen en GPX,
  als web-app; afsluitingen worden gemeld en weer weggehaald. Geen eigen planner gezien.
  Bronnen: [Kanoweb kanokaart](https://www.kanoweb.nl/kanokaart/), [fun2paddle](http://fun2paddle.nl/).
- **Kanoknooppunten (Krimpenerwaard)**: hetzelfde idee als fietsknooppunten, op het water (zie 2).
- **Waterschappen** met eigen online vaarkaarten (De Dommel), en seizoensverboden per beek (Limburg) (zie 1).

Wat we daarvan leren:

1. **Vaste punten als knopen.** Canua en de knooppuntennetwerken laten zien dat kanoërs denken in instap, knooppunt
   en uitstap. Onze vaargraaf moet starten en eindigen op een bekende instapplek, niet op een willekeurige oever.
2. **Gekeurde routes eerst.** De populairste bronnen zijn verzamelingen goede routes, geen planners. Dat pleit voor
   stap 1 (tochten met de hand) en voor het gebruik van `route=canoe` als voorkeur in de router.
3. **Regels zijn lokaal en wisselen.** Per waterschap, per beek, per seizoen, soms per waterstand. Een vaste
   kaartlaag is snel verouderd; een regel met datum en een bronvermelding per gebied houdt het eerlijk.
4. **Informatie per water telt** (hindernissen, lage bruggen, sluisgeld, getij), niet alleen de lijn.

### Packraften

- **packraft-go** (België, open source): looptrajecten volgen paden en vaartrajecten volgen rivieren, allebei via
  BRouter; in- en uitstap gemarkeerd, stuwen als draagstukken, kampen verdelen de tocht in dagen, GPX. In v2
  kwamen vaarregels per rivier en officiële instapplekken (met toestemming van de Waalse overheid). Op hun lijst:
  automatisch routes zoeken, en een eigen oplossing "als BRouter's experimentele rivierprofiel faalt op echte
  rivieren". Hun waarschuwing: "packraft-go doesn't know whether a river may be paddled."
  Bron: [README](https://github.com/elslander-cedric/packraft-go) en TODO.md.
- **PaddleMap**: kano- en kajakplanner op BRouter met profielen "paddle" en "waterway"; draagstukken via
  `canoe=portage`, `canoe=no` op een dam stuurt naar het draagstuk ([OSM-wiki](https://wiki.openstreetmap.org/wiki/PaddleMap)).
- **Paddle Routes** (commercieel, kajak, kano en packraft): instap, uitstap, draagstukken; geen wandelroutering
  ([App Store](https://apps.apple.com/tt/app/paddle-routes-kayak-canoe/id6793426628)).

### BRouter (nagekeken)

Het rivierprofiel op brouter.de (`river.brf`) kent alleen `waterway=canal|river|fairway` en `lock_gate` (kosten 1,
de rest 100000): geen vaarrecht, geen seizoen, geen beken. De opzoektabel van brouter.de (`lookups.dat`) heeft geen
`canoe` en geen `stream` of `ditch`, dus ook een eigen profiel op de publieke server lost dat niet op. Proef:
Biesbosch 10,5 km route, helemaal over `waterway=river`; Wieden 9,0 km over canal en fairway; Kalenberg naar
Ossenzijl gaf geen route (oorzaak niet uitgezocht).

**Conclusie:** geen enkele app combineert lopen en varen goed met Nederlandse regels. Een kajakmodus met regels per
datum zou al nieuw zijn; packraften erbovenop nog meer.

## 4. Wat planner en router nodig hebben

Eén vaargraaf, twee profielen (kajak en packraft). Verwijzingen naar de huidige code.

1. **Vaarstukken als eigen laag, niet in de loopgraaf.** De graafvlag is een Uint8 met bits 1 tot 32 in gebruik
   (`public/blokgraaf.js`, `VLAG`), dus bit 64 "VAAR" is vrij. Maar oude app-versies negeren onbekende bits en
   zouden dan lopers over het water sturen. Daarom water in aparte blokken die alleen de kajak- en packraftmodus
   laden. Bron: `waterway=river|canal` altijd, `stream` alleen met `canoe=yes|designated` of in een `route=canoe`,
   `fairway` voor meren; geen sloten.
2. **Knopen waar je in en uit kunt:** `canoe=put_in|egress`, `leisure=slipway`, startpunten van kanoroutes en
   knooppuntennetwerken, kanoverhuur (`amenity=boat_rental`), Marrekrite-ligplaatsen, en steigers aan een pad. Een
   eigen lijst met de hand aanvullen voor de waterparken (OSM heeft er 240 in heel Nederland, zie 2).
3. **Kosten:** peddelsnelheid (aanname: kajak 6 tot 7 km/u, packraft 3 tot 4 km/u op vlak water), stroming en getij
   als toeslag, open water en grote meren duur (wind), beroepsvaart duur (CEMT-klasse), voorkeur voor `route=canoe`.
   Sluis, stuw en dam zijn draagstukken: kajak alleen als er een draagpad is (aanname: tot ~300 m), packraft mag
   verder lopen. Overstappen kost vaste tijd (aanname: 10 tot 15 minuten).
4. **Regels met datum en tijd:** `canoe:conditional` en `boat:conditional` door hetzelfde mechanisme als
   `public/kamperen/afsluitingen.js` (leest al "no @ (Mar 15-Jul 15)" en "no @ (sunset-sunrise)" en zegt "misschien
   afgesloten" bij twijfel). Wat niet in OSM staat (Biesbosch-rust, waterschapsverboden per beek) als gebiedsvlakken
   met een periode en een bron, zoals de gebiedsvlakken van de tochten. Elke tocht toont de regels die gelden op de
   gekozen datum en verwijst naar de beheerder.
5. **Kajakmodus in de app:** rondje vanaf een instapplek (zoals "rondje vanaf de start" bij lopen), A naar B over
   water, dagafstand standaard 10 tot 25 km (handleiding). **Packraftmodus:** de kampeerplanner met water: etappes
   tellen lopen en varen apart, slaapplekken die je vanaf het water bereikt (Marrekrite, natuurkampeerterreinen aan
   het water).
6. **Interface (Veldboek):** eigen lijnstijl voor vaarstukken (token in `kaarttokens.js`) die bij de vijf
   ondergrondklassen en de kleurenblindheidscontrole past, geen tweede accentkleur; in- en uitstap als markering op
   de lijn; per tocht de regel "Controleer de vaarregels van de beheerder".
7. **Routecheck:** de testset krijgt vaargevallen (Biesbosch, Weerribben, Alde Feanen, Krimpenerwaard) met
   kaartbeelden, zodat de lus van PR 43 ook vaarroutes keurt.

### Stap 1 in iets meer detail

- Tochtbestand krijgt per stuk een soort (`lopen` of `varen`) en een lijst regels met periode en bron.
- Vaarstukken langs bestaande OSM-waterlijnen, begin en eind op een bekende instapplek of verhuurder.
- Kajak: Biesbosch (11, 17 of 20 km zoals de verhuurders), Weerribben-Wieden, Krimpenerwaard. Wandel-en-vaar:
  Biesbosch en Weerribben-Wieden met 1 nacht.
- Een kanoverhuur aan het begin maakt de tocht ook bruikbaar zonder eigen boot.

## 5. Open punten

- Actuele waterschapsregels per beek (Limburg, De Dommel, Vechtstromen, Drents Overijsselse Delta): bronnen
  verzamelen in een gebiedenbestand met datum.
- Kanoverboden in Weerribben-Wieden: navragen bij het Buitencentrum Weerribben (Staatsbosbeheer, Ossenzijl).
- Of de vaarkaarten van waterschappen en de TKBN-lijst als open data te gebruiken zijn.
- Hoe groot de groep is die dit wil: onbekend. De teller van stap 1 is het goedkope antwoord.
