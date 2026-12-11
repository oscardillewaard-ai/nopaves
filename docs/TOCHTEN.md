# Kant-en-klare tochten per park

Een vaste selectie tochten die je kunt kiezen in plaats van zelf plannen: per nationaal park een paar kampeertochten
(1, 2 en 3 nachten) en dagrondjes, gemaakt met de kampeerplanner van ronde 2 en alleen opgenomen als de routecheck
ze goedkeurt.

## Hervatten

Begint een sessie met "ga verder": lees dit bestand en ga verder bij de eerste stap in de status die niet `klaar` is.
Werkbranch: `claude/project-thread-9690u7` (de omgeving dwingt hem af; PR-titel `feat: kant-en-klare tochten`).
Afspraak (coordinator, 11 dec): tot ronde 2 (`claude/project-thread-mgm2df`) is samengevoegd alleen ontwerp en
documentatie; geen `app.js`, `index.html` of `public/kamperen/`, en geen echte set tochten. Volgorde van online zetten
(Oscar, 11 dec): eerst ronde 2, dan Paadjes, dan deze tochten als laatste.

## Status

| Stap | Status | Toelichting |
|---|---|---|
| T0 Parken en haalbaarheid | klaar | 22 parken uit PDOK, slaapplekken en stations per park geteld (hieronder) |
| T1 Proef met de planner | klaar | vijf tochtsoorten rond Dwingelderveld; belangrijkste les: de planner moet naar het park gestuurd worden |
| T2 Tochtsoorten en keuzeregels | klaar (ontwerp) | zie "Tochtsoorten" en "Wanneer gaat een tocht erin" |
| T3 Dataformaat | klaar (ontwerp) | zie "Dataformaat" |
| T4 Bladeren in de app (UX) | klaar (ontwerp) | zie "Zo kies je een tocht"; schermen pas na ronde 2 en Paadjes |
| T5 Generator `tools/tochten/maak.mjs` | wacht op ronde 2 | sturen naar het park, kandidaten, keuzeregels, rapport per tocht |
| T6 Proefset 3 gebieden | wacht op T5 | Dwingelderveld, Van Gogh, Veluwe; kaartbeelden zelf bekijken; Oscar laten kiezen of het zo goed is |
| T7 Hele set | wacht op T6 | alle gebieden, alleen wat door de keuring komt |
| T8 In de app | wacht op ronde 2 en Paadjes | Kamperen → Kant-en-klaar, Playwright via de knoppen, schermen, reviews |
| T9 Hertoetsen bij een nieuwe graaf | wacht op T7 | test die elke tocht opnieuw rekent en keurt (CI) |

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
3. **Dagen van 12–22 km** (1 nacht: 10–18 km), het verschil tussen de langste en kortste dag hooguit 8 km.
4. **In het park of gebied**: ≥ 40% van de km (rond en lijn), ≥ 50% (1 nacht). Aanname: deze drempels kies ik na de
   proefset opnieuw, met de beelden erbij.
5. **Dubbel lopen**: rondtocht ≤ 10% tussen dagen (zoals `maxOverlap`); heen en terug ≤ 25% (de aanloop).
6. **Slaapplekken bestaan nog** in de data van de graafversie, en elke nacht is een andere plek.
7. **Zelf bekeken**: een kaartbeeld per dag, met de hand beoordeeld zoals in de skill `nopaves-routecheck`.

## T3. Dataformaat

Twee lagen: een kleine index om te bladeren, en per tocht een bestand met de lijnen. Alles statisch onder `public/`,
geen server.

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

## T5. De generator (na ronde 2)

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
