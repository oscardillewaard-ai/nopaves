# Bevoorrading onderweg: hoe anderen het doen en hoe Paadjes het beter kan

Onderzoek, 11 dec 2026. De vraag: routes blijven standaard zo groen mogelijk, maar bij langere tochten wil je de
keuze hebben om langs supermarkten te gaan. Hoe doen andere apps dat, en hoe kan Paadjes het beter? Alleen onderzoek en een voorstel; er is geen app-code veranderd.

Bij elke bewering staat of hij **gecontroleerd** is (gemeten, gelezen in de code of in een bron) of een **aanname**.
"Niet gevonden" betekent: niet gevonden in openbare bronnen, niet: bestaat niet.

## 0. Kort

- **Iedereen toont, niemand plant.** komoot, Strava, Gaia, HiiKER, Garmin en de kleine GPX-tools laten winkels en
  water op of langs de route zien, met de afstand. Geen van de onderzochte apps legt de route of de dagindeling
  zelf zo dat je op tijd langs een winkel komt, en geen enkele kijkt of die winkel open is op het moment dat jij er
  bent (niet gevonden). FarOut doet het met de hand: per trail een gids met "afstand tot het volgende water" en
  stadsgidsen voor bevoorrading.
- **In Nederland is er bijna altijd wel een winkel binnen bereik.** Vanuit een willekeurig punt in 72
  Natura 2000-gebieden ligt de dichtstbijzijnde supermarkt hemelsbreed gemiddeld (mediaan) 2,9 km weg, en in 90%
  van de punten binnen 5,1 km. Horeca ligt veel dichterbij: mediaan 1,3 km (gecontroleerd, §3.3).
- **De echte vraag is dus niet "is er een winkel", maar "op de juiste dag, open als jij er bent, en met zo min mogelijk
  groen verlies".** Openingstijden staan bij 75,5% van de supermarkten in OpenStreetMap, en die zijn allemaal te
  lezen. Van die winkels is 16% op zondag dicht, in Zeeland en Gelderland een op de drie (gecontroleerd, §3.1).
- **Voorstel**: groen blijft de standaard. Bevoorrading wordt een **voorwaarde** in de planner ("nooit meer dan N
  dagen eten meesjouwen"), geen voorkeur die elke dag een beetje naar het dorp trekt. Eerst kijken wat er al ligt
  (een winkel bij de camping is een boodschap zonder rugzak, geen omweg), dan pas de goedkoopste groene omweg
  invoegen, en altijd met de prijs erbij: "+1,8 km, 6% minder natuur, langs de Jumbo in Oisterwijk (open tot 20:00)".
  In drie fasen, de eerste zonder enige routewijziging (§5).

## 1. Wat er in Paadjes al staat

| Wat | Waar | Hoe bekend |
| --- | --- | --- |
| Melding "Eerste winkel langs de route pas op dag 3. Neem eten mee voor 2 dagen." als twee of meer loopdagen achter elkaar geen winkel binnen 500 m van de route hebben | `public/kamperen/waarschuwing.js` `bevoorrading()` | gecontroleerd (code gelezen) |
| Per dag het langste stuk "zonder drinkwater of winkel"; waarschuwing boven `waterKm` (standaard 15 km); start en eind tellen als waterpunt | `waarschuwing.js` `droogsteStuk()`, `model.js` | gecontroleerd |
| Paklijst: "Genoeg water voor dag 2" | `kamperen/ui.js` | gecontroleerd |
| Punten langs de route uit de graafblokken: `horeca`, `winkel` (supermarkt, buurtwinkel, bakker), `water`, `toilet`, `tank`; winkels tot 500 m, de rest tot 300 m | `tools/graaf/bron_pbf.py`, `public/graaf.js` `waterLangs()` | gecontroleerd |
| Losse POI-laag met supermarkten (naam, `opening_hours`) en drinkwater (soort, `seasonal`, `access`, `opening_hours`) | `tools/graaf/poi_pbf.py`, release `graaf-nl20261209-r4` | gecontroleerd |
| De nachtenkeuze is al dynamisch programmeren over slaapplekken | `public/kamperen/reeks.js` | gecontroleerd |

Wat daaraan nog mist of schuurt (alles gecontroleerd in de code):

1. **Alleen achteraf.** De melding verandert niets aan de route of de nachten; je krijgt te horen dat het niet past,
   niet een tocht waarin het wel past.
2. **Geen openingstijden.** De winkels in de graafblokken hebben geen `opening_hours`; die staan alleen in de losse
   POI-laag. Een winkel die je op zondag om 14:00 passeert telt als bevoorrading, ook als hij dicht is.
3. **"Zonder drinkwater of winkel" telt meer mee dan de tekst zegt.** `droogsteStuk()` telt elk punt als waterpunt,
   ook horeca, toiletten en tankstations. Horeca is in Nederland vaak de beste plek voor water (zie §3.3), maar niet
   om 21:00 en niet in januari bij een theeschenkerij. Een toilet is geen drinkwater.
4. **Eten en water lopen door elkaar.** Een bakker is prima voor de lunch van morgen, maar geen bevoorrading voor
   2,5 dag; een kraan is water, geen eten.
5. **Een winkel net naast de nacht telt niet mee.** Alleen 500 m van de route telt; een Jumbo op 1,2 km van de camping
   is voor een wandelaar een avondboodschap zonder rugzak, maar valt nu buiten beeld.

Wat al goed staat: de basis is er (punten langs de route met km, een dagindeling met DP, een tempo per tocht met
vertrektijd, dus een aankomsttijd per kilometer), de melding is eerlijk geformuleerd, en de gaten in de data
vallen mee (§3.2). Er hoeft dus niets opnieuw; het is uitbouwen.

## 2. Hoe anderen het doen

Bronnen in §7. komoot.com zelf was vanuit deze omgeving niet bereikbaar; voor komoot zijn helppagina's,
reviews en de komoot-koppeling gebruikt.

| App | Water en eten | Langs de route? | Openingstijden | Plant de route of dagen eromheen? |
| --- | --- | --- | --- | --- |
| **komoot** | Punten uit OSM op de kaart (water, eten, winkel, toilet, camping, station); onderweg een lijst van komende punten met afstand ("waar is het volgende tappunt") | ja, tijdens navigatie | niet gezien in de koppeling (alleen naam, soort, afstand) | nee; meerdaagse planner verdeelt op tijd en hangt een slaapplek aan elke etappe (Premium) |
| **FarOut** | Per trail met de hand verzamelde punten (water, kamp, kruising) met reacties van lopers en datum; "afstand tot het volgende water"; stadsgidsen voor bevoorrading | ja, langs vaste trails | in de stadsgidsen, met de hand | nee, de trail ligt vast |
| **Gaia GPS** | Kaartlagen (NatGeo-POI's met bevoorrading en restaurants, hydrografie, bronnen) | nee, kaartlaag | niet gevonden | nee |
| **Outdooractive** | Zoeken naar hutten, bezienswaardigheden; hutten met openingsperiode en prijs | niet gevonden | hutten: ja (seizoen) | niet gevonden |
| **HiiKER** | Grote POI-database; je zet zelf punten voor bevoorrading, water, lunch; melding als je bij een punt komt; route splitsen in dagen | met de hand | niet gevonden | nee |
| **Strava** | Laag met water, toiletten, cafés, fietsenmakers (deels OSM, deels populariteit); "Route hierheen" | nee, kaartlaag | niet gevonden | nee |
| **Garmin (Up Ahead)** | Komende punten per categorie (eten, tank, rustplaats) met afstand langs de koers | ja | nee | nee |
| **Ride with GPS** | Punten op de route met soort (o.a. buurtwinkel, water), met de hand gezet | met de hand | nee | nee |
| **WhatsAround, route-report, gpx-poi-enricher, PitStopper** | GPX inladen, OSM-winkels en water binnen een straal (1–50 km), lijst op afstand | ja | nee | nee |
| **UltraPace** (roadbook voor bikepacking) | Supermarkten en water langs een GPX, offline | ja | ja | nee |

Wat daaruit volgt:

- **Het patroon is "laat zien, de loper rekent".** Alle apps tonen punten; de loper legt zelf de verbinding tussen
  dag, tijd en voorraad. Op Amerikaanse trails doen lopers dat in spreadsheets en met postpakketten
  (bevoorradingsgidsen van The Trek en de CDT Coalition).
- **De goede ideeën om over te nemen**: FarOut's "afstand tot het volgende water/eten" als vaste maat en de datum bij
  elke melding van een loper (hoe vers is dit?); komoot's lijst van komende punten tijdens het lopen; Garmin's
  indeling per categorie; UltraPace's openingstijden in het roadbook.
- **Waar niemand iets mee doet (niet gevonden)**: (1) openingstijden afzetten tegen het moment dat jij langskomt,
  (2) de dagindeling of de nachten kiezen met bevoorrading als voorwaarde, (3) eerlijk zeggen wat een
  boodschappenomweg kost aan natuur. Dat zijn precies de drie dingen die Paadjes al bijna kan, omdat het een
  aankomsttijd per km, een DP over nachten en een gidsscore heeft.
- **De wiskunde is bekend**: "kom nooit zonder brandstof en rij zo goedkoop mogelijk" is het *gas station problem*
  (Khuller, Malekian en Mestre, 2007): het kortste pad van A naar B met tankstops is in polynomiale tijd op te lossen.
  Voor ons is de "tank" het aantal dagen eten of km water dat je meedraagt, en de "prijs" het groene verlies.

## 3. De data in Nederland (gemeten)

Gemeten op de graaf `nl20261209-r4` (OSM-stand 8 dec 2026): de POI-laag en de punten in de 1.687 graafblokken.
Overpass en Geofabrik waren vanuit deze omgeving niet bereikbaar (de verbinding brak steeds af, ook na het
toestaan; de Overpass-spiegels gaven een fout aan hun kant); de release-bijlage op GitHub wel. Daardoor zijn
boerderijwinkels en buurtwinkels niet apart geteld en is de versheid (`check_date`) niet gemeten. Openingstijden gelezen met de npm-bibliotheek `opening_hours` (3.x), provincies van PDOK
(bestuurlijke gebieden), Natura 2000-gebieden uit de routekwaliteitsset `natura2000-v1` (PR #43).

### 3.1 Supermarkten en openingstijden

| Maat | Uitkomst | Hoe bekend |
| --- | --- | --- |
| Supermarkten (`shop=supermarket`) | 4.846 (4.819 punten, 27 vlakken) | gecontroleerd |
| Met `opening_hours` | 3.661 (75,5%) | gecontroleerd |
| Daarvan leesbaar | 3.661 (100%) | gecontroleerd |
| Op zondag (ergens) open | 84,0% | gecontroleerd (zondag 16 mei 2027) |
| Maandag 08:00 open / maandag 19:30 open | 87,0% / 86,9% | gecontroleerd |
| Zaterdag 17:30 open | 95,8% | gecontroleerd |
| Noemt feestdagen (`PH`) | 3,2% | gecontroleerd |
| Merken (top) | Albert Heijn 1.020, Jumbo 687, Aldi 473, Lidl 440, PLUS 435, Spar 167, Dirk 132 | gecontroleerd (eerste woord van de naam) |
| Hoe volledig is 4.846 tegenover de werkelijkheid? | niet bekend; een officiële telling voor 2025–2026 niet gevonden | onbekend |

Zondag per provincie (aandeel van de winkels mét openingstijden dat op zondag opengaat):

| Provincie | Supermarkten | Met openingstijden | Zondag open |
| --- | ---: | ---: | ---: |
| Limburg | 311 | 83% | 92% |
| Noord-Holland | 808 | 77% | 91% |
| Noord-Brabant | 708 | 70% | 90% |
| Groningen | 184 | 86% | 89% |
| Drenthe | 163 | 63% | 88% |
| Flevoland | 109 | 84% | 85% |
| Zuid-Holland | 924 | 76% | 82% |
| Utrecht | 338 | 82% | 82% |
| Fryslân | 236 | 82% | 81% |
| Overijssel | 330 | 74% | 78% |
| Gelderland | 590 | 69% | 72% |
| Zeeland | 139 | 79% | 67% |

Dat past bij de Winkeltijdenwet: zondag is in principe dicht en elke gemeente beslist zelf over ontheffing (bron in
§7). **Aanname**: winkels zonder `opening_hours` zijn vaker kleine of dorpswinkels, dus de echte zondagsopenstelling
ligt eerder lager dan 84%. Feestdagen staan bijna nergens in de data: Paadjes moet zelf weten wanneer het
Hemelvaart of Tweede Pinksterdag is en dan "misschien dicht" zeggen.

### 3.2 Winkels en water in de graafblokken

| Soort (in de blokken) | Aantal | Opmerking |
| --- | ---: | --- |
| horeca (café, restaurant, snackbar, kroeg, bar, ijs) | 37.485 | |
| winkel (supermarkt, buurtwinkel, bakker) | 10.283 | geen onderscheid tussen de drie, geen openingstijden |
| tank | 3.913 | |
| water (`amenity=drinking_water`) | 2.779 | `water_point` en kranen met `drinking_water=yes` alleen in de POI-laag |
| toilet | 2.582 | |

De blokken lezen alleen OSM-punten (nodes), geen vlakken. Dat kost bijna niets: van de 4.846 supermarkten hebben
er maar 22 (0,5%) geen winkelpunt binnen 80 m in de blokken (gecontroleerd).

Drinkwater in de POI-laag: 3.007 punten (2.770 `drinking_water`, 130 `water_point`, 105 kranen, 2 fonteinen).
Maar 10% heeft `seasonal`, 3% `opening_hours`. **Aanname** (en al genoemd in KAMPEERPLANNER.md): in de winter staan
veel kranen dicht zonder dat het in de data staat.

**RIVM-kaart "Openbare drinkwaterkranen"** (publiek domein volgens data.overheid.nl; WFS-laag
`alo:rivm_drinkwaterkranen_actueel`, opgehaald 11 dec 2026, gecontroleerd):

| Maat | Uitkomst |
| --- | --- |
| Tappunten bij het RIVM | 3.427: 3.159 "Regulier, 24-7 open", 166 "Alleen overdag bereikbaar", 102 "Storing" |
| RIVM-punten met een OSM-drinkwaterpunt binnen 50 m | 2.491 (73%) |
| OSM-punten met een RIVM-punt binnen 50 m | 2.512 (84%) |
| Werkende RIVM-punten die niet in OSM staan (> 50 m) | **903** |

De twee bronnen overlappen grotendeels, maar het RIVM voegt 903 werkende kranen toe en zegt per kraan of hij
storing heeft of alleen overdag open is: precies de status die OSM mist. In de natuur scheelt het merkbaar (zie
§3.3).

### 3.3 Hoe ver is de winkel vanuit de natuur?

Rooster van 1 km over de 72 Natura 2000-gebieden uit de routekwaliteitsset (2.820 punten), per punt de afstand
**hemelsbreed** tot het dichtstbijzijnde punt van elke soort. Lopen is langer; **aanname** factor 1,3 (dezelfde als
`REEKS.factor`).

| Dichtstbijzijnde… | Mediaan | 90% binnen | ≤ 1 km | ≤ 2 km | ≤ 3 km | ≤ 5 km |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| supermarkt | 2.874 m | 5.057 m | 6% | 27% | 53% | 90% |
| winkel (super, buurt, bakker) | 2.391 m | 4.488 m | 10% | 39% | 67% | 94% |
| horeca | 1.277 m | 2.588 m | 36% | 79% | 95% | 100% |
| drinkwater | 2.711 m | 5.710 m | 10% | 33% | 56% | 85% |
| water of winkel | 1.976 m | 3.755 m | 17% | 51% | 78% | 98% |
| water, winkel of horeca | 1.202 m | 2.464 m | 39% | 81% | 95% | 100% |
| drinkwater, OSM + RIVM (zonder storing) | 2.291 m | 4.638 m | 12% | 41% | 68% | 92% |

- Verst van een supermarkt (mediaan in het gebied): Mantingerzand 6,2 km, Bargerveen 5,4 km, Rottige Meenthe 5,3 km,
  Fochteloërveen 5,2 km, Drents-Friese Wold 4,5 km, Oostvaardersplassen 4,5 km. Het noordoosten dus.
- Dichtst bij: Bossche Broek, Lingegebied, Polder Westzaan, Roerdal, Zwanenwater (1,1–1,4 km).
- Campings (3.129 in OSM): mediaan 2,1 km tot een supermarkt, 15% binnen 1 km, 48% binnen 2 km. Een winkeltje op de
  camping zelf zit niet in deze telling (**niet gemeten**; in OSM vaak niet apart ingetekend).
- Ter controle één steekproef via de komoot-koppeling bij de Kampina (Oisterwijk): in 4 km elf horecazaken en één
  tappunt, geen supermarkt. Dat klopt met het beeld hierboven.

**Wat dit betekent**: in Nederland kost een boodschap vanuit de natuur typisch 2–4 km heen en terug extra, en
bijna nergens meer dan 10 km. Je hoeft dus zelden ver van het groen af; het gaat om kiezen *welke* dag en *welke*
winkel, zodat het groene verlies klein blijft. Voor water is horeca de grote kracht van Nederland, mits open.

## 4. Hoe Paadjes het beter kan

### 4.1 Uitgangspunten

1. **Groen blijft de standaard.** Zonder keuze verandert er niets aan de route; je krijgt alleen betere informatie.
2. **Een voorwaarde, geen voorkeur.** "Hoogstens 2 dagen eten mee" of "hoogstens 15 km zonder water" is een grens.
   Zolang de groenste tocht daaronder blijft, kost het niets. Pas als hij erover gaat, zoekt de planner de
   goedkoopste aanpassing. Een gewicht dat elke dag een beetje richting dorp trekt zou de gidsscore overal
   aantasten.
3. **Eerst kijken wat er al ligt.** De goedkoopste bevoorrading is er een die je al passeert, of die bij de nacht
   ligt (zonder rugzak, 's avonds of 's ochtends). Pas daarna een omweg overdag.
4. **Open als jij er bent.** Elke winkel en elk horecapunt krijgt "open", "dicht" of "onbekend" op jouw datum en
   aankomsttijd. Onbekend is eerlijk onbekend, geen risico-taal.
5. **Laat de prijs zien.** Elke omweg komt met km, natuurverlies en de naam van de winkel, en je kiest zelf.

### 4.2 De keuze in de planner

Eén regel bij de tocht, standaard op *Waarschuw*:

| Keuze | Wat de planner doet |
| --- | --- |
| **Alles mee** | geen meldingen over eten (wel over water) |
| **Waarschuw** (standaard) | groenste tocht; melding en paklijst met openingstijden en winkels bij de nachten |
| **Plan langs winkels** | groenste tocht die aan de grens voldoet: hoogstens *N* dagen eten mee (standaard 2) |

Plus de bestaande grens voor water (`waterKm`, 15 km), nu alleen met punten die op dat moment water geven.

### 4.3 Hoe het rekent (in volgorde, goedkoopste eerst)

1. **Kandidaten per dag.** Voor elke dag: winkels binnen 500 m van de route (zoals nu) plus winkels binnen
   ~1,5 km lopen van de slaapplek van die avond en de ochtend erna. Per kandidaat het moment dat je er bent (vertrek +
   tempo × km, uit `dagTijden`), voor de nacht "aankomst tot 21:00" en "vertrek vanaf 08:00".
2. **Open of niet.** `opening_hours` uit de POI-laag (koppelen op `osm`-id of afstand < 80 m), gelezen met dezelfde
   regels als `seizoen.js`, plus een vaste lijst Nederlandse feestdagen. Supermarkt, buurtwinkel en bakker apart
   houden: alleen een supermarkt of buurtwinkel telt als "bevoorrading voor meer dagen"; een bakker telt als lunch.
3. **Past het al?** Tel de dagen tussen twee open bevoorradingspunten. Zit alles onder *N*: klaar, geen routewijziging.
4. **Zo niet, de goedkoopste aanpassing**, in deze volgorde:
   - **Een andere nacht** in `reeks.js`: de DP krijgt een extra toestand "dagen sinds laatste winkel" (0…*N*), zodat
     een camping bij een winkel vanzelf wint als het anders niet past. Rekenwerk wordt *N*+1 keer zoveel; met
     *N* = 2 of 3 is dat klein (**aanname**, niet gemeten).
   - **Een omweg overdag**: voor de dag in het gat de route via de beste winkel rekenen (een via-punt), en kiezen op
     *groene meerkost* = verlies aan gidsscore + extra km. Dit is het *gas station problem* op dagschaal.
5. **Laten zien als variant.** De bestaande varianten (grijze lijn met een letter) krijgen er een bij:
   "B: met boodschappen, +1,8 km, natuur 61% → 55%, Jumbo Oisterwijk, open tot 20:00". De groenste blijft A.

### 4.4 Wat je op het scherm ziet (voorbeeldteksten, nog door `ux-copy`)

- In de melding: "Eerste open supermarkt pas op dag 3 (zondag zijn ze hier dicht). Neem eten mee voor 2 dagen, of
  kies variant B met boodschappen op dag 1 (+1,8 km)."
- Bij een nacht: "Supermarkt op 1,2 km van de camping: Albert Heijn Ommen, open tot 20:00."
- Bij onbekend: "Openingstijden niet bekend in OpenStreetMap. Kijk op de site van de winkel."
- Paklijst: "Eten voor 2 dagen mee (dag 1 en 2)" naast "Genoeg water voor dag 2".
- Onderweg (later, net als komoot en Garmin): "Volgende water: 6 km, café De Rode Lelie (open). Volgende winkel:
  14 km."

### 4.5 Water apart en eerlijker

- Horeca telt als water **alleen als hij open is** op jouw tijd; toilet en tankstation tellen niet meer stilzwijgend
  mee (tankstation wel als winkel met beperkt aanbod, **aanname**).
- November tot en met maart: kranen zonder `seasonal=no` worden "misschien dicht", zoals de campings nu.
- RIVM-tappunten (publiek domein) bij de graafbouw toevoegen, met eigen bronvermelding: 903 werkende kranen erbij,
  in de natuur gaat de mediane afstand tot water van 2,7 naar 2,3 km en "binnen 3 km" van 56% naar 68% (§3.2, §3.3).
  Kranen met "Storing" tellen niet, "Alleen overdag" alleen tussen zonsopgang en zonsondergang. De RIVM-laag wekelijks
  mee laten lopen in `graaf.yml`, zodat een storing snel doorkomt (**aanname**: het RIVM werkt de status bij; de
  laag heet "actueel", hoe vaak hij verandert is niet gemeten).

### 4.6 Ook voor hardlopers

Bij rondjes en A naar B boven ~20 km: optie "langs water" met dezelfde logica in het klein (hoogstens X km zonder
open waterpunt). **Aanname** dat dit gewenst is; de vraag ging over langere tochten.

## 5. Voorgestelde fasen

| Fase | Wat | Raakt de route? | Testen |
| --- | --- | --- | --- |
| **1. Beter melden** | *N* zelf in te stellen (§6); openingstijden in de blokken (of koppeling met de POI-laag); open/dicht/onbekend op jouw tijd; supermarkt, buurtwinkel en bakker apart; winkels bij de nacht; water en eten gescheiden; tekst `droogsteStuk` laten kloppen; feestdagen | nee | unit-tests in `tests/`; gidsscore ongewijzigd (moet exact gelijk blijven) |
| **2. Plan langs winkels** | de keuze uit §4.2; DP-toestand in `reeks.js`; omweg-variant overdag | alleen als je het aanzet | routecheck + routekwaliteitslus met en zonder de keuze |
| **3. Water en onderweg** | RIVM-tappunten, wintermodus voor kranen, "volgende water/winkel" in de navigatie, rondjes met water | nee | unit-tests, Playwright vlak voor live |

### 5.1 Inpassen in de routekwaliteitslus (PR #43)

- **Standaard blijft groen, en dat wordt bewaakt**: met de keuze uit moet de gidsscore van elke tocht in de vaste set
  exact gelijk blijven (ratel). Zo kan bevoorrading nooit stiekem de standaardroutes grijzer maken.
- **Nieuwe maat per tocht**: *bevoorradingsgat* (langste reeks dagen zonder open supermarkt of buurtwinkel) en
  *watergat* (langste stuk zonder open waterpunt).
- **Nieuwe gevallen**: de 71 etappe-gevallen uit `natura2000-v1` plus een paar meerdaagse in het noordoosten
  (Drents-Friese Wold, Fochteloërveen, Bargerveen) met *Plan langs winkels* aan, ook met een zondag erin.
- **Poort voor fase 2**: met de keuze aan moet elk geval aan de grens voldoen, en mag de gidsscore per tocht hoogstens
  een vast aantal punten zakken tegenover groenst (voorstel: 5, **aanname**, eerst meten). De verkenner kan
  willekeurig *N* (1–3) en een startdag in de week meenemen.

## 6. Besluiten (11 dec 2026)

1. **Hoeveel dagen eten mee: zelf instellen.** De loper kiest *N* bij de tocht (1, 2, 3 of meer); de planner begint
   op 2 tot je iets kiest.
2. **Een buurtwinkel telt als bevoorrading, een bakker niet.**
3. **Boerderijwinkels en automaten tonen, niet meetellen**, omdat het aanbod onvoorspelbaar is. Ze komen op de kaart en in de lijst bij de dag als "klein, onbekend aanbod", maar breken een reeks dagen zonder
   winkel niet.

## 7. Bronnen

Apps en tools:

- FarOut, functies: https://faroutguides.com/features/ ; App Store: https://apps.apple.com/us/app/farout-hike-bike-paddle/id605447532
- komoot, POI's uit OSM (help): https://support.komoot.com/hc/articles/10194677488026 ; meerdaagse planner:
  https://www.komoot.com/premium/multiday-planner ; review: https://bikerumor.com/2019/09/27/komoot-goes-premium-with-tour-specific-weather-forecasts-exclusive-discounts-more-maps/ ;
  BikeRadar: https://www.bikeradar.com/advertising-feature/komoot-bikepacking-collections/
- HiiKER, waypoints: https://blog.hiiker.app/2024/09/12/planning-a-long-distance-hike-with-hiikers-waypoints-functionality/ ;
  meldingen: https://support.hiiker.app/?p=3363 ; App Store: https://apps.apple.com/us/app/hiiker/id1470810597
- Gaia GPS, help: https://help.gaiagps.com/hc/en-us/articles/1500006593982 ; blog: https://blog.gaiagps.com/?p=3633
- Outdooractive, App Store: https://apps.apple.com/us/app/id1364846172
- Strava, POI's: https://support.strava.com/hc/en-us/articles/4420443741453 ; https://www.techradar.com/news/strava-now-helps-you-find-a-public-toilet-or-water-fountain-during-a-run-or-ride
- Garmin Up Ahead: https://www8.garmin.com/manuals/webhelp/GUID-CA7AA54D-CB83-4144-9D67-F6EFCC67D442/EN-US/GUID-FE51C4B3-18C1-4988-AE67-F4F61D20CE02.html
- Ride with GPS, POI-soorten: https://ridewithgps.com/api/v1/doc/reference/points_of_interest
- route-report: https://github.com/cmosig/route-report ; gpx-poi-enricher: https://pypi.org/project/gpx-poi-enricher/ ;
  PitStopper: https://wiki.openstreetmap.org/wiki/PitStopper ; UltraPace: https://ultrapace-site.pages.dev/
- cycle.travel forum over winkels langs de route: https://cycle.travel/forum/thread/7113
- Bevoorrading op Amerikaanse trails: https://thetrek.co/pacific-crest-trail/the-ultimate-pct-resupply-strategy-for-2026/ ;
  https://cdtcoalition.org/best-practices-for-resupplying-on-the-cdt/

Data en regels in Nederland:

- RIVM, openbare drinkwaterkranen: https://data.overheid.nl/dataset/30660-openbare-drinkwaterkranen
- Winkeltijdenwet en zondag: https://www.rechtspraak.nl/organisatie-en-contact/organisatie/college-van-beroep-voor-het-bedrijfsleven/nieuws/verzoek-langere-zondagsopening-van-zeven-supermarkten-terecht-afgewezen ;
  https://eerstekamer.nl/overig/20170103/evaluatie_winkeltijdenwet/document
- PDOK, bestuurlijke gebieden: https://api.pdok.nl/kadaster/bestuurlijkegebieden/ogc/v1

Algoritme:

- Khuller, Malekian, Mestre, *To fill or not to fill: the gas station problem* (ESA 2007): https://www.cs.umd.edu/projects/gas/ ;
  sneller: https://arxiv.org/abs/1706.00195

### Hoe gemeten

Graaf `graaf-nl20261209-r4.tar` uit de release, uitgepakt buiten de repo. Supermarkten en drinkwater uit
`poi/supermarkten.json` en `poi/drinkwater.json`; punten uit de JSON-kop (`pois`) van elk `.npg.gz`-blok, ontdubbeld
op soort en positie. Openingstijden met `opening_hours` 3.x (land NL), gemeten op zaterdag 15, zondag 16 en maandag
17 mei 2027. Provincie per punt met punt-in-veelhoek op de PDOK-provinciegrenzen. Natura 2000: rooster van 0,009°
(breedte) × 0,0144° (lengte), ongeveer 1 × 1 km, binnen de ringen uit `tools/routekwaliteit/sets/natura2000-v1.json`;
afstanden hemelsbreed. De scripts zijn wegwerpwerk en staan niet in de repo; met deze beschrijving zijn ze in een
half uur na te maken.

## 8. Fase 1 gebouwd (12 dec 2026)

Wat er nu in de planner zit (de route zelf verandert niet; gidsscore en routecheck zijn dus niet geraakt):

- **Openingstijden op jouw moment.** `public/kamperen/winkels.js` leest het gangbare deel van OSM `opening_hours`
  (weekdagen, tijden, `off`, `PH`, `24/7`, komma's tussen regels) en zet dat af tegen je datum en de geschatte tijd
  waarop je bij de winkel bent. Gemeten op de 3.661 supermarkten met openingstijden: **99,3% leesbaar**, en daarvan
  geeft 99,9% hetzelfde antwoord als de npm-bibliotheek `opening_hours` op 35 vaste momenten in een gewone week. Wat
  niet leesbaar is (maanden, opmerkingen) heet "openingstijden onbekend", niet "dicht".
- **Feestdagen**: Pasen, Koningsdag, Hemelvaart, Pinksteren, Kerst en Nieuwjaar worden berekend; zonder `PH`-regel
  zegt de planner "misschien dicht".
- **Supermarkt en buurtwinkel tellen, bakker en kleine winkel niet** (§6). Een winkelpunt langs de route wordt een
  supermarkt als er een supermarkt uit de POI-laag binnen 80 m ligt; anders beslist de naam. Nieuwe grafen dragen het
  soort winkel zelf mee (`bron_pbf.py` → `bouw.mjs` → `blokgraaf.js`, vijfde veld `sub`).
- **Winkels bij de slaapplek**: supermarkten tot 1,5 km van de nacht tellen als ze na aankomst (tot 21:00) of voor
  het vertrek van de volgende dag open zijn.
- **Instelling** "Eten mee voor hoogstens" (1–5 dagen, standaard 2, of "Alles mee, geen melding") onder Meer
  instellingen. De melding komt pas als de langste reeks dagen zonder open winkel langer is.
- **Water eerlijker**: toilet en tankstation tellen niet meer als waterpunt; de tekst zegt "zonder kraan, winkel of
  café".
- **Dagpaneel**: een blok Boodschappen met de winkels van die dag, wanneer je er bent en of ze dan open zijn; in de
  checklist "Eten mee voor N dagen" als dat nodig is.

Nagelopen op de Brabant-tocht uit de testset met een zondag erin (11–14 juni 2027, NL-graaf): dag 3 (zondag) noemt
Nettorama en Jumbo in Gilze rond 13:00, open tot 18:00; dag 1 komt alleen langs een bakker en telt dus niet.

![Dag 3 op de telefoon (thema Bos)](bevoorrading/telefoon-donker-dag3.png)
![Dag 3 op de computer](bevoorrading/desktop-licht-dag3.png)
![De instelling onder Meer instellingen](bevoorrading/desktop-licht-instelling.png)

Nog niet (fase 2 en 3): de route of de nachten aanpassen om langs een winkel te komen, RIVM-tappunten in de graaf,
boerderijwinkels op de kaart.
