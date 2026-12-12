# Grensstrook: de graaf een stukje over de grens

Status: **gebouwd in CI, nog niet live** (december 2026). Doel: de Paadjes-router ook bij de grens laten rekenen,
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

## Metingen

Zie de pull request (graafgrootte, bouwtijd, scores van de grens-etappes voor en na).
