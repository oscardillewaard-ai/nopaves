# Grensstrook: de graaf een stukje over de grens

Status: **gebouwd in CI** (graaf `nl20261212-r7`, 12 december 2026); live zodra de PR met `goedgekeurd.txt` erin zit. Doel: de Paadjes-router ook bij de grens laten rekenen,
zodat de app daar niet terugvalt op BRouter.

## Waarom

De graaf voor heel NL stopt bij de landsgrens. Een A-naar-B-route gebruikt de eigen router alleen als de hele
zoekellips (1,4 × de afstand + 600 m) binnen de graaf valt (`nopaveDekt` in `public/bronnen.js`). Bij de grens
lukt dat niet, dus rekent BRouter. In de brede testset (`natura2000-v1`, routelus) waren dat 6 van de 71 etappes,
alle zes bij de grens: Buurserzand, Maasduinen, Brunssummerheide, Geuldal, Springendal en Engbertsdijksvenen.
Werd de eigen router daar geforceerd, dan bleef hij aan de Nederlandse kant en scoorde hij lager.

Ook de randblokken zelf (de blokken die NL en buitenland delen) bevatten tot nu toe alleen de Nederlandse wegen.

## Wat er verandert

- `tools/graaf/grensstrook.mjs` kiest de blokken (zoom 12, zo'n 6 × 6 km): elk blok met een meetpunt (raster van
  9 × 9) dat buiten de provincies ligt, binnen 10 km van een provincie, en in België, Noordrijn-Westfalen of
  Nedersaksen (de Geofabrik-polygonen). Daarmee vallen de randblokken erin en de zee erbuiten.
- De workflow `Graaf heel NL` (`.github/workflows/graaf-nl.yml`) haalt de drie extracten (Geofabrik, anders
  openstreetmap.fr), knipt de strook uit elk extract én uit het NL-extract (hele wegen), voegt ze samen en
  houdt per object de nieuwste versie (`osmium time-filter`). De strook wordt gebouwd als dertiende "provincie".
- `samenvoeg.mjs` voegt de strook samen met de provincies zoals een provincie: de randblokken worden aangevuld,
  de nieuwe blokken komen erbij, en het manifest krijgt het veld `grensstrook` (breedte, blokken, wegstukken).
- De app verandert niet: een blok in het manifest is een blok dat de router mag gebruiken.

## Wat er over de grens anders is (eerlijk)

| | In NL | In de strook over de grens |
|---|---|---|
| Ondergrond | BGT + OSM | alleen OSM (zoals de app buiten NL al deed met de kaarttegels) |
| Hoogte | AHN | onbekend: het hoogteprofiel trekt daar een rechte lijn tussen de laatste bekende punten |
| Afgesloten paden in natuur | BGT-natuurtoets | geen natuurtoets: een afgesloten pad telt als afgesloten buiten de natuur |
| POI-lagen (water, winkels) | uit het NL-extract | niet in de lagen; wel de waterpunten in de blokken zelf |
| Stations | uit het NL-extract | stations in de strook komen mee in het manifest |

De router zelf kijkt niet naar hoogte (geen klimkosten), dus de routes veranderen daar niet door. Het profiel wel.
Vervolgstap: een open hoogtebron voor de strook in de bouw (bijvoorbeeld de Terrain Tiles op AWS of Copernicus
GLO-30), met een bronvermelding in de app.

## Breedte

Gemeten met de huidige graaf `nl20261209-r4` en de PDOK-provinciegrenzen: voor de zes grens-etappes valt de
zoekellips hooguit 1,5 tot 2,7 km over de grens. 10 km geeft dus ruimte voor de zoekruimte zelf, voor de grotere
ellips die de router neemt bij een grote omweg, en voor langere kampeeretappes langs de grens.

Aantal blokken (geschat met een ruwe polygoon voor het buitenland, de echte telling staat in de workflow):
5 km 278, 10 km 378 (waarvan 172 randblokken die al bestonden), 15 km 469.

De echte telling (workflow-run 6 en 7, met de Geofabrik-polygonen): 413 blokken gekozen, waarvan 394 met wegen.

## Metingen (12 december 2026)

Alles gecontroleerd tenzij er "aanname" staat. Voor = graaf `nl20261209-r4` (nu live), na = `nl20261212-r7`.

| | voor | na |
|---|---:|---:|
| Blokken | 1.676 | 1.891 (+215 nieuw, 391 randblokken waarvan 167 door de strook aangevuld) |
| Wegstukken | 14,51 mln | 17,25 mln (+19%) |
| Graaf gzip | 156 MB | 179 MB (+15%); release-bijlage 189 MB |
| Stations in het manifest | 605 | 758 (+153 over de grens, waarvan 92 als trein gemarkeerd) |
| Bouw van de strook in CI | | 8 min (parallel met de provincies; hele run 43 min, was 47) |
| Downloads erbij in CI | | België, NRW, Nedersaksen: zo'n 10 min |

**Vaste set van de routelus** (`natura2000-v1`, 221 rondjes en etappes, zonder tochten; zelfde code, alleen de graaf
anders): via BRouter 6 → 0, fouten 0 → 0, gemiddelde gidsscore 67,97 → 68,31. 194 van de 221 gevallen precies gelijk.

| Grens-etappe | voor (BRouter) | na (eigen router) | deel buiten NL na |
|---|---:|---:|---:|
| Engbertsdijksvenen | 32,3 | 36,9 | 0% |
| Maasduinen | 99,2 | 99,0 | 0% |
| Brunssummerheide | 49,3 | 56,3 | 0% |
| Buurserzand & Haaksbergerveen | 74,3 | 74,6 | 0% |
| Geuldal | 68,8 | 78,5 | 18% (was 12%) |
| Springendal & Dal van de Mosbeek | 62,9 | 65,5 | 0% |
| *gemiddeld* | *64,5* | *68,5* | |

Opvallend: BRouter liep bij vijf van de zes niet door het buitenland. De winst komt vooral doordat de eigen router
daar nu mag rekenen, en de randblokken compleet zijn. De grootste winst buiten deze zes: Landgoederen Oldenzaal
(etappe, al eigen router) 36,4 → 46,9, die nu om Losser heen loopt over een pad aan de Duitse kant van de Dinkel.

Rondjes bij de grens (14 veranderd): 10 hoger (grootste: Roerdal 20 km 51,8 → 70,7, Springendal 10 km 85,7 → 94,0,
Meinweg 94,5 → 100), 4 lager: Geuldal 10 km −0,9, Bargerveen 20 km −3,6, Maasduinen 10 km −4,7 en Brunssummerheide
20 km −5,5. Die laatste is op de maat van de app beter (verhard 16% → 10%, drukke weg 0,5 → 0 km), maar verliest alle
punten voor de vorm (een lusje; de router kijkt nog niet naar vorm, dat doet de routelus in een eigen ronde).

Van de 27 veranderde gevallen liggen er 22 bij de grens. De andere vijf (Polder Westzaan +0,1, Vlijmens Ven −1,0,
Lingegebied +2,7, Regte Heide +4,3, Leenderbos +0,3) komen vermoedelijk door nieuwere OSM-data: 248 blokken die niets
met de strook te maken hebben, zijn net anders (een paar wegstukken meer of minder), de rest is byte voor byte gelijk.

**Routecheck** (12 vaste tochten): 11 gelijk; Brabant-poort groen. Ermelo–Nijmegen kiest andere nachten (dag 1 en 2
langer, natuur 67% → 76%, drukke wegen 2,0 → 2,3 km, geen nieuwe fout). Met dezelfde nachten is hij gelijk op dag 2
na (27,5 → 26,7 km). Oorzaak: OSM-wijzigingen rond Ermelo (de blokken daar hebben net andere wegstukken), niet de strook.

Kaartbeelden (voor en na): `docs/grensstrook/`.

## Kenmerken per weg (alleen op verzoek)

Op vraag van de routelus kan de bouw per weg ook `bicycle`, `mtb`, `mtb:scale`, `route_mtb=yes` en
`route_hiking_lwn/rwn/nwn/iwn=yes` bewaren (`KENMERKEN=1` voor `bron_pbf.py`, of de keuze `kenmerken` in de workflow).
Proefgraaf `nl20261212-r6` heeft ze. Ze staan standaard uit, want gemeten op de vaste set veranderen ze routes, ook ver
van de grens (Oostvaardersplassen rondje 20 km: 81,1 → 67,0): de analyse in de app deelt een route op in stukken met
dezelfde tags, en meer verschillende tags geven andere stukken. De routelus past de app daarop aan (PR 43); daarna
kunnen ze aan.
