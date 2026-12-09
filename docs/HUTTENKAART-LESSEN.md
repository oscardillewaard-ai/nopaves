# Nopav.es: lessen uit Huttenkaart (B11)

## Samenvatting

Huttenkaart (`oscardillewaard-ai/huttenkaart`, zelfde eigenaar, MIT) is een pc-eerst planner voor meerdaagse
huttentochten in de Alpen. Voor de kampeerplanner van Nopav.es (tochten over onverhard met legale slaapplekken:
Groene Boekje, trekkersvelden, OSM-campings) heb ik de app gelezen, gerenderd bekeken en de bruikbare rekenkern
overgenomen.

**Bron**: commit `f8ab18c3192cf64dfa6933a6260797fadf3f110c` (v6, 30 nov 2026), read-only gekloond naar
`/home/user/oscardillewaard-ai/huttenkaart`. Gelezen: README, RESEARCH, AUDIT, PROGRESS (vooral "UI-review en
werkwijze op de pc"), CLAUDE.md en de modules hieronder.

**Overgenomen** naar `public/kamperen/` (ES-modules, geen DOM, in Node getest): `seizoen.js`, `boeking.js`,
`voorstellen.js`, `plan.js`, `profielgrafiek.js`, `gpx.js`, `reisgids.js` en de hulpmodule `opmaak.js`. Elk met
een herkomstregel bovenaan en een eigen testbestand: **54 unit-tests groen** (`npm run test:kamperen`),
`oxlint public` groen. De rest van de app is niet aangeraakt.

**Niet overgenomen**: kosten (alle bedragen zijn schattingen), terugweg met Transitous (Nopav.es heeft nog geen
open-source-licentie, een voorwaarde van Transitous), samen bekijken (vraagt een server), en alles wat bij de
Alpen hoort (sneeuw, gletsjers, ferrata's). Zie "Per module" en "Ideeën die we (nog) niet overnemen".

**Twee fouten in Huttenkaart gevonden** (gecontroleerd door de functie te draaien; niet in Huttenkaart opgelost):
1. `seizoen.js` rekent met dag-van-het-jaar en februari van 28 dagen: in 2028 valt 29 februari samen met 1 maart.
   `openInPeriode('Mar 1-Oct 31', '2028-02-29')` geeft `true`, `openInPeriode('Nov-Feb', '2028-02-29')` geeft `false`.
2. "Dec 24-26" (dagen binnen één maand) wordt gelezen als alleen 24 december, en latere regels gaan niet voor
   eerdere: `openInPeriode('Jan-Dec; Dec 24-26 off', '2027-12-25')` geeft `true`.
Beide zijn in de Nopav.es-versie opgelost en getest.

## Gecontroleerd en aanname

Zoals in de andere docs: **gecontroleerd** = in deze sessie zelf gelezen, gedraaid of opgehaald; **aanname** = niet
nagelopen.

- Gecontroleerd: de code en docs van Huttenkaart op `f8ab18c`; de app gerenderd op 1440 × 900 (lokale kopie, zie
  hieronder); de voorwaarden en de NL-bronnen van Transitous (zie "Terugweg"); alle overgenomen modules met tests;
  de reisgids gerenderd met de echte `tokens.css` (Literata en Karla, kleuren van Veldboek) in Chromium.
- Niet gelukt: de live site `oscardillewaard-ai.github.io/huttenkaart/` (de proxy van deze omgeving weigert
  github.io, 403). Daarom een kopie van `public/` met de bootstrap-data (Rosengarten, Dachstein) lokaal geserveerd.
  De kaarttegels (OpenTopoMap, OSM) zijn hier ook geblokkeerd: op de schermafbeeldingen staan de paden en routes
  van Huttenkaart zelf, zonder topografische ondergrond.

## Wat Huttenkaart goed doet, en wat Nopav.es overneemt

**1. De werkwijze op de pc** (PROGRESS, "UI-review en werkwijze op de pc"; gecontroleerd in de app)

| Huttenkaart | Overnemen in de kampeerplanner |
|---|---|
| Na zoeken klapt het formulier dicht: de zoekvraag wordt een samenvattingskaart met **Wijzig**; Wijzig en daarna "Terug naar de voorstellen" rekent niet opnieuw. | Ja. Zelfde gedrag; de voorstellen blijven bewaard tot je opnieuw zoekt. |
| 3–4 voorstellen als **gekleurde, genummerde lijnen** op de kaart; muis erboven benadrukt, klikken klapt uit met **"Waarom deze tocht"**, ← → bladert. Score als "87/100". | Ja. Score en redenen komen uit `voorstellen.js`. Kleuren: Veldboek kent "alternatieven in één neutrale grijstint met een letter"; voor voorstellen naast elkaar is dat te weinig onderscheid. Voorstel: de gekozen in de klassekleuren (zoals nu), de rest grijs met nummer, en de muis maakt er één actief. Beslissen bij het ontwerp (frontend-design, no-ui-slop). |
| Per voorstel **staafjes per dag** (uren): balans in één oogopslag. | Ja, in km per dag (`dagStaafjes`), met het aandeel onverhard in de staaf. |
| **Naast elkaar**: tabel met per kolom een kies-knop, beste waarde per rij gemarkeerd. | Ja (`naastElkaar`, ook voor 2–3 opgeslagen tochten). De markering niet alleen met kleur (Huttenkaart: groen vlak) maar ook met een teken, voor kleurenblindheid. |
| Tochtweergave met een **vaste werkbalk** (Opslaan, Boeken, Kosten, GPX, PDF), een STARTPUNT-kaart en een **dagplanning** "Dag 1 · van → naar" met "Nacht 1: hut" ertussen. | Ja, zonder Kosten: Opslaan, Boeken, GPX, Reisgids. De nacht tussen de dagen toont de slaapplek met "open volgens <bron>" of "onbekend". |
| **← → of 1–9** door de dagen; knoppen ‹ › in de detailkop; dag onder de muis licht op op de kaart. | Ja. Nopav.es heeft al sneltoetsen 1–6 voor de schermen: in de tochtweergave gaan 1–9 naar de dagen (regel van Huttenkaart: niet tijdens typen, niet met een venster open, niet met Alt, Ctrl of Cmd, en niet als de kaart de focus heeft). |
| **Plan aanpassen**: hut op de kaart aanklikken → "Vervang nacht N" (dichtstbij) of "Extra nacht" (kleinste omweg), route opnieuw, melding met **Ongedaan maken**. | Ja (`plan.js`). Omdat `plan.js` een nieuwe Trip teruggeeft, is Ongedaan maken: de vorige Trip terugzetten. |

**2. Indeling op de pc**: links het plan (dagplanning), midden de kaart, rechts de details (slaapplek, etappe).
Op de telefoon de kaart met een onderpaneel. Nopav.es heeft nu op de pc één paneel (`--paneel-breed: 440px`) en
op de telefoon de sheet; de kampeerplanner krijgt op de pc de derde kolom voor details, de telefoon houdt de sheet.

**3. Toon**: elk gegeven met bron en datum ("bron: OpenStreetMap", "laatst gecheckt 2026-11-30"); "onbekend" in
plaats van verzinnen ("Seizoen: onbekend: controleer bij de hut"); schattingen heten schatting. Overgenomen in alle
modules: `boekingslijst` zegt per plek wat ontbreekt, de reisgids zet "onbekend" in elk leeg veld, open/dicht
staat altijd met "volgens <openBron>" erbij, en een openingsperiode die we niet kunnen lezen wordt onbekend,
niet geraden.

**4. Rekenwerk los van de interface**: Huttenkaart houdt rekenen (graaf, generator, seizoen, boeking, gpx) puur en
test het in Node; de interface maakt er alleen HTML van. Zo zijn ook de modules in `public/kamperen/` gebouwd.

**5. Tochten bewaren met id's en coördinaten, nooit met boognummers** (Huttenkaart CLAUDE.md: die veranderen bij
een nieuwe datarelease). Voor Nopav.es even belangrijk: de graaf krijgt elke week een nieuwe versie
(`graaf/<versie>/`). Een opgeslagen kampeertocht bewaart slaapplek-id's en coördinaten en rekent de etappes opnieuw.

**6. Werkwijze in de docs**: AUDIT met [G]/[A] per bevinding en een besluit, PROGRESS met "Niet gecontroleerd"
en "Voor Oscar", RESEARCH met per bron de licentie en of hij gebruikt wordt. Nopav.es doet dat al grotendeels;
het lijstje "Voor Oscar" (wat de eigenaar zelf moet doen) nemen we over in de PR's van de kampeerplanner.

**7. Gebruiksvoorwaarden serieus nemen**: geen scraping van hut-reservation.org (alleen een deeplink als de
eigenaar het id zelf invult), Overpass alleen klein, Transitous alleen op knopdruk. Voor de kampeerplanner:
Groene Boekje-gegevens alleen gebruiken als de licentie het toelaat (nog uit te zoeken), en nooit een
boekingssite scrapen.

### Schermafbeeldingen (1440 × 900, lokale kopie, zonder kaartondergrond)

| | |
|---|---|
| ![Zoekvraag en voorstellen](huttenkaart/1-zoekvraag-en-voorstellen.png) | ![Naast elkaar](huttenkaart/2-voorstellen-naast-elkaar.png) |
| 1. Zoekvraag als samenvatting met Wijzig, voorstel 1 uitgeklapt met 87/100, staafjes per dag en "Waarom deze tocht"; vier genummerde lijnen op de kaart. | 2. Naast elkaar: kies-knop per kolom, beste waarde per rij (alleen met een groen vlak). |
| ![Tocht met dagplanning](huttenkaart/3-tocht-dagplanning.png) | ![Plan aanpassen](huttenkaart/4-plan-aanpassen.png) |
| 3. Tocht: werkbalk, startpunt, dagplanning met Nacht 1 tussen de dagen; rechts dag 2 met ‹ › en het hoogteprofiel. | 4. Plan aanpassen: hut aangeklikt, "Extra nacht 4" (kleinste omweg) of "Vervang nacht 4 / 2"; elk gegeven met bron. |

## Per module

Herkomst staat bovenaan elk bestand: `// Herkomst: huttenkaart/<pad>@f8ab18c… (MIT, zelfde eigenaar). Aangepast: …`.
Zelfde eigenaar, dus geen licentiebezwaar; de regel houdt het spoor vast.

| Huttenkaart | Wat het doet | Nopav.es | Keuze en reden |
|---|---|---|---|
| `js/seizoen.js` | opening_hours van een hut → open in een periode; sneeuwrisico (schatting); gletsjeradvies; lawinebronnen per land | `kamperen/seizoen.js` | **Aangepast**. Alleen het seizoen. Nieuw: datasetformaat "dd/mm - dd/mm" (leeg = onbekend, "01/01 - 31/12" = hele jaar), drie uitkomsten `open`/`dicht`/`onbekend`, rekenen met maand×100+dag (schrikkeljaar goed), latere OSM-regels gaan voor, "Dec 24-26", jaartallen. Regels zonder maanden ("Mo-Su 08:00-18:00") tellen niet als seizoen: bij campings is dat meestal de receptie (aanname). Sneeuw en gletsjers: niet, Alpen. |
| `js/boeking.js` | per hut boekingssysteem, links, tijdlijn met boekadvies | `kamperen/boeking.js` | **Aangepast**. Geen hutsystemen en geen boekadvies (ervaringsregel voor Alpenhutten, geen bron voor NL). Wel: status per verblijf (`nog boeken`/`aangevraagd`/`bevestigd`), opeenvolgende nachten samen, een beleefde aanvraag als `mailto:` (datums, personen, tent, te voet of fiets, hond, trekkersveld, Natuurkampeerkaart), `tel:` met genormaliseerd NL-nummer, en per plek wat ontbreekt. |
| `js/generator.js` | complete tochten zoeken: toegangspunten rangschikken, diepte-eerst over reeksen hutten op de graaf, score met uitleg, gevarieerd kiezen (Jaccard < 0,5) | `kamperen/voorstellen.js` | **Aangepast, alleen het beoordelen en kiezen.** Het zoeken op de graaf doet Nopav.es met de eigen router. Score 0–100 uit vijf delen: balans km per dag (0,25), % onverhard gewogen naar km (0,30), nachten open volgens de bron (0,15), Groene Boekje of trekkersveld (0,15), start en eind bij een station (0,15); 2 punten aftrek per waarschuwing (max. 10). Een nacht die volgens de bron dicht is: geen voorstel. Het recept van de generator (startpunten → reeksen → score → gevarieerd) is wel het plan voor het zoeken in Nopav.es. |
| `js/schermen.js` (vergelijkVoorstellenHtml, vergelijkHtml, dagBalken) en `js/app.js` (vergelijk) | voorstellen of 2–3 opgeslagen tochten naast elkaar; staafjes per dag | `kamperen/voorstellen.js` (`naastElkaar`, `dagStaafjes`) | **Aangepast**: rijen met data in plaats van HTML, zodat de interface van Nopav.es de opmaak (Veldboek) doet. |
| `js/app.js` (bewerkOpties, wijzigPlan, verschuifVias) | hut op de kaart → vervang nacht / extra nacht met kleinste omweg; ongedaan maken | `kamperen/plan.js` | **Aangepast**: los van de app-toestand, werkt op een Trip en geeft een nieuwe Trip. Grenzen voor lopen in NL: omweg ≤ 10 km en vervangen ≤ 10 km hemelsbreed (Huttenkaart: 40 en 15 km). Via-punten schuiven: niet nodig, de router van Nopav.es rekent de geraakte etappes opnieuw (`herberekenen: true`). |
| `js/profielgrafiek.js` | hoogteprofiel → SVG-tekst, ferrata in warme kleur, punt onder de muis | `kamperen/profielgrafiek.js` | **Aangepast**: schaal voor NL (AHN: assen op 5–10 m, minstens 10 m bereik; Huttenkaart rondt op 50 m met minstens 150 m, dan is een Veluwe-profiel een vlakke streep), invoer ook als `{ afstand, hoogte }` (de vorm van `hoogte.js`), ondergrond-stukken en nachtgrenzen, geen losse kleuren (alleen klassen; de kleuren komen uit `tokens.css`). |
| `js/gpx.js` | GPX per dag of de hele tocht: één track met een segment per dag, waypoints | `kamperen/gpx.js` | **Nieuw op basis hiervan**, omdat het beter is dan `maakGpx` in `kern.js` voor een meerdaagse tocht: per dag een eigen `<trk>` met `<number>` (horloges en apps tonen dat als losse dagen; segmenten plakken ze vaak aan elkaar), slaapplekken als waypoint (`Campground`, met categorie, open volgens de bron, Natuurkampeerkaart, telefoon, website), start en eind. Geen `<time>`, net als `kern.maakGpx`. Voor één losse route blijft `kern.maakGpx`. |
| `js/gids.js` | PDF-reisgids als HTML in een nieuw venster: kaart met tegels, profiel, ferrata's, lunch, sneeuw, boekingslijst, kosten, paklijst | `kamperen/reisgids.js` | **Aangepast**: per dag van → naar, km, % onverhard, ↗ ↘, tijd (schatting), profiel als dat er is, aandachtspunten, slaapplek met open volgens de bron (en op die nacht), website, telefoon, station, Natuurkampeerkaart; boekingslijst op de voorpagina. Geen kaarttegels (OpenTopoMap in een printvenster: tegelbeleid en licentie), geen kosten, geen paklijst. Stijl alleen via `tokens.css` (gelinkt) en `data-theme="light"` voor het printen. |
| `js/tijd.js` | DIN 33466-looptijd, tijd- en km-tekst | `kamperen/opmaak.js` (alleen de tekst) | **Deels**. De tekstfuncties wel (nu in minuten en km). De looptijd niet: Nopav.es heeft een eigen tempo (`tijdMin` komt uit de app). |
| `js/kosten.js` | kostenraming per persoon: halfpension, liften, terugweg, auto vanaf Delft, parkeren | – | **Niet**. Alle bedragen zijn eigen schattingen zonder bron; voor kamperen in NL bestaat geen open prijsbron. Strijdig met "onbekend in plaats van verzinnen". Later hooguit: prijzen die de gebruiker zelf invult. |
| `js/terugweg.js` | ov terug via Transitous (MOTIS 2), plandatum, taxi-indicatie | – | **Nog niet**: zie hieronder. De taxi-indicatie (€3/km + €6) nooit: verzonnen bedrag. |
| `js/store.js`, `sync.js`, `merge.js`, `proxy/` | opslag, samen bekijken via een Cloudflare-worker | – | **Niet**: Nopav.es heeft geen server en geen tracking (CLAUDE.md). Opslaan blijft lokaal, zoals "Mijn routes". |

## Terugweg met Transitous: past het voor Nederland?

**Gecontroleerd** (8 december 2026). `transitous.org` zelf is vanuit deze omgeving niet bereikbaar; gelezen zijn
de bronbestanden van die site in de repo `public-transport/transitous` op GitHub (`website/content/api.html`,
`feeds/nl.json`), plus een zoekopdracht die dezelfde punten noemt.

- **Voorwaarden** (api.html): het project is open source; niet commercieel ("commercial use is not allowed");
  licht op hun servers (meer dan 720 `/plan`-verzoeken per 24 uur, veel gebruikers of automatische verzoeken: eerst
  overleggen in hun Matrix-kanaal); elk verzoek met een User-Agent met naam, versie en contact, of vanuit de
  browser de Referer, met contactgegevens op de website; zichtbare link naar `https://transitous.org/sources/` en
  de OSM-attributie; dienst op basis van "best effort", ze kunnen een gebruiker stoppen. Endpoint:
  `https://api.transitous.org/api/` (MOTIS 2); de staging-omgeving mogen apps niet gebruiken.
- **Dekking NL** (feeds/nl.json): de landelijke GTFS van OpenOV (`gtfs.openov.nl`, licentie CC0) met realtime
  treinupdates, ritupdates en meldingen. Volgens transit.land bevat het OVapi-feed o.a. NS, Qbuzz, RET en Transdev;
  dat Transitous daarmee alle NL-vervoerders heeft, is een **aanname**.
- **Niet gecontroleerd**: een echte planvraag in NL (`api.transitous.org` is hier geblokkeerd); hoe ver vooruit de
  NL-dienstregeling bekend is (Huttenkaart mat ~12 dagen voor de Alpen; transit.land toonde voor het OVapi-feed een
  geldigheid van ongeveer een maand: **aanname**); of CORS voor NL net zo open staat (Huttenkaart: open, gemeten).

**Conclusie**: technisch past het, maar **Nopav.es voldoet nu niet aan de voorwaarde "open source"**: er is nog
geen licentie gekozen (`docs/licentie-keuze.md`; zonder licentie: alle rechten voorbehouden). Huttenkaart koos
daarom MIT. Daarnaast is de terugweg in Nederland minder nodig: de kampeerplanner laat de tocht bij een station
beginnen en eindigen (`stationKm` telt mee in de score), dus de reis terug is een gewone treinreis.

Advies: eerst een licentie kiezen. Daarna `terugweg.js` overnemen met: alleen op knopdruk, nooit automatisch
herhalen; de Referer volstaat (browser) en contact staat op de site; de link naar `transitous.org/sources/`
zichtbaar bij de uitkomst; de plandatum-regel van Huttenkaart (verder dan de bekende dienstregeling: zelfde
weekdag, en dat erbij zeggen); `api.transitous.org` toevoegen aan de bronnen in de README. Een alternatief zonder
API is een deeplink naar een reisplanner (NS, 9292); het formaat daarvan heb ik niet nagekeken (**aanname** dat
het kan).

## Ideeën die we (nog) niet overnemen

- **Kostenraming**: alle bedragen geschat; later alleen eigen ingevulde prijzen.
- **Samen bekijken** (koppel-link via een sync-worker): vraagt een server.
- **Boekadvies met tijdlijn** ("boek 150 dagen vooraf in het hoogseizoen"): ervaringsregel voor Alpenhutten, geen
  bron voor NL-terreinen.
- **Kaart in de PDF-gids** (tegels als `<img>` met de route als SVG): tegelbeleid en licentie van OpenTopoMap;
  later misschien een afbeelding van de MapLibre-kaart van Nopav.es zelf.
- **Lunch, toppen en liften onderweg** (`reis.js`): het NL-equivalent (water, horeca, schuilhutten langs de route)
  is een goed idee voor later, met OSM als bron.
- **Gebied kiezen op een puzzelkaart met tellingen** (v6): bruikbaar voor "rondjes in een natuurgebied" en om te
  zien waar Groene Boekje-terreinen en trekkersvelden liggen; nu niet nodig.
- **Compleetheidsrapport** (hutten per club tegen Wikidata): het NL-equivalent zou Groene Boekje tegen OSM-campings
  zijn; pas zinvol als we de Groene Boekje-gegevens mogen gebruiken.
- **Paklijst** in de gids: geen bron, wel handig; eventueel later als vaste, korte lijst.
- **Sneeuw, gletsjers, ferrata-graden, eigen graad**: horen bij de Alpen.
- **Datacache met een plafond in de service worker** (Huttenkaart: 160 bestanden in `huttenkaart-data`): Nopav.es
  heeft een eigen `datacache.js`; nakijken of daar ook een plafond op zit is een los punt (gedeelde origin).

## Vormen en exports (zo bouwt de rest erop)

```
Slaapplek { id, naam, categorie: 'Groene Boekje' | 'Trekkersveld' | 'Camping (OSM)', coords: [lat, lon],
            open: tekst | null, openBron, openUrl, website, telefoon, station, stationKm,
            trekkersveld: 'ja' | 'onbekend', natuurkampeerkaart: bool, boekstatus,  email? }
Etappe    { dag, datum: 'JJJJ-MM-DD', van: { naam, coords, stationKm? }, naar: { naam, coords, stationKm? }, km,
            onverhardPct, stijgen, dalen, tijdMin, slaapplek, waarschuwingen: [tekst],
            lijn?: [[lon, lat, hoogte?]], hoogte?: { afstand: [m], hoogte: [m] }, herberekenen? }
Trip      { startdatum, personen, hond, etappes, naam? }
```

Velden met `?` zijn optioneel en nieuw: `email` voor de mailto-link; `stationKm` op het eerste `van` en het
laatste `naar` voor de score; `lijn` (zoals `traject.coords`, dus [lon, lat]) voor de GPX; `hoogte` (zoals
`hoogte.js`) voor het profiel; `herberekenen` zet `plan.js` op etappes die de router opnieuw moet doen.

| Module | Exports |
|---|---|
| `seizoen.js` | `leesPeriode(tekst)` → Periode, `openOp(periode, datum)` → `'open' \| 'dicht' \| 'onbekend'`, `openTijdens(periode, van, tot)`, `nachtenStatus(periode, van, tot)`, `helejaar(periode)`, `periodeTekst(periode)` |
| `boeking.js` | `BOEKSTATUS`, `geldigeStatus`, `zetStatus(slaapplek, status)`, `telLink(nummer)`, `nachten(trip)`, `aanvraagTekst(slaapplek, verblijf, opties)`, `mailtoLink(…)`, `boekingslijst(trip, opties)`, `telStatus(rijen)` |
| `voorstellen.js` | `STANDAARD`, `GEWICHTEN`, `beoordeel(trip, opties)`, `gelijkenis(a, b)`, `kiesVoorstellen(trips, opties)`, `dagStaafjes(trip)`, `naastElkaar(voorstellen)` |
| `plan.js` | `km(a, b)`, `reeks(trip)`, `bewerkOpties(trip, slaapplek, opties)`, `vervangNacht(trip, nacht, slaapplek)`, `extraNacht(trip, na, slaapplek)`, `herdateer(trip)` |
| `profielgrafiek.js` | `KLASSEN`, `leesProfiel`, `mooieStap`, `tochtProfiel(etappes)`, `profielSvg(profiel, opties)`, `puntOp(profiel, fractie)` |
| `gpx.js` | `maakTochtGpx(trip, { naam, dag, lijnen })`, `gpxBestandsnaam(naam, dag)` |
| `reisgids.js` | `reisgidsHtml(trip, { naam, stijlUrl, basisUrl, gemaakt, boeking })`, `aandachtspunten(etappe, datum)`, `onverhardTotaal(etappes)` |
| `opmaak.js` | `esc`, `nl`, `kmTekst`, `tijdTekst`, `leesDatum`, `isoDatum`, `plusDagen`, `dagenTussen`, `weekdag`, `datumTekst`, `bereikTekst`, `isSchrikkeljaar`, `dagenInMaand` |

## Werkwijze in deze opdracht

- Tests: `npm run test:kamperen` (54 tests in `tests/test_kamperen_*.mjs`, `node:test`), `npm run lint` groen.
  De Playwright-tests van de app heb ik niet gedraaid: de app zelf is niet veranderd.
- Er is nog geen interface voor de kampeerplanner, dus geen ui-review of accessibility-review; die horen bij de
  PR die de modules aan de knoppen hangt (met een Playwright-test per handeling, via de knoppen).
- Reisgids: gerenderd in Chromium met `basisUrl` naar de lokale server, lettertypes en kleuren kwamen uit
  `tokens.css`; geen schermafbeelding in de repo (alleen de vier van Huttenkaart).
- Niet gepusht, geen PR, geen workflows gestart.
