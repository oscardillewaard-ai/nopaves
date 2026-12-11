---
name: paadjes-routecheck
description: Draai de vaste testset van de Paadjes-kampeerplanner (routekwaliteit per dag) en beoordeel de kaartbeelden. Gebruik na elke wijziging aan de router, de kostenfunctie, de etappeverdeling, de groene omweg of de varianten, en vóór elke pull request daarover.
---
<!-- Eigen skill van Paadjes (Ronde 2, R6; heette nopaves-routecheck tot de naamswissel naar Paadjes). Achtergrond: docs/KAMPEERPLANNER.md, sectie "Ronde 2". -->

# Routecheck: de testset van de kampeerplanner

Een route die er in de tests goed uitziet, kan op de kaart nog steeds heen en weer lopen, door een dorp gaan of
een omweg van 2× maken. Deze check draait twaalf vaste tochten met dezelfde planner als de app, geeft elke dag
een kwaliteitsrapport (`public/kamperen/kwaliteit.js`) en maakt kaartbeelden die je zelf bekijkt.

## Wanneer

- Na elke wijziging aan `public/kamperen/planner.js`, `reeks.js`, `kwaliteit.js`, `lus.js`, `etappes.js`,
  `koppeling.js`, aan de router (`public/graaf.js`, `bronnen.js` `maakPlan`) of aan de kostenfunctie (`kern.js`).
- Vóór elke pull request met zo'n wijziging: de voor/na-tabel hoort in de PR.

## Stappen

1. **De graaf van heel NL** moet in `public/graaf-nl/` staan (gitignored). Zo niet:
   ```bash
   gh api -H 'Accept: application/octet-stream' repos/oscardillewaard-ai/nopaves/releases/assets/<asset-id> > /tmp/graaf-nl.tar
   mkdir -p public/graaf-nl && tar -xf /tmp/graaf-nl.tar -C public/graaf-nl
   ```
   (het asset-id staat in de release van de goedgekeurde graaf, zie `public/graaf-nl/goedgekeurd.txt`; voor
   `nl20261209-r4` is dat 853548254, release-asset `graaf-nl20261209-r4.tar`).
2. **Voor-meting** op `main` (in een aparte worktree, of eerst stashen):
   ```bash
   NODE_USE_ENV_PROXY=1 node --max-old-space-size=8000 tools/routecheck/draai.mjs /tmp/rc/voor
   ```
3. **Na-meting** op je branch: hetzelfde naar `/tmp/rc/na`. Eén tocht: zet het id als tweede argument
   (`draai.mjs /tmp/rc/na brabant`). Nooit tegelijk met andere zware processen (de tijden tellen mee).
4. **Kaartbeelden**:
   ```bash
   python3 tools/serve.py &
   CHROMIUM_PAD=/opt/pw-browsers/chromium node tools/routecheck/schermen.mjs /tmp/rc/na
   ```
   Bekijk elk beeld echt (Read-tool). Rood is drukke weg, rode ringen zijn keerpunten (heen en weer).
5. **Tabel**: `node tools/routecheck/tabel.mjs /tmp/rc/voor /tmp/rc/na` geeft de markdown voor/na-tabel en de
   lijst fouten. Zet die in de PR en in `docs/KAMPEERPLANNER.md`.
6. **Poort (hard)**: `node tools/routecheck/poort.mjs /tmp/rc/na` toetst de tochten met een `poort` in
   `tochten.json` (nu Brabant, op de criteria van de routegids: 15–23 km per dag, natuur, verhard, bebouwd, drukke
   wegen, door de Kampina en de Loonse en Drunense Duinen). Code 1 = FOUT: dan geen PR en geen merge, ook niet als
   de rest goed is. Bekijk ook de kaartbeelden van die tocht: de poort meet, maar ziet niet alles (een dorp door).
7. **Eerlijk vergelijken (zelfde punten)**: kiest de nieuwe versie andere nachten, dan zijn de dagen anders en zegt
   een voor/na-beeld weinig over de route zelf. Draai de oude versie (worktree van main, met deze
   `tools/routecheck/` erin) met de nachten van "na" vast en zet beide tabellen in de PR:
   ```bash
   NACHTEN_UIT=/tmp/rc/na NODE_USE_ENV_PROXY=1 node --max-old-space-size=8000 tools/routecheck/draai.mjs /tmp/rc/voor-zelfde
   node tools/routecheck/tabel.mjs /tmp/rc/voor-zelfde /tmp/rc/na
   ```
   Zeg in de PR steeds welke vergelijking een beeld is: "hele voorstel" (eigen nachten) of "zelfde punten".

## Beoordelen

Per dag kijkt het rapport naar: heen en weer over hetzelfde pad (fout boven 150 m), omwegfactor tegen
hemelsbreed (waarschuwing 1,6, fout 2,0; bij groene omweg ruimer), lengte tegen je dagdoel (fout 35% erboven),
verhard, straten (proxy voor bebouwing), drukke wegen (fout boven 3 km), stukken zonder toegang en dubbel
gelopen tussen dagen. De drempels en waarom staan in `docs/KAMPEERPLANNER.md` (R1b).

De leidraad is de routegids die Oscar gaf (alleen als criteria, niets eruit overnemen): ongeveer 15–20 km per
dag, zoveel mogelijk natuur en onverhard, weinig bebouwing en drukke wegen. Kijk daarom ook op het beeld:

- loopt de route door het natuurgebied of erlangs?
- gaat hij door een dorp waar een pad eromheen ligt?
- is er een stuk heen en weer dat het rapport mist?

**Klaar** betekent: geen nieuwe fouten tegen de voor-meting, de bekende fouten uitgelegd (de planner meldt ze
zelf of ze zijn een vaste keuze in de testset), en de beelden bekeken. Zeg het eerlijk als iets slechter werd.

## Bestanden

- `tools/routecheck/tochten.json`: de twaalf tochten (Oscars Veluwetocht, vijf uit ronde 1, Brabant, rondjes,
  A naar B). Nieuwe probleemtochten hier toevoegen, met een id.
- `tools/routecheck/draai.mjs`, `plekken.mjs`, `schermen.mjs`, `tabel.mjs`.
