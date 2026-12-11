# Paadjes: van Nopav.es naar Paadjes (voortgang)

Leidraad: [MERK-PAADJES.md](MERK-PAADJES.md). Dit bestand is het werkboek: per stap de status,
keuzes en aannames, en onderaan "Voor Oscar". "Ga verder" = lees dit bestand en ga door bij de
eerste open stap.

## Samenvatting (nog niet af)

Stand 11 dec, 16:25: **spoor A is klaar** (inventaris, workflowvoorstel, zes thema's als tokens met
gemeten contrast, logo en iconen, modules voor overzetten en themakeuze). **Volgende stap: spoor B**,
zodra ronde 2 van de kampeerplanner op `main` staat: `git merge origin/main`, dan thema's en
workflowpunten 2 t/m 6 in de interface, de nieuwe naam, testen en de skill. De echte samenvatting
(screenshots per thema, contrasttabel, wat nog niet goed is) komt hier bij de oplevering.

## Werkwijze naast ronde 2

Ronde 2 van de kampeerplanner loopt tegelijk in een andere thread (branch
`claude/project-thread-mgm2df`, nog niet samengevoegd op 11 dec 15:50). Die raakt nu
`public/kamperen/*` en straks, voor "één interface (Rondje | A naar B | Kamperen)", ook
`index.html`, `app.js` en `styles.css`. De overstap naar Paadjes raakt die bestanden ook.

Daarom in twee sporen:

| Spoor | Stappen | Wanneer | Waarom |
|---|---|---|---|
| A, los van ronde 2 | 1 inventaris, 3 contrastscript en thema-kleuren, 4 logo | nu | nieuwe bestanden (`tools/ontwerp/`, `docs/logo/`, `public/icons/`), geen botsing met ronde 2 |
| B, na ronde 2 | 2 thema's in de interface, 5 nieuwe naam en migratie, 6 testen, 7 skill | zodra de PR van ronde 2 op `main` staat | raakt `app.js`, `index.html`, `styles.css`, `kamperen/*`: eerst ronde 2, dan dit erbovenop |

- Bijwerken met `main`: `git merge origin/main` (geen rebase: de branch staat al op GitHub en
  CLAUDE.md verbiedt `--force`).
- Seintje: de thread van ronde 2 meldt het als zijn PR is samengevoegd; daarnaast één
  vervolgbericht per ~5 uur dat `main` nakijkt.
- Volgorde van samenvoegen: eerst ronde 2, dan Paadjes, dan de kant-en-klare tochten.
- Oscar (11 dec, 15:55): "Ok als alle 3 de threaths klaar zijn online zetten". Dus pas samenvoegen
  (en daarmee live zetten) als ronde 2, Paadjes en de tochten alle drie klaar en groen zijn.
- Oscar (11 dec, 15:56): na een gebruikslimiet automatisch doorgaan. Daarom staat er steeds één
  vervolgbericht klaar ("ga verder volgens docs/PAADJES.md").

## Stappen

| Stap | Status | Notities |
|---|---|---|
| W Workflow door de app | voorstel klaar; Oscar koos (15:01) "punten 2 t/m 6 meebouwen" in spoor B | [paadjes/WORKFLOW.md](paadjes/WORKFLOW.md) |
| 0 Leidraad in de repo | klaar | stond er nog niet; uit de upload gezet als docs/MERK-PAADJES.md |
| 1 Inventaris | klaar | hieronder |
| 2 Tokens en thema's | deels klaar (spoor A): kleuren en kaarten; de keuze in de interface volgt in spoor B | zie hieronder |
| 3 Contrast meten | klaar (op de tokens; tegen echte schermen in stap 6) | `tools/ontwerp/themacontrast.mjs`, test `tests/test_themas.mjs` |
| 4 Logo | klaar | [logo/paadjes/README.md](logo/paadjes/README.md); iconen staan in `public/icons/` (zelfde namen). De service worker moet nog een nieuwe cacheversie krijgen (spoor B, sw.js) |
| 5 Nieuwe naam doorvoeren | deels klaar (spoor A): `public/opslag.js` (sleutels en offline tochten kopiëren, oud blijft staan) en `public/thema.js` (zes thema's, kaart donker, oude keuze telt mee), met test `tests/test_paadjes_opslag.mjs`; koppelen en teksten in spoor B | |
| 6 Testen | open (spoor B) | |
| 7 Projectskill paadjes-huisstijl | open (spoor B) | |

## 1. Inventaris (11 dec, `main` = f218f12)

Alles hieronder is nagekeken met `grep` op de code, tenzij er "aanname" staat.

### De oude naam in de app (`public/`, zonder `vendor/` en graafdata)

Zichtbaar voor de gebruiker:

- `index.html`: `<title>`, `meta description`, `apple-mobile-web-app-title`, woordmerk
  `no<span class="pav">pav</span>.es` (r. 97), de uitleg "De Nopav.es-score" (r. 364).
- `kamperen.html`: `<title>`, `meta description`, woordmerk `No<s>pav</s>.es` met
  `aria-label="Terug naar Nopav.es"` (r. 56).
- `manifest.webmanifest`: `name` en `short_name` "Nopav.es".
- `app.js`: "Nopav.es-score" in de routekeuze (r. 1998) en de scorekaart (r. 2244); GPX-naam
  `Nopav.es → <station>` en anders `onverhard-<stempel>-route-…` (r. 2436), GPX-omschrijving
  "Nopav.es-score …" (r. 2437).
- GPX: `creator="nopaves-planner"` in `kern.js` (r. 1382) en `kamperen/gpx.js` (r. 74),
  "Gemaakt met Nopav.es" (gpx.js r. 75).
- Reisgids (`kamperen/reisgids.js`): drie keer "Nopav.es" in bronvermelding en "Gemaakt met".
- `kamperen/paneel.js`: "Gerekend in je browser op de graaf van Nopav.es" (r. 422) en
  "Nopav.es ziet niet of er plek is" (r. 489; ook een ontkenning, zie toon in de leidraad).
- `icons/favicon.svg`: `<title>Nopav.es</title>`; de PNG-iconen tonen het oude beeldmerk.
- Foutmelding: `app.js` r. 595 vertaalt "de Nopave-router" al naar "De routeplanner".

Intern (niet zichtbaar, wel de naam):

- Router: waarde `'nopave'` (met alias `'eigen'`), `?router=nopave`, `planRouteNopave`,
  `nopaveDekt`, vlag `plan.nopave` (bronnen.js 33 keer, vooral dit).
- Score: `nopavesScore`, `nopavesLabel` (kern.js), gebruikt in bronnen.js en de kampeerplanner.
- `history.pushState({ nopavesSheet: 1 })` (app.js r. 3362), stijlnaam in kaartstijl.js r. 193.
- Opmerkingen bovenin bijna elk bestand ("De kaart van Nopav.es", enz.).

### Opslag in de browser (origin `oscardillewaard-ai.github.io`, gedeeld met `/Tezt/`)

| Wat | Naam | Waar | Inhoud | Gewicht |
|---|---|---|---|---|
| localStorage | `onverhard.v1` | app.js r. 14 | instellingen | overzetten |
| localStorage | `onverhard.thema` | app.js r. 39, inline in index.html r. 33 en kamperen.html r. 18, kamperen/ui.js r. 1283 | auto / licht / donker | overzetten naar de nieuwe themakeuze |
| localStorage | `onverhard.routes` | app.js r. 2553 | bewaarde routes ("Mijn routes") | **gebruikersdata**, nooit kwijt |
| localStorage | `nopaves.soort` | app.js r. 3012 | gekozen soort | overzetten |
| localStorage | `nopaves.log` | teller.js | lokale teller | overzetten |
| localStorage | `nopaves.checklist.v1` | kamperen/ui.js r. 829 | afgevinkte checklist | overzetten |
| localStorage | `nopaves.tocht.v1` | kamperen/model.js r. 157 | de tocht | **gebruikersdata** |
| Cache | `nopaves-app-v61` | sw.js | app-schil | vervangen; `activate` ruimt nu alleen `nopaves-app-*` op |
| Cache | `nopaves-data-v1` (+ kop `x-nopaves-tijd`) | datacache.js | tegels en brondata | groot; hergebruiken of laten verlopen, niet kopiëren (aanname: kopiëren kost veel tijd op een telefoon) |
| Cache | `nopaves-tochten` | kamperen/offline.js | offline opgeslagen tochten | **gebruikersdata**, overzetten |

- Service worker: `sw.js`, aangemeld met een relatief pad, scope `./` (manifest `scope` en
  `start_url` ook `./`). Blijft zo zolang het adres `/nopaves/` blijft.
- Let op: de doorverwijzing op `/Tezt/onverhard/` wist bij een bezoek alle caches die met
  `onverhard-` beginnen en laat `nopaves-data-*` staan (docs/VERHUIZING.md, stap E). Nieuwe
  cachenamen dus nooit met `onverhard-` laten beginnen; `paadjes-` is veilig.
- Veiligste migratie (keuze voor stap 5): bij de eerste start kopiëren naar `paadjes.*`, de oude
  sleutels **laten staan** tot een volgende versie, en alleen lezen uit de oude als de nieuwe
  ontbreekt. Zo kan teruggaan naar een oudere versie ook niets kwijtmaken.

### Tests, pakket en workflows

- `tests/test_web_nopaves.mjs` (32 keer de naam; bestandsnaam in `package.json`-scripts
  `test:mobiel` en `test:desktop`), `test_web_kern.mjs` (13), reisgids-, gpx- en offlinetests
  (samen 7), en losse vermeldingen in vijf andere tests.
- `package.json`: `name: "nopaves"` en de omschrijving. `playwright.config.mjs`: env `ONVERHARD_URL`.
- Workflows: `test.yml` en `graaf.yml` gebruiken het pad `/nopaves/` (blijft: het adres verandert
  niet) en de cachemap `~/.cache/nopaves-graaf` (intern; laten zo, anders is de wekelijkse
  cache een keer koud).

### Docs

- Te hernoemen of aan te vullen: README.md (4), CLAUDE.md (10), DESIGN.md (2), CHANGELOG.md (nieuwe
  regel; oude regels blijven), `docs/nopave-router/README.md` (map laten staan, kopje en verwijzing).
- Geschiedenis die blijft zoals hij is: VERHUIZING, branches-archief, GRAAF-PROEF, VOORTGANG,
  PLAN-nopaves, HUTTENKAART-LESSEN, KAMPEERPLANNER, UI-REVIEW, ONTWERP, docs/logo (oude varianten).
- Projectskills in `.claude/skills/` noemen de naam in voorbeelden (5 bestanden).
- `nopaves-routecheck` bestaat nog niet op `main`: die komt met ronde 2 (`tools/routecheck/`
  staat al op zijn branch).

### Hardgecodeerde kleuren buiten de tokens

Opvallend schoon. Buiten `tokens.css` en `kaarttokens.js`:

- `index.html` en `kamperen.html` r. 7–8: `meta theme-color` `#F7F7F1` en `#163A28` (moet per
  thema met JavaScript gezet worden).
- `app.js` r. 2111: `'#fff'` in een rekenmasker, nooit op het scherm (mag blijven, met opmerking).
- `kaartstijl.js` r. 104: `rgba()` opgebouwd uit tokens (geen losse kleur).
- Pictogrammen en logo-bestanden hebben hun eigen kleuren (komt terug in stap 4).
- Geen `white`/`black`/`red` als kleurwaarde in CSS of JS gevonden.

### Hoe het thema nu werkt

- Twee standen: `data-theme="light|dark"` op `<html>`, met `@media (prefers-color-scheme: dark)`
  als terugval in `tokens.css`, en de knop `#thema` die rondgaat langs auto / licht / donker.
- Kaart en routelijnen: `kaartTokens(donker)` en `routeTokens(donker)` in `kaarttokens.js`,
  dus ook alleen licht/donker. Kaart donker = thema donker (nog niet apart instelbaar).
- Routelijnen hebben vijf klassen (onverhard, half, open, gesloten, onbekend) met eigen dikte,
  `open` gestreept (7 5) en `onbekend` gestippeld, en een rand van 1,5 px.

### Waar de leidraad en de huidige huisregels botsen (keuze in stap 2)

1. **Twee of vijf klassen.** De leidraad kent onverhard (doorgetrokken) en verhard (gestreept).
   De app toont vijf klassen. Voorstel: de vijf houden (meer informatie, bestaande tests en
   kleurenblindheidseisen) en de vaste regel van de leidraad toepassen: alles wat verhard is
   gestreept, onverhard doorgetrokken en dikst. De twee leidraadkleuren worden de ankers.
2. **Kleuren Veldboek.** CLAUDE.md: papier `#E9EBE1`, de leidraad: crème `#F5F0E0`. CLAUDE.md
   verbiedt ook "crème met terracotta", en de leidraad zet `#D55E00` (vermiljoen) als verharde
   route. Voorstel: de leidraad volgen (nieuwe opdracht), `#D55E00` alleen als dunne gestreepte
   routelijn en nooit als accent in de interface, en CLAUDE.md bijwerken.
3. **Casing.** Leidraad 2–3 px, nu 1,5 px. Voorstel: 2 px, en meten in stap 3.
4. **Tent (alles rood).** De eis "vijf klassen ΔE ≥ 12 bij kleurenblindheid" kan in één tint
   niet. Voorstel: bewuste uitzondering, onderscheid via helderheid, dikte en streepjes.
5. **Tokennamen.** De leidraad staat bestaande namen toe als ze hetzelfde betekenen. Voorstel:
   bestaande namen houden (`--papier`, `--vlak`, `--inkt`, …) en alleen toevoegen wat ontbreekt
   (`--kaart-filter`, `--kaart-doorzicht`, `--waarschuwing` als die er nog niet is).

## 2 en 3. Thema's en contrast (spoor A, 11 dec)

Wat er staat:
- `public/themas.css`: Heide, Duin, Tent en Zon als dezelfde tokens als in tokens.css. Veldboek en Bos
  blijven in tokens.css (`:root` en `[data-theme="dark"]`). Nog niet gekoppeld aan de pagina: dat doet
  spoor B (themakeuze in de instellingen, snelknop, `data-thema`).
- `public/kaarttokens.js`: twee nieuwe kaarten, `nacht` (Tent: rood op zwart, als eigen kaartstijl) en
  `helder` (Zon: wit, zwarte letters, geen korrel). De vaste lijnregels staan daar, los van de thema's:
  onverhard doorgetrokken en dikst (6,5 px), half 5,5 px, open gestreept 7-5 (4,5 px), **gesloten nu ook
  gestreept** 8-6 (4 px, was doorgetrokken 2,8 px), onbekend gestippeld; rand 2 px (was 1,5); Zon 1,2× zo dik.
- `kiesRand()` in kaarttokens.js: de rand (casing) wordt per lijn gekozen: licht om een donkere lijn,
  donker om een lichte, maar alleen een rand waarmee de lijn zichtbaar blijft (de lijn zelf of zijn rand
  >= 3:1 tegen elk kaartvlak). Zo klopt het ook bij "Kaart donker: altijd" met een licht thema.
- Nieuwe tokens: `--waarschuwing`, `--kaart-variant`.

Gemeten (`node tools/ontwerp/themacontrast.mjs`; kaartvlakken: grond, bos, gras, heide, zand, akker,
water, wonen, gebouw). Lichte thema's ook gemeten op de donkere kaart en omgekeerd:

| Thema | Tekst (laagste) | Focus | Route onverhard (laagste tegen kaart) | Route verhard | Rand tegen kaart | Lijn tegen rand (onverhard) | ΔE klassen (slechtste simulatie) | Haalt alles |
|---|---|---|---|---|---|---|---|---|
| veldboek (kaart licht) | 5,25 (omweg-tekst op omweg) | 5,16 | 3,01 (water) | 5,97 (water) | 1,19 (farm) | 5,06 | 14,0 (protanopie) | ja |
| bos (kaart donker) | 5,25 (waarschuwing op vlak) | 6,42 | 5,44 (grass) | 6,91 (grass) | 1,10 (bg) | 7,85 | 13,3 (deuteranopie) | ja |
| heide (kaart licht) | 5,82 (waarschuwing op pagina) | 6,71 | 6,28 (water) | 3,00 (water) | 1,19 (farm) | 10,55 | 18,5 (deuteranopie) | ja |
| duin (kaart licht) | 5,42 (inkt-3 op pagina) | 5,08 | 4,40 (water) | 5,28 (water) | 1,19 (farm) | 7,39 | 18,3 (deuteranopie) | ja |
| tent (kaart nacht) | 4,79 (inkt-3 op vlak) | 9,10 | 6,03 (water) | 3,10 (water) | 1,00 (bg) | 6,78 | 1,7 (protanopie) | ja |
| zon (kaart helder) | 7,33 (score-laag-tekst op score-laag) | 7,91 | 5,47 (water) | 8,82 (water) | 1,00 (bg) | 9,39 | 20,8 (deuteranopie) | ja |

Keuzes en afwijkingen van de leidraad, met de reden:
1. **Veldboek en Bos houden hun huidige kleuren** (papier `#E9EBE1`, niet crème `#F5F0E0`). De leidraad
   noemt Veldboek "de bestaande identiteit"; de huidige waarden zijn al gemeten tegen de kaart en bij
   kleurenblindheid, en CLAUDE.md verbiedt "crème met terracotta". Alleen de lijnregels zijn nieuw.
2. **Verhard is niet oranje (`#D55E00`) in Heide en Duin.** Gemeten: half verhard (goud) en verhard
   (oranje) zijn bij deuteranopie niet uit elkaar te houden (ΔE 0,8; eis 12). Verhard is nu een
   neutrale grijstint, gestreept. Oranje komt zo nergens meer voor, en er is ook geen tweede accent bij gekomen.
3. **Vijf klassen in plaats van twee.** De leidraad kent onverhard en verhard; de app laat vijf zien.
   De vaste regel (verhard altijd gestreept) is toegepast op beide verharde klassen.
4. **Open verharding (klinkers) is in Heide, Duin en Zon hetzelfde blauw** (`#1A8FC8`): gezocht op het
   grootste kleinste verschil bij alle drie de simulaties, en één kleur voor dezelfde betekenis.
5. **Tent en Zon hebben een eigen kaart** in plaats van een CSS-filter over de tegels: dan zijn de
   contrasten exact te meten, blijven labels leesbaar en kost het geen filter op de telefoon. Daarom
   geldt "Kaart donker" alleen voor Veldboek, Bos, Heide en Duin (aanname: in Tent en Zon wil je die kaart altijd).
6. **Tent: de vijf klassen zijn in kleur niet uit elkaar** (ΔE 1,7), zoals de leidraad al zegt; het
   onderscheid zit in helderheid, dikte en streepjes. Bewuste uitzondering in de test.
7. Krap: Veldboek onverhard tegen water 3,01 en Heide verhard tegen water 3,00 (eis 3). Haalt het, maar
   zonder marge; kijk ernaar in de schermafbeeldingen van stap 6.

## Voor Oscar

- **Merkcheck** "Paadjes" bij BOIP en EUIPO (klassen 9, 39, 41, 42), en of Olifantenpaadjes een
  probleem is. Niet door mij gedaan.
- **Domein** kiezen en registreren (paadjes.nl, paadjes.app of paadj.es), en of de repo of het
  adres verandert. Tot die keuze blijft alles op `/nopaves/`; ik bereid alleen de doorverwijzing voor.
- **Samenvoegen:** eerst de PR van ronde 2, dan pas die van Paadjes.
