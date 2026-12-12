# Paadjes: van Nopav.es naar Paadjes (voortgang)

Leidraad: [MERK-PAADJES.md](MERK-PAADJES.md). Dit bestand is het werkboek: per stap de status,
keuzes en aannames, en onderaan "Voor Oscar". "Ga verder" = lees dit bestand en ga door bij de
eerste open stap.

## Samenvatting (oplevering spoor B, 11 dec)

**Nopav.es heet nu Paadjes**, met zes thema's, een nieuw logo en een rustigere route door de app. Alles staat op
branch `claude/project-thread-y84alw`, bovenop ronde 2 van de kampeerplanner. Nog niet live: dat gebeurt pas als
ronde 2, Paadjes en de kant-en-klare tochten alle drie klaar zijn (Oscar, 11 dec).

**Wat er veranderd is**
- **Naam en logo**: titel, manifest, woordmerk "paadj.es" (de punt in de accentkleur van het thema), score
  ("Paadjes-score"), GPX, reisgids. Logo: één kronkelend paadje, crème op bosgroen ([logo/paadjes/](logo/paadjes/README.md)).
- **Zes thema's**: Veldboek, Bos, Heide, Duin, Tent (rood nachtlicht) en Zon (fel zonlicht). Kiezen in Voorkeuren;
  Tent en Zon ook met één tik op de kaart. Automatisch: Bos bij donkere modus, Zon bij "meer contrast".
  "Kaart donker: automatisch, altijd, nooit" is een aparte keuze.
- **Niets kwijt**: routes, instellingen, je tocht, checklist, teller en offline tochten gaan één keer mee naar de
  nieuwe namen (`paadjes.*`, `paadjes-tochten`); de oude blijven staan. Oude links (`?router=nopave`, `eigen`)
  werken. Wie Nopav.es al gebruikte, ziet één keer "Nopav.es heet nu Paadjes", met een knop Thema kiezen.
- **Route door de app** (workflowpunten 2 t/m 6): A naar B met een eigen regel voor het eind, Mijn routes in de kop,
  Meer alleen voor plannen, de kaart begint waar je keek, en na het plannen één knop Aanpassen.
- **Routelijnen**: elke ondergrond een eigen dikte en streep, en per lijn de rand die erbij past (licht om donker,
  donker om licht), zodat de route op elke kaart en voor kleurenblinden te volgen is.
- **Skills**: `paadjes-huisstijl` (nieuw, verplicht bij elk scherm) en `paadjes-routecheck` (was nopaves-routecheck).

**Schermen met een route, alle zes thema's** (Veldboek, Bos, Heide, Duin, Tent, Zon)

![Telefoon, zes thema's](paadjes/themas/telefoon-zes-themas.jpg)

![Pc, zes thema's (boven Veldboek, Bos, Heide; onder Duin, Tent, Zon)](paadjes/themas/pc-zes-themas.jpg)

**Gemeten contrast** (`node tools/ontwerp/themacontrast.mjs`; tekst >= 4,5, vorm en lijnen >= 3, ΔE >= 12; de
rand hoeft niet zelf 3:1 te halen als de lijn dat al doet: `kiesRand` in `kaarttokens.js`)

| Thema | Tekst (laagste) | Focus | Route onverhard (laagste tegen kaart) | Route verhard | Rand tegen kaart | Lijn tegen rand (onverhard) | ΔE klassen (slechtste simulatie) | Haalt alles |
|---|---|---|---|---|---|---|---|---|
| veldboek (kaart licht) | 5,25 (omweg-tekst op omweg) | 5,16 | 3,01 (water) | 5,97 (water) | 1,19 (farm) | 5,06 | 14,0 (protanopie) | ja |
| bos (kaart donker) | 5,25 (waarschuwing op vlak) | 6,42 | 5,44 (grass) | 6,91 (grass) | 1,10 (bg) | 7,85 | 13,3 (deuteranopie) | ja |
| heide (kaart licht) | 5,82 (waarschuwing op pagina) | 6,71 | 6,28 (water) | 3,00 (water) | 1,19 (farm) | 10,55 | 18,5 (deuteranopie) | ja |
| duin (kaart licht) | 5,42 (inkt-3 op pagina) | 5,08 | 4,40 (water) | 5,28 (water) | 1,19 (farm) | 7,39 | 18,3 (deuteranopie) | ja |
| tent (kaart nacht) | 4,79 (inkt-3 op vlak) | 9,10 | 6,03 (water) | 3,10 (water) | 1,00 (bg) | 6,78 | 1,7 (protanopie) | ja |
| zon (kaart helder) | 7,33 (score-laag-tekst op score-laag) | 7,91 | 5,47 (water) | 8,82 (water) | 1,00 (bg) | 9,39 | 20,8 (deuteranopie) | ja |

**Getest** (11 dec, gecontroleerd): unit 201/201, lint schoon, Playwright telefoon (52 stappen) en pc (51) groen,
kampeer-UI (42) en wandeling groen, visuele beelden vernieuwd (16/16), axe-core WCAG 2.1 AA in alle zes thema's
op plankaart en resultaat: geen overtredingen. Daarbij drie fouten gevonden en opgelost (zie "Spoor B").

**Wat nog niet goed is**
- **Zon**: de basistekst wordt 17 px en 600, maar vaste kleine maten (13 tot 15 px, zo'n 45 regels in
  `styles.css`) groeien niet mee. De leidraad vraagt minimaal 16 px. Vervolg: die regels op `em` of een token zetten.
- **Krappe contrasten**: Veldboek onverhard tegen water 3,01 en Heide gesloten tegen water 3,00 (eis 3).
- **Tent**: de vijf klassen zijn in kleur niet uit elkaar (ΔE 1,7); onderscheid alleen via dikte, streep en
  helderheid. Bewust (leidraad), maar in het echt in het donker nog niet geprobeerd.
- **Mijn routes** staat in de kop als pictogram (bladwijzer) met naam voor schermlezers; de tekst past niet in
  het smalle paneel. Aanname: vindbaar genoeg. Op de pc loopt de ondertitel bij een resultaat over twee regels.
- Bestond al: de knop km/min is 31 px breed (eis 44).
- De aankondiging staat alleen op de hoofdpagina, niet als je meteen `kamperen.html` opent.

**Wat Oscar moet doen**: zie [Voor Oscar](#voor-oscar) onderaan (merkcheck, domein, samenvoegen).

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
- Oscar (11 dec, 15:55): online zetten zodra alle drie de threads klaar zijn. Dus pas samenvoegen
  (en daarmee live zetten) als ronde 2, Paadjes en de tochten alle drie klaar en groen zijn.
- Oscar (11 dec, 15:56): na een gebruikslimiet automatisch doorgaan. Daarom staat er steeds één
  vervolgbericht klaar ("ga verder volgens docs/PAADJES.md").

## Stappen

| Stap | Status | Notities |
|---|---|---|
| W Workflow door de app | klaar: punten 2 t/m 6 gebouwd (Oscar koos 15:01 om ze mee te bouwen) | [paadjes/WORKFLOW.md](paadjes/WORKFLOW.md) |
| 0 Leidraad in de repo | klaar | stond er nog niet; uit de upload gezet als docs/MERK-PAADJES.md |
| 1 Inventaris | klaar | hieronder |
| 2 Tokens en thema's | klaar | kleuren en kaarten (spoor A), keuze in Voorkeuren, snelknoppen, Kaart donker (spoor B) |
| 3 Contrast meten | klaar | `tools/ontwerp/themacontrast.mjs`, test `tests/test_themas.mjs`; tegen echte schermen: axe in zes thema's |
| 4 Logo | klaar | [logo/paadjes/README.md](logo/paadjes/README.md); iconen in `public/icons/`, service worker `paadjes-app-v1` |
| 5 Nieuwe naam doorvoeren | klaar | zie "Spoor B"; doorverwijzing voorbereid in [paadjes/DOORVERWIJZING.md](paadjes/DOORVERWIJZING.md) |
| 6 Testen | klaar | zie de samenvatting; routecheck: zie "Spoor B" |
| 7 Projectskill paadjes-huisstijl | klaar | `.claude/skills/paadjes-huisstijl/SKILL.md` (met de hand geschreven volgens de skill-creator-opbouw, zonder evals) |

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

## Spoor B (11 dec, bovenop ronde 2)

Oscar (16:54) liet ons zelfstandig doorgaan → spoor B niet wachten op `main`, maar bovenop de branch van
ronde 2 (`claude/project-thread-mgm2df`, gemerged in `bdc403e`). Zodra ronde 2 op `main` staat: `git merge origin/main`.

Keuzes, met de reden:
1. **Opslag één keer overzetten** (`public/overstap.js`, eerste import van `app.js` en `kamperen/ui.js`). Daarna
   nooit meer: wat je in Paadjes weggooit, komt niet terug uit de oude sleutel. Oude sleutels blijven staan.
2. **De datacache houdt `nopaves-data-v1`**: kaartdata komt vanzelf opnieuw; kopiëren kost op een telefoon tijd en
   bandbreedte, zonder winst voor de gebruiker. De app-schil heet `paadjes-app-v1` en ruimt `nopaves-app-*` op.
3. **De router heet intern nog `nopave`**; alleen wat je ziet en `?router=paadjes` zijn nieuw. Minder risico op
   een fout in de rekenkern, en oude links blijven vanzelf werken.
4. **Aankondiging alleen voor bestaande gebruikers** (er stond iets onder de oude namen), één keer, met "Thema
   kiezen" erbij: een nieuwe gebruiker heeft niets aan "heet nu".
5. **Na het plannen klapt het planblok in** (workflowpunt 5); de oude tests openen het nu met Aanpassen.
6. **Met toestemming voor je locatie begint de kaart bij je locatie**, anders waar je de vorige keer keek.

Gevonden en opgelost tijdens het testen:
- De service worker miste `themas.css`, `thema.js` en `weergave.js`: offline was de app half. Opgelost, plus een
  test die de imports volgt (`tests/test_sw_schil.mjs`).
- De punt van het woordmerk kreeg de vorm van een kaartpin (klasse `.punt` bestond al). Nu `.wmpunt`.
- Op de pc stonden de snelknoppen Tent en Zon over het zwevende paneel, en de kop paste niet. Opgelost.
- De ondergrondstrook kleurde niet mee bij een themawissel. Nu via de tokens.

Reviews (de skills `ui-review`, `ui-polish`, `ux-copy` en `accessibility-review` met de hand gevolgd, op de
schermafbeeldingen hierboven en met axe-core): de punten hierboven zijn opgelost; wat overblijft staat onder "Wat
nog niet goed is". Heide heet in de keuze nu "licht, heidepaars".

Routecheck (`paadjes-routecheck`, 11 dec): de rekenkern is niet veranderd (alleen teksten in `bronnen.js`). Voor =
de laatste stand van ronde 2 (`22a640f`), na = deze branch. Alle 12 tochten exact gelijk, met dezelfde nachten, dus
dit is tegelijk de vergelijking "hele voorstel" én "zelfde punten". De ene fout (veluwe-oscar dag 1, 28,6 km) zat er
al in ronde 2.

| Tocht | km per dag (voor → na) | Oordeel | Fouten | Heen en weer (m) | Grootste omweg | Verhard | Drukke wegen (km) | Natuur |
|---|---|---|---|---|---|---|---|---|
| ab-ermelo-garderen | 13,2 → 13,2 | goed → goed | 0 → 0 | 0 → 0 | 1,27 → 1,27 | 19% → 19% | 0,7 → 0,7 | 77% → 77% |
| ab-middelburg-veere | 8,1 → 8,1 | waarschuwing → waarschuwing | 0 → 0 | 0 → 0 | 1,19 → 1,19 | 29% → 29% | 0,1 → 0,1 | 0% → 0% |
| brabant | 16,8 / 20,0 / 18,7 / 12,0 → 16,8 / 20,0 / 18,7 / 12,0 | waarschuwing → waarschuwing | 0 → 0 | 0 → 0 | 1,97 → 1,97 | 13% → 13% | 1,3 → 1,3 | 47% → 47% |
| r1-1-friesland | 16,8 / 29,6 / 15,1 / 18,4 → 16,8 / 29,6 / 15,1 / 18,4 | waarschuwing → waarschuwing | 0 → 0 | 0 → 0 | 1,64 → 1,64 | 44% → 44% | 6,7 → 6,7 | 8% → 8% |
| r1-2-lus-hoogsoeren | 23,3 / 24,3 / 20,0 → 23,3 / 24,3 / 20,0 | waarschuwing → waarschuwing | 0 → 0 | 0 → 0 | 1,84 → 1,84 | 20% → 20% | 1,1 → 1,1 | 58% → 58% |
| r1-3-ermelo-nijmegen | 23,4 / 26,1 / 22,0 / 18,9 / 15,0 → 23,4 / 26,1 / 22,0 / 18,9 / 15,0 | waarschuwing → waarschuwing | 0 → 0 | 0 → 0 | 2,03 → 2,03 | 23% → 23% | 1,9 → 1,9 | 75% → 75% |
| r1-4-heuvelrug | 19,1 / 15,2 / 14,0 → 19,1 / 15,2 / 14,0 | waarschuwing → waarschuwing | 0 → 0 | 0 → 0 | 1,65 → 1,65 | 15% → 15% | 1,9 → 1,9 | 65% → 65% |
| r1-5-terschelling | 38,0 / 8,7 / 5,7 → 38,0 / 8,7 / 5,7 | waarschuwing → waarschuwing | 0 → 0 | 0 → 0 | 1,50 → 1,50 | 8% → 8% | 0,1 → 0,1 | 86% → 86% |
| rondje-kootwijkerzand | 10,7 → 10,7 | goed → goed | 0 → 0 | 0 → 0 | – → – | 8% → 8% | 0,2 → 0,2 | 100% → 100% |
| rondje-valkenburg | 9,3 → 9,3 | goed → goed | 0 → 0 | 120 → 120 | – → – | 17% → 17% | 0,3 → 0,3 | 37% → 37% |
| veluwe-oscar | 28,6 / 26,0 / 12,8 → 28,6 / 26,0 / 12,8 | fout → fout | 1 → 1 | 0 → 0 | 2,27 → 2,27 | 14% → 14% | 0,6 → 0,6 | 75% → 75% |
| veluwe-planner | 18,5 / 22,7 / 19,7 → 18,5 / 22,7 / 19,7 | goed → goed | 0 → 0 | 0 → 0 | 1,88 → 1,88 | 10% → 10% | 0,3 → 0,3 | 79% → 79% |

Fouten na:
- veluwe-oscar, dag 1: 28,6 km, 43% langer dan je doel van 20 km

Daarna (11 dec, avond): ronde 2 op `main` (#42) en hier ingemerged; `/code-review` op PR #44 vond vijf belangrijke
punten (Mijn routes deed niets na het plannen, Zoek bij de start verplaatste in A naar B niet de start, de eindnaam
bleef staan na slepen of wissen, de terugval op de oude sleutel werd niet gebruikt, offline tochten konden
terugkomen tijdens de overstap) en vier kleine. Alle negen verwerkt, met Playwright-stappen erbij.

## Voor Oscar

- **Merkcheck** "Paadjes" bij BOIP en EUIPO (klassen 9, 39, 41, 42), en of Olifantenpaadjes een probleem is.
  Niet door mij gedaan.
- **Domein**: kiezen en registreren (paadjes.nl, paadjes.app of paadj.es), en of de repo of het adres verandert.
  Let op: een eigen domein is een andere *origin*, en dan ziet de nieuwe plek je opgeslagen routes niet zonder
  overdracht. Advies en wat er klaarstaat: [paadjes/DOORVERWIJZING.md](paadjes/DOORVERWIJZING.md). Tot die keuze
  blijft alles op `/nopaves/`.
- **Samenvoegen**: eerst ronde 2, dan Paadjes, dan de kant-en-klare tochten, en pas als alle drie klaar zijn
  (jouw regel). De PR van Paadjes wacht daarop.
- **Even proberen**: kies Tent een keer echt in het donker en Zon in de zon; dat kan een test niet.
