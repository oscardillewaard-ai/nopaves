# Paadjes: van Nopav.es naar Paadjes (voortgang)

Leidraad: [MERK-PAADJES.md](MERK-PAADJES.md). Dit bestand is het werkboek: per stap de status,
keuzes en aannames, en onderaan "Voor Oscar". "Ga verder" = lees dit bestand en ga door bij de
eerste open stap.

## Samenvatting (nog niet af)

Stap 1 (inventaris) is klaar. De rest wacht deels op ronde 2 van de kampeerplanner, zie
"Werkwijze naast ronde 2". De echte samenvatting (screenshots per thema, contrasttabel, wat nog
niet goed is) komt hier bij de oplevering.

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
| W Workflow door de app | klaar (voorstel) | [paadjes/WORKFLOW.md](paadjes/WORKFLOW.md); punten 2–6 eventueel in spoor B |
| 0 Leidraad in de repo | klaar | stond er nog niet; uit de upload gezet als docs/MERK-PAADJES.md |
| 1 Inventaris | klaar | hieronder |
| 2 Tokens en thema's | open (spoor B, deels A) | |
| 3 Contrast meten | open (spoor A) | |
| 4 Logo | open (spoor A) | |
| 5 Nieuwe naam doorvoeren | open (spoor B) | |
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

## Voor Oscar

- **Merkcheck** "Paadjes" bij BOIP en EUIPO (klassen 9, 39, 41, 42), en of Olifantenpaadjes een
  probleem is. Niet door mij gedaan.
- **Domein** kiezen en registreren (paadjes.nl, paadjes.app of paadj.es), en of de repo of het
  adres verandert. Tot die keuze blijft alles op `/nopaves/`; ik bereid alleen de doorverwijzing voor.
- **Samenvoegen:** eerst de PR van ronde 2, dan pas die van Paadjes.
