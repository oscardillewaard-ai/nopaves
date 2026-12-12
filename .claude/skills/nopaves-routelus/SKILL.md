---
name: nopaves-routelus
description: Eén ronde van de doorlopende routekwaliteitslus van Nopav.es: de vondsten van de wekelijkse meting lezen, de grootste winst kiezen, de oorzaak vinden en één verbeter-PR maken. Gebruik voor de wekelijkse routine en als iemand vraagt de router verder te verbeteren.
---
<!-- Eigen skill van Nopav.es. Achtergrond: docs/ROUTEKWALITEIT-LUS.md. -->

# Routelus: één ronde verbeteren

Het doel: steeds op nieuwe plekken nieuwe routes testen met wisselende instellingen, zien wat er misgaat en blijven
verbeteren tot de router zo goed is als hij kan worden. Leidraad zijn de criteria van de routegids: ongeveer 15–22 km per
dag, zoveel mogelijk natuur en onverhard, weinig bebouwing en drukke wegen. En: zo onafhankelijk mogelijk van
BRouter.

## Regels die nooit wijken

- **Eén oplossing per PR**, en nooit een tweede verbeter-PR zolang er een open staat (kijk met
  `gh api 'repos/oscardillewaard-ai/nopaves/pulls?state=open'` naar PR's met `routelus` in de titel). Staat er een open:
  stop en meld dat in één regel.
- **Nooit samenvoegen.** Oscar voegt samen.
- **De controleset nooit bekijken** om een oplossing te kiezen: geen kaartbeelden, geen losse gevallen met
  `"deel":"controle"`. Alleen het totaalcijfer in de tabel.
- Nooit drempels, gewichten (`score.mjs`) of de set aanpassen om groen te worden. Nooit gevallen uit de set halen.
- Werk volgens CLAUDE.md: korte branch, PR naar main met wat, waarom, metingen, kaartbeelden voor en na.

## Stappen

1. **Vondsten lezen.** De laatste run staat op de branch `routekwaliteit-data`, in `runs/<datum>/`
   (`samenvatting.md`, `vast/`, `verken/`, `verken-set.json`) en `trend.csv`:
   ```bash
   git fetch origin routekwaliteit-data && git worktree add /tmp/data origin/routekwaliteit-data
   ```
   Vergelijk de laatste regel van `trend.csv` met de vorige: ging iets achteruit zonder verklaring, dan is dat het
   eerste werk.
2. **Promoveren.** Zet de vondsten van de verkenner in de vaste set:
   `node tools/routekwaliteit/promoveer.mjs /tmp/data/runs/<datum>/verken-set.json /tmp/data/runs/<datum>/verken`.
   Die wijziging (`sets/gevonden.json`) gaat mee in je PR.
3. **Kiezen.** Neem uit "Meeste winst" (oefenset en verkenner) de groep gevallen met dezelfde oorzaak die de meeste
   winst geeft. Soorten oorzaak: langs in plaats van door het natuurgebied (natuurgat), door een dorp, BRouter-terugval
   (Nopave vond niets), heen en weer, te lang of te kort. Het open geval Brabant dag 3 (door Helvoirt) gaat voor.
4. **Graaf** in `public/graaf-nl/` (zie de skill `nopaves-routecheck`, stap 1), dan **nameten** op main:
   ```bash
   for d in 1 2 3; do NODE_USE_ENV_PROXY=1 node --max-old-space-size=4500 tools/routekwaliteit/draai.mjs tools/routekwaliteit/sets/natura2000-v1.json /tmp/rk/voor $d/3 & done; wait
   ```
   (en `sets/gevonden.json` naar dezelfde map, `/tmp/rk/voor-gevonden`).
5. **Diagnose.** Bekijk de gekozen gevallen op de kaart: `<uitmap>/gevallen/<id>.json` heeft de lijn. Zoek de oorzaak in
   de code (kostenfunctie in `kern.js`, router `graaf.js`, `bronnen.js` `maakPlan`, planner in `public/kamperen/`).
   Schrijf de oorzaak in één zin op voordat je iets verandert.
6. **Oplossen**, de kleinste wijziging die de oorzaak raakt. Unit-test erbij.
7. **Na-meting** naar `/tmp/rk/na` en de ratel:
   ```bash
   node tools/routekwaliteit/tabel.mjs /tmp/rk/voor /tmp/rk/na
   ```
   Ratel rood: niet indienen; terug naar stap 5 of stoppen en eerlijk melden wat je vond. Ook de kernset en de
   Brabant-poort (skill `nopaves-routecheck`) en `npm run test:unit`.
8. **PR** met de titel `fix: routelus, <oorzaak in gewone taal>`, de tabel voor en na (oefen en controle), de
   kaartbeelden van de gekozen gevallen voor en na, en wat er nog niet goed is. Het label `idee` op een issue voor
   alles wat je zag maar niet oploste.

9. **Kant-en-klare tochten** (docs/TOCHTEN.md). Lees `runs/<datum>/tochten-keuring.json` (of draai
   `tools/routekwaliteit/tochten.mjs`). Per advies:
   - `vernieuwen` (de router van nu rekent dezelfde tocht minstens 3 punten beter, zonder nieuwe fout): nieuwe lijnen
     schrijven met de generator van de tochten, kaartbeelden voor en na bekijken;
   - `slaapplek weg`: die tocht opnieuw maken met de generator (`tools/tochten/maak.mjs`) en alleen opnemen als hij door
     de keuring van docs/TOCHTEN.md komt;
   - `slechter`: niets vervangen; dit is een terugval van de router of de graaf en gaat vóór alles in stap 3;
   - na een samengevoegde routerverbetering ook per gebied opnieuw genereren en vervangen als de beste nieuwe tocht
     minstens 3 punten hoger scoort.
   Dit is een eigen PR (`chore: tochten opnieuw gekeurd`), los van de routerverbetering, met een nieuwe tochtversie
   (`t…`) en de tabel oud/nieuw per tocht.

## Klaar

Eén PR met een groene ratel en een duidelijke winst op de gekozen oorzaak, of een eerlijke melding dat er deze week
geen veilige verbetering was (met wat je vond). Zeg bij elke bewering of je het gemeten of aangenomen hebt.
