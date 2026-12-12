# Kant-en-klare tochten per park

Een vaste selectie tochten die je kunt kiezen in plaats van zelf plannen: per nationaal park een paar kampeertochten
(1, 2 en 3 nachten) en dagrondjes, gemaakt met de kampeerplanner van ronde 2 en alleen opgenomen als de routecheck
ze goedkeurt.

## Hervatten

Begint een sessie met "ga verder": lees dit bestand en ga verder bij de eerste stap in de status die niet `klaar` is.
Werkbranch: `claude/project-thread-9690u7` (de omgeving dwingt hem af; PR-titel `feat: kant-en-klare tochten`).
Ronde 2 (PR 42) staat op main en is in deze branch gemerged; Oscar liet ons op 11 dec doorgaan zonder op de
merge te wachten. Wijzigingen aan `app.js` en `index.html`: geen (Paadjes bouwt daarop). Volgorde van online zetten
(Oscar, 11 dec): eerst ronde 2, dan Paadjes, dan deze tochten als laatste.

Paadjes (PR 44) staat ook op main en is erin gemerged; de schermen volgen alle zes thema's via de tokens.

De set opnieuw maken (graaf `public/graaf-nl/` lokaal nodig, zie "Keuzes en aannames"):

```bash
python3 -I tools/tochten/gebieden.py /tmp/np/np.json tools/tochten/gebieden-def.json > public/tochten/gebieden.json
NODE_USE_ENV_PROXY=1 node --max-old-space-size=8000 tools/tochten/maak.mjs /tmp/tochten          # alle gebieden, ~25 min
SOORT=lijn-3n node … tools/tochten/maak.mjs /tmp/tochten van-gogh                                  # één soort in één gebied
CHROMIUM_PAD=/opt/pw-browsers/chromium node tools/tochten/beelden.mjs /tmp/tochten                 # kaartbeeld per tocht
node tools/tochten/schrijf.mjs /tmp/tochten t20261211-1 [--zonder id,id]                         # naar public/tochten/
```

(`/tmp/np/np.json`: `https://api.pdok.nl/rvo/nationale-parken/ogc/v1/collections/nationaleparken/items?f=json&limit=50`.)

## Status

| Stap | Status | Toelichting |
|---|---|---|
| T0 Parken en haalbaarheid | klaar | 22 parken uit PDOK, slaapplekken en stations per park geteld (hieronder) |
| T1 Proef met de planner | klaar | belangrijkste les: de planner moet naar het park gestuurd worden |
| T2 Tochtsoorten en keuzeregels | klaar | keuring in `tools/tochten/keuring.mjs`, zie "Wanneer gaat een tocht erin" |
| T3 Dataformaat | klaar | `public/tochten/<versie>/`, zie "Dataformaat" (wat afwijkt van het ontwerp staat erbij) |
| T4 Bladeren in de app | klaar | Kamperen → *Kant-en-klare tochten*; zie "In de app" |
| T5 Generator `tools/tochten/maak.mjs` | klaar | sturen naar het park, kandidaten, keuring, verslag per gebied |
| T6 Proefset 3 gebieden | klaar | Dwingelderveld, Van Gogh, Veluwe; beelden bekeken, Hoge Veluwe-melding erbij |
| T7 Hele set | klaar (ronde 1) | 20 tochten in 9 gebieden, alle beelden bekeken; zie "Resultaat ronde 1" |
| T8 In de app | klaar, PR #45 open | Playwright via de knoppen (desktop en mobiel), schermen, ui-review, code-review verwerkt; wacht op Paadjes (mergevolgorde) en akkoord Oscar |
| T9 Hertoetsen bij een nieuwe graaf | open | test die elke tocht opnieuw rekent en keurt (CI); nu alleen de data-test in `tests/test_kamperen_kant.mjs` |
| T10 Ronde 2 van de set | open | Hollandse Duinen langs de kust, dagrondjes, combitochten; zie "Wat nog kan" |

## T0. Welke parken, en wat past er

Bron: PDOK *Nationale Parken* (OGC API, `api.pdok.nl/rvo/nationale-parken`, publiek domein), opgehaald 11 dec 2026.
**Het zijn er 22, niet 21**: in juni 2026 kwam *Hollandse Duinen* erbij (grens van april 2026). Alle twaalf provincies
hebben minstens één park, dus "per provincie" volgt vanzelf als groepering in de lijst.

Geteld met `tools/tochten/haalbaarheid.py` (ruwe cijfers: `docs/tochten/haalbaarheid-parken.json`): slaapplekken uit
de eigen dataset en de OSM-campinglaag van de NL-graaf `nl20261209-r4` binnen 3 km van de parkgrens, en treinstations
binnen 8 km. "Lengte" is de lange zijde van de kleinste rechthoek om het park.

| Park | ha | Lengte | Groene Boekje / trekkersveld | OSM-campings | Stations ≤ 8 km | Verwachting |
|---|---|---|---|---|---|---|
| Van Gogh | 49.265 | 48 km | 5 / 7 | 82 | 19 | alles |
| Oosterschelde | 37.989 | 43 km | 1 / 2 | 116 | 6 | alles, maar veel dijk en water: verhard is het risico |
| Drentsche Aa | 33.123 | 36 km | 6 / 11 | 70 | 9 | alles |
| Nieuw Land | 28.904 | 34 km | 0 / 0 | 4 | 11 | zwak: weinig slaapplekken, veel water en afgesloten natuur |
| Utrechtse Heuvelrug | 21.319 | 36 km | 2 / 5 | 48 | 36 | alles |
| Hollandse Duinen | 18.134 | 51 km | 1 / 10 | 49 | 23 | alles; samen met Zuid-Kennemerland (4 km ertussen) |
| Weerribben-Wieden | 10.270 | 21 km | 1 / 7 | 50 | 2 | 1 en 2 nachten; veel water |
| De Biesbosch | 8.980 | 18 km | 2 / 3 | 17 | 11 | 1 en 2 nachten; veel water, pontjes |
| Schiermonnikoog | 6.838 | 20 km | 0 / 0 | 3 | 0 | 1 nacht; met Lauwersmeer en de boot meer |
| Lauwersmeer | 6.010 | 12 km | 2 / 1 | 7 | 0 | 1 nacht, of samen met Schiermonnikoog |
| Drents-Friese Wold | 5.552 | 10 km | 1 / 5 | 32 | 0 | samen met Dwingelderveld (ze liggen tegen elkaar) |
| De Hoge Veluwe | 5.105 | 11 km | 1 / 2 | 24 | 5 | samen met Veluwezoom: "Veluwe" |
| Veluwezoom | 5.015 | 11 km | 1 / 1 | 13 | 9 | samen met Hoge Veluwe |
| Duinen van Texel | 4.685 | 24 km | 0 / 6 | 58 | 2 (vasteland) | 1 en 2 nachten, met de boot |
| De Maasduinen | 4.171 | 23 km | 2 / 1 | 30 | 3 | 1 en 2 nachten, lijn langs de Maas |
| Grenspark De Zoom - Kalmthoutse Heide | 3.833 | 8 km | 0 / 0 | 7 | 0 | dagrondjes; het grootste deel ligt in België, waar de graaf (waarschijnlijk) niet komt |
| Dwingelderveld | 3.766 | 11 km | 1 / 5 | 28 | 2 | 1 nacht; meer samen met Drents-Friese Wold |
| Zuid-Kennemerland | 3.568 | 10 km | 1 / 1 | 7 | 12 | samen met Hollandse Duinen |
| De Alde Feanen | 3.374 | 10 km | 1 / 0 | 15 | 4 | 1 nacht en dagrondjes |
| Sallandse Heuvelrug | 2.733 | 7 km | 1 / 3 | 17 | 3 | 1 nacht en dagrondjes |
| De Meinweg | 2.064 | 10 km | 0 / 0 | 4 | 2 | dagrondjes, 1 nacht als er een plek is |
| De Groote Peel | 1.314 | 6 km | 0 / 1 | 4 | 0 | dagrondjes, 1 nacht als er een plek is |

**Wat dit betekent.** Een tocht van 3 nachten is 4 dagen van ~18 km, ruim 70 km. Twaalf van de 22 parken zijn korter
dan 12 km. Vijf tochten per park passen dus alleen in de grote parken. Mijn voorstel:

1. **Tochtgebieden in plaats van losse parken**, waar parken tegen elkaar liggen: *Veluwe* (Hoge Veluwe + Veluwezoom),
   *Drents-Friese Wold en Dwingelderveld*, *Hollandse Duinen en Zuid-Kennemerland*, *Lauwersmeer en Schiermonnikoog*
   (met de boot vanaf Lauwersoog). Elk park blijft vindbaar onder zijn eigen naam.
2. **Een tocht mag buiten het park lopen**, maar we meten hoeveel ervan binnen het park ligt en tonen dat. De drempel
   staat hieronder.
3. **Geen vaste vijf per park.** Wat niet door de keuring komt, komt er niet in. Verwachting: ~70–90 kampeertochten en
   ~60 dagrondjes. Een klein park krijgt eerlijk minder.

Niet gecontroleerd: of de Belgische kant van het Grenspark in de graaf zit (de graaf is per Nederlandse provincie
gebouwd, dus waarschijnlijk niet), en of de OSM-campings echt tenten toelaten.

## T1. De proef: Dwingelderveld

De vijf tochtsoorten met de planner van ronde 2 (commit `b927c0c`), zonder te sturen: start station Beilen (lijn
Beilen → Meppel en Assen → Meppel), 18 km per dag, alle soorten slaapplekken. Script `tools/tochten/proef.mjs`,
uitkomst `docs/tochten/proef/`. "In park" is het aandeel van de km binnen Dwingelderveld of Drents-Friese Wold
(`tools/tochten/inpark.py`).

| Tocht | km per dag | Oordeel | In park | Wat er mis is |
|---|---|---|---|---|
| 1 nacht, heen en terug | 19,4 / 18,1 | waarschuwing | **0%** | terug 56% verhard, 1,5–1,9 km drukke weg |
| 2 nachten, lijn | 15,1 / 18,7 / 19,8 | waarschuwing | **0%** | dag 3 boog 1,7× |
| 2 nachten, rond | 18,0 / 21,6 / 20,5 | **fout** | 22% | 190 m heen en weer, 4,1 km drukke weg |
| 3 nachten, lijn | 19,5 / 17,8 / 22,9 / 16,3 | **fout** | **0%** | dag 3 38% te lang |
| 3 nachten, rond | 20,5 / 17,5 / 21,3 / 13,2 | waarschuwing | 18% | dag 3 boog 1,7× |
| **1 nacht, gestuurd A** | 11,9 / 15,0 | **goed** | **57%** | slapen op Lheederzand, één tussenpunt per dag |
| **1 nacht, gestuurd B** | 16,1 / 19,0 | **goed** | **67%** | slapen op Torentjeshoek, één tussenpunt per dag |

Gemeten in Node op de NL-graaf, één run; rekentijd 1,4–14,6 s per tocht.

**De les**: de planner zoekt een goede route van A naar B of een ring rond je start, maar weet niet dat je *het park*
in wilt. Zonder sturing liep geen enkele tocht voor meer dan 22% door het park, en twee van de vijf vielen af. Met een
slaapplek in het park en één tussenpunt per dag (`etappe.via`, bestaat al in het model) werd het 57–67% park en
foutloos. De generator moet dus sturen (T5).

Wat wel opviel bij de gestuurde tochten: 22% van de km loop je twee keer (heen en terug tussen station Beilen en de
parkrand). Bij "heen en terug via een andere route" is dat de aanloop. Een parkeerplaats aan de rand of een station
dichterbij maakt het kleiner. Kaartbeelden van de proef heb ik niet gemaakt; dat gebeurt bij de proefset (T6).

## T2. Tochtsoorten

| Soort | Model (`kamperen/model.js`) | Begin en eind | Doel |
|---|---|---|---|
| **1 nacht, heen en terug via een andere route** | `modus: 'lus'`, `nachten: 1` | station of parkeerplaats; eind = begin | 2 × 12–18 km |
| **2 nachten, van A naar B** | `modus: 'ab'`, `nachten: 2` | station → station (ov) | 3 × 15–20 km |
| **2 nachten, rondtocht** | `modus: 'lus'`, `nachten: 2` | station of parkeerplaats | 3 × 15–20 km |
| **3 nachten, van A naar B** | `modus: 'ab'`, `nachten: 3` | station → station | 4 × 15–20 km |
| **3 nachten, rondtocht** | `modus: 'lus'`, `nachten: 3` | station of parkeerplaats | 4 × 15–20 km |
| **Dagrondje 10, 15 of 20 km** | gewone app, Rondje | station of parkeerplaats | |

15–20 km per dag volgt de routegids die Oscar als leidraad gaf (alleen de criteria, niets eruit overgenomen).

### De extra ideeën, gewogen

| Idee | Voorstel | Waarom |
|---|---|---|
| Dagrondjes 10/15/20 km | **ja, eerste ronde** | goedkoop (Rondje bestaat), en de kleine parken hebben er het meest aan |
| Ov of auto | **ja**, als veld `komen` | lijn = station naar station; rond = station én, waar het past, een parkeerplaats aan de rand (minder dubbel lopen, zie T1) |
| Seizoen | **ja, maar alleen uit data** | "loopbaar van april tot oktober" uit de openingstijden van de gekozen slaapplekken (veld `open`); onbekend zeggen we eerlijk. Labels als "heide in augustus" niet: de graaf kent geen landgebruik, dat zou een gok zijn |
| Met hond | **later** | campings hebben een hondveld uit OSM (vaak onbekend); regels per natuurgebied hebben we niet. Wel een filter "hond toegestaan op de slaapplekken" als de data er is |
| Weekendtocht | **ja, als filter** | geen eigen soort: 2 nachten met begin en eind met het ov, dag 1 hooguit 12 km (vrijdag na het werk) |
| Grensloos | **nee, nu niet** | de graaf stopt (waarschijnlijk) bij de grens; eerst de graaf uitbreiden |
| *Combitochten* (eigen idee) | **ja**, zie T0 | maakt 2–3 nachten mogelijk rond kleine parken, en Lauwersmeer → Schiermonnikoog met de boot is gewoon een mooie tocht |
| *Eerste keer kamperen* (eigen idee) | **ja, als filter** | 1 nacht, dagen ≤ 12 km, slaapplek met voorzieningen (Groene Boekje of camping, geen paalkampeerplek) |
| *Hertoetsen* (eigen idee) | **ja**, T9 | een nieuwe graaf of verdwenen camping mag een tocht niet stil slechter maken |

### Wanneer gaat een tocht erin

Een tocht komt alleen in de set als **alles** klopt:

1. **Geen fout** in het kwaliteitsrapport (`kamperen/kwaliteit.js`) op geen enkele dag.
2. **Hooguit één waarschuwing** per tocht, en die staat op de kaart van de tocht ("Dag 3 loopt 1,7 km langs een drukke
   weg"). Strenger dan de routecheck, omdat dit onze aanbeveling is en geen eigen plan.
3. **Dagen van 12–22 km** (1 nacht: 10–19 km), het verschil tussen de langste en kortste dag hooguit 8 km.
4. **In het park of gebied**: ≥ 40% van de km (rond en lijn), ≥ 50% (1 nacht); *of* ≥ 25% in het park als de tocht
   ≥ 60% door natuur gaat. Die tweede regel kwam na de proefset: op de Veluwe is het buiten het nationale park ook bos en
   heide (lijn 2 nachten: 29% park, 89% natuur), en zo'n tocht afkeuren zou onzin zijn.
5. **Elke dag minstens 10% natuur** (na het bekijken van de hele set): twee tochten haalden de keuring met één
   waarschuwing "weinig natuur", maar een dag met 0–3% natuur hoort niet in een aanbeveling.
6. **Dubbel lopen**: rondtocht ≤ 10% tussen dagen (zoals `maxOverlap`); heen en terug ≤ 25% (de aanloop).
7. **Slaapplekken**: elke nacht een andere plek, en niet: naturistenterreinen, groepsterreinen, scouting- of
   jeugdterreinen, bungalowparken, plekken zonder naam, en losse twijfelgevallen (`NIET_IDS` in `maak.mjs`, nu één
   clubterrein). De app filtert al op `access` en `group_only`.
8. **Zelf bekeken**: een kaartbeeld per tocht (`tools/tochten/beelden.mjs`), met de hand beoordeeld zoals in de skill
   `nopaves-routecheck`.

Van de goedgekeurde kandidaten per soort gaat de beste door (score: park, natuur, onverhard, dagen rond 17 km, min
waarschuwingen en dubbel lopen), één per soort per gebied.

## Resultaat ronde 1

Gemaakt op 11 dec 2026 met graaf `nl20261209-r4`, 8 kandidaten per soort echt gerekend. **20 tochten in 9 gebieden.**
Alle kaartbeelden zelf bekeken.

| Gebied | 1 nacht terug | 2 n rond | 2 n lijn | 3 n rond | 3 n lijn | Waarom niet meer |
|---|---|---|---|---|---|---|
| Veluwe (Hoge Veluwe, Veluwezoom) | ja | – | ja | ja | ja | rond 2 n: dagen te ongelijk of te lang |
| Drents-Friese Wold en Dwingelderveld | ja | – | – | – | – | rond: te veel dubbel, of dagen door de landbouw |
| Drentsche Aa | ja | ja | – | ja | ja | lijn 2 n afgekeurd na bekijken: dag 3 naar Veendam 3% natuur |
| Van Gogh | ja | – | ja | – | – | lijn 3 n afgekeurd na bekijken (dag 3 0% natuur); rond: weinig natuur tussen de stukken park |
| Utrechtse Heuvelrug | ja | ja | ja | ja | ja | – |
| Hollandse Duinen en Zuid-Kennemerland | ja | – | – | – | – | de generator kiest campings landinwaarts (bollenstreek, Vlietland); zie "Wat nog kan" |
| Duinen van Texel | ja | – | – | – | – | eiland, 1 station aan de overkant |
| De Maasduinen | ja | – | – | – | – | lijn: te weinig in het park |
| Sallandse Heuvelrug | ja | – | – | – | – | klein park: te veel dubbel of te weinig park |
| Weerribben-Wieden, Biesbosch, Alde Feanen, Oosterschelde, Nieuw Land | – | – | – | – | – | veel water: de routes gaan over dijken, straten en verhard |
| Lauwersmeer en Schiermonnikoog | – | – | – | – | – | dagen te lang of door bebouwd; de boot zit niet in de planner |
| Meinweg, Groote Peel, Kalmthoutse Heide | – | – | – | – | – | te klein (of in België) voor een nacht; dagrondjes zouden passen |

Wat bij het bekijken opviel en bewust is blijven staan:
- **Dwingelderveld**: twee lange rechte stukken over de heide. Nagekeken: echte paden (`highway=track`, `foot=yes`).
- **Hoge Veluwe**: tochten die door het park gaan krijgen een melding (toegang met kaartje, poorten sluiten 's avonds);
  het gebied staat als eigen vlak in `gebieden.json`.
- **Utrechtse Heuvelrug** rond 2 en 3 nachten beginnen hetzelfde (zelfde eerste twee nachten); 3 nachten is 2 nachten
  plus een lus via Hollandsche Rading. Prima als keuze, maar geen echt andere tocht.
- **Seizoen**: van de meeste slaapplekken staan geen openingstijden in OSM; de app zegt dan eerlijk "niet bekend".
- **Beginpunten**: veel parkeerplaatsen hebben geen naam ("een parkeerplaats"); de plek staat op de kaart en in de GPX.

Wat ik veranderde na het bekijken: twee tochten eruit (regel 5), een naturistenterrein en een camping zonder naam
vervangen, één clubterrein uitgesloten (Utrechtse Heuvelrug lijn 3 n gaat nu via Duynparc Soest).

### Wat nog kan (T10)

- **Hollandse Duinen langs de kust**: een lijn Den Haag → Zandvoort of IJmuiden door Meijendel, Berkheide en de
  Kennemerduinen ligt voor de hand. Nu kiest de generator landinwaartse campings omdat het park (sinds 2026) ook
  landgoederen en polders omvat. Vervolgstap: per gebied optioneel een *corridor* (kernpunten alleen in een deel van het
  park) in `gebieden-def.json`.
- **Dagrondjes 10/15/20 km** voor de kleine parken (Meinweg, Groote Peel, Kalmthoutse Heide, Sallandse Heuvelrug): met
  Rondje, goedkoop. Nog niet gedaan.
- **Combitochten met de boot** (Lauwersmeer → Schiermonnikoog, Texel vanaf Den Helder): de planner kent veerponten als
  POI-laag, maar plant er niet overheen.
- **Meer kandidaten** (`KANDIDATEN=16`) voor Van Gogh rond en Veluwe rond 2 n: verwachting dat er dan wel een door de
  keuring komt; niet geprobeerd.
- Filters *hond*, *weekend* en *eerste keer* uit "De extra ideeën": de velden staan klaar (seizoen, begin, dagen), de
  filters nog niet.

## T3. Dataformaat

Twee lagen: een kleine index om te bladeren, en per tocht een bestand met de lijnen. Alles statisch onder `public/`,
geen server.

**Zo is het geworden** (afwijkingen van het ontwerp hieronder): `public/tochten/actueel.json` wijst naar de versie;
`public/tochten/gebieden.json` (190 KB) heeft alle 18 gebieden met hun vlakken (PDOK, vereenvoudigd tot 25 m) en de
meldingen; de index (20 tochten, 12 KB) heeft per tocht `seizoen` als 12 tekens (`o` open, `d` dicht, `?` per maand) en
`ondergrond` per dag (aandelen van de vijf klassen). Een tochtbestand (5–14 KB) heeft `beginPunt`, `eindPunt`,
`slaapplekken` met coördinaten (zodat *Deze tocht lopen* ook werkt als de OSM-campings niet geladen zijn), en
`keuring: { datum, oordeel, score, gidsscore, scoreVersie }`. `gidsscore` is de tochtscore van de routekwaliteitslus
(`tools/routekwaliteit/score.mjs`, PR 43), zodat die lus elke tocht wekelijks opnieuw kan rekenen en vergelijken (T9).
Labels (`eerste keer`) en `klim` zitten er nog niet in.

`public/tochten/<versie>/index.json` (verwacht ~40 KB):

```json
{
  "formaat": 1, "versie": "t20270105-1", "graaf": "nl20261209-r4", "gemaakt": "2027-01-05",
  "gebieden": [
    { "id": "dwingelderveld", "naam": "Drents-Friese Wold en Dwingelderveld",
      "parken": ["Drents-Friese Wold", "Dwingelderveld"], "provincies": ["Drenthe", "Friesland"],
      "bbox": [6.22, 52.78, 6.48, 52.95], "omtrek": "gebieden/dwingelderveld.json" }
  ],
  "tochten": [
    { "id": "dwingelderveld-1n-terug-a", "gebied": "dwingelderveld", "soort": "terug", "nachten": 1,
      "km": 35.1, "dagenKm": [16.1, 19.0], "onverhard": 0.81, "inPark": 0.67, "dubbel": 0.22,
      "begin": { "naam": "Beilen", "komen": "ov" }, "eind": null,
      "seizoen": { "van": "04-01", "tot": "10-31", "zeker": false },
      "labels": ["eerste keer"], "waarschuwing": null,
      "bestand": "dwingelderveld-1n-terug-a.json" }
  ]
}
```

`soort`: `terug` (1 nacht heen en terug), `lijn`, `rond`, `dag`. `seizoen.zeker` is `false` als minstens één
slaapplek geen openingstijden heeft.

`public/tochten/<versie>/<id>.json` (gemeten ~100 bytes per km in de proef, dus 3–9 KB per tocht):

```json
{
  "formaat": 1, "id": "...", "graaf": "nl20261209-r4",
  "trip": { "v": 1, "modus": "lus", "start": {...}, "nachten": 1, "dagKm": 18, "komen": "ov",
            "etappes": [ { "slaapplek": "w353519732", "via": [[52.83, 6.42]] }, { "slaapplek": null, "via": [[52.80, 6.40]] } ] },
  "slaapplekken": [ { "id": "w353519732", "naam": "Torentjeshoek", "categorie": "Trekkersveld", "website": "...", "open": "..." } ],
  "dagen": [ { "km": 16.1, "lijn": "<polyline, 5 decimalen>", "klassen": [[0, 1240, "onverhard"], ...], "klim": 40,
               "rapport": { "oordeel": "goed", "waarschuwingen": [] } } ],
  "keuring": { "datum": "2027-01-05", "beeldenBekeken": true }
}
```

Waarom zo:
- **`trip` is gewoon een tocht van de planner**, met de slaapplekken en tussenpunten vast. "Deze tocht lopen" zet hem in
  de planner (`naarLink`), waarna je alles kunt aanpassen zoals bij een eigen tocht. Geen tweede model.
- **De lijnen staan erin**, ook al kan de app ze opnieuw rekenen: wat we gekeurd hebben is precies wat je ziet, en
  bladeren kost geen rekenwerk. De planner rekent pas bij "Deze tocht lopen". Een test controleert dat dat dezelfde km
  geeft (binnen 2%) op dezelfde graaf.
- **Een eigen versie** (`t…`) naast de graafversie: een nieuwe graaf betekent hertoetsen (T9), niet stil vervangen.
- **Parkgrenzen** vereenvoudigd (±20 m) uit PDOK, publiek domein. Teksten over de parken schrijf ik zelf, kort; niets
  overnemen van nationaalpark.nl of de routegids.
- De service worker cachet de index bij installeren en een tochtbestand bij openen (cache `nopaves-tochten`, bestaat al
  voor offline klaarzetten). Namen volgen Paadjes als die overstap eerder klaar is.

## T4. Zo kies je een tocht

**Gebouwd (11 dec)**, in de planner zelf (`public/kamperen/`, geen wijziging aan `app.js` of `index.html`):
- Kamperen opent zoals altijd; onder de uitleg staat *Liever een tocht die al klaarstaat?* met de knop
  *Kant-en-klare tochten*. Wie al een tocht heeft, komt in die tocht.
- Lijst per provincie met per gebied het aantal tochten; filterknoppen *1, 2, 3 nachten* en *Rondtocht, Van A naar B*
  (tik nog eens om uit te zetten). Op de kaart de parkgrenzen gestippeld, aantikbaar.
- Een gebied: rijen met een letter (A, B, …), die letter ook op de kaart bij de neutrale lijnen.
- Een tocht: totaal (km, onverhard, natuur, in het park), per dag een strook met de ondergrond, de nachten met soort en
  website, de ene waarschuwing, meldingen (Hoge Veluwe), het seizoen; *Deze tocht lopen*, *GPX*, *Link*.
- Adres: `?modus=kamperen#kant`, `#kant=<gebied>`, `#kant=<tocht>`; *Deze tocht lopen* geeft de gewone `#tocht=`-link.
- Toestanden: laden, fout met *Opnieuw proberen*. Leeg na filteren: de gebieden zonder passende tocht vallen weg.
- Niet gebouwd uit de schets: *Dichtbij mij*, filter *Komen*, het voorstel naar een ander gebied bij leeg.

De schets van vóór de bouw:

Werkt binnen Kamperen (ronde 2: *Rondje | A naar B | Kamperen | Meer*), in de Veldboek-onderdelen (straks het thema van
Paadjes). Schets; de echte schermen pas na ronde 2 en Paadjes, met `frontend-design`, `no-ui-slop`, reviews en tests.

1. **Kamperen opent met een keuze**: *Kant-en-klaar* | *Zelf plannen*. Wie al een tocht heeft, komt in die tocht (zoals
   nu).
2. **Gebieden**: een lijst per provincie, met per gebied het aantal tochten ("5 tochten, 1–3 nachten"). Op de kaart de
   parkgrenzen als rustige omtrek (nieuw kaarttoken, geen tweede accentkleur). Tik een gebied in de lijst of op de
   kaart. *Dichtbij mij* sorteert op afstand, alleen na een tik (geen gps vanzelf).
3. **Tochten in een gebied**: bovenaan drie korte keuzes: *Nachten* (1, 2, 3, dagrondje), *Vorm* (rond, A naar B),
   *Komen* (ov, auto). Elke tocht is één rij, geen kaart in een kaart: "2 nachten · rondtocht · 58 km", daaronder
   "18 / 21 / 19 km · 82% onverhard · 64% in het park · apr–okt". Op de kaart alle tochten in de neutrale
   alternatief-grijs met een letter; de gekozen in de ondergrondkleuren.
4. **Een tocht**: dag voor dag (van, naar, km, slaapplek met soort en link), de ene waarschuwing als die er is, het
   seizoen. Hoofdknop *Deze tocht lopen*: kies je startdatum, en de planner opent met de tocht; de planner controleert
   dan of de slaapplekken op die data open zijn. Verder *GPX* en *Delen* (link `?modus=kamperen#kant=<id>`).
5. **Toestanden**: *laden* (rijen in grijs, de kaart al bruikbaar); *leeg na filteren* ("Geen tocht van 3 nachten in
   De Groote Peel. Wel in Drents-Friese Wold en Dwingelderveld, 60 km verderop." met de knop daarheen, en *Zelf
   plannen*); *fout of offline zonder cache* ("De tochten konden niet laden." met *Opnieuw* en *Zelf plannen*);
   *ouder dan de kaart* (tocht gemaakt op een oudere graaf: kleine regel "Gekeurd op 5 jan 2027").
6. **Pc**: de drie kolommen van de planner: gebieden en tochten links, kaart in het midden, de tocht rechts.

## T5. De generator

`tools/tochten/maak.mjs` in Node, met dezelfde planner als de app (zoals `tools/routecheck/draai.mjs`):

1. Per gebied: begin-kandidaten (stations ≤ 8 km, parkeerplaatsen aan de rand uit de POI-laag), slaapplekken in en
   ≤ 3 km rond het park, en kernpunten in het park (punten op een raster binnen de grens, ≥ 500 m van de rand).
2. Per soort: plannen zoals de app, daarna sturen: slaapplekken in het park voorrang, en per dag één of twee
   kernpunten als tussenpunt (`via`). Uitstulpingen haalt de planner zelf weg.
3. Elke kandidaat krijgt het rapport plus *in park*, *dubbel* en *seizoen*; de beste per soort en vorm die door de
   keuring komt, gaat door; per gebied hooguit twee tochten per soort.
4. Kaartbeelden met `tools/routecheck/schermen.mjs`, zelf bekijken, en pas dan schrijven naar `public/tochten/`.
5. Snelheid: de proef deed 1–15 s per tocht; met ~10 kandidaten per soort is de hele set in Node ruim binnen een uur.
   Verwachting, niet gemeten.

## Keuzes en aannames

- Per nationaal park, met tochtgebieden waar parken tegen elkaar liggen; provincie alleen als groepering.
- 22 parken (PDOK, juni 2026), niet 21.
- De drempels voor *in park* en *dubbel* zijn een eerste voorstel; na de proefset (T6) kiezen met de beelden.
- Niets uit de routegids of van de websites van de parken overnemen; eigen korte teksten.
- `public/graaf-nl/` (lokaal, uit de release) is nodig voor de generator en staat niet in git.
