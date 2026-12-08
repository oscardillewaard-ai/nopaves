# Kampeerplanner en graaf voor heel Nederland

## Samenvatting (gewone taal)

*Wordt bijgewerkt na elke mijlpaal.* Stand 2026-12-08: gestart. Deel A blijkt voor een groot deel al
gebouwd op een open PR (#26); dat werk is samengevoegd op de werkbranch en wordt nu afgemaakt. De
kampeerplanner (deel B) en de nieuwe look (deel C) zijn begonnen.

## Hervatten

Begint een sessie met "ga verder": lees dit bestand en ga verder bij de eerste stap die niet `klaar` is.
Werkbranch: `ccr-1c759432-qufpev` (de omgeving dwingt deze sessiebranch af; PR's gaan van hier naar
`main`). Er staat één vervolgbericht gepland ("ga verder volgens docs/KAMPEERPLANNER.md", ~5 uur na de
start en opnieuw na elke mijlpaal).

## Status

| Stap | Status | Toelichting |
|---|---|---|
| A0 Stand van zaken | klaar | zie hieronder |
| A1 Losse eindjes | klaar | testsstap bewezen (run 48112270001 faalt na 12 s), beslisregel op het totaal |
| A2 Heel Nederland | bezig | fase 0–3 klaar (PR #26); fase 4: `?graaf=nl` werkt (terugval regio, dan tegels); poort in 5 regio's gemeten (Node); browsermeting en zeeblokken open |
| A3 POI-lagen | bezig | hulpagent: POI-lagen en veerponten in de NL-build |
| B11 Huttenkaart | bezig | hulpagent |
| B0 Kampeerdataset | bezig | staat in `public/data/kampeerplekken.geojson` (+ `.csv`) |
| B1–B10 | open | |
| C1/C2 Onderzoek, richting, logo | bezig | hulpagent |
| C3 Doorvoeren | open | pas na de kampeerplanner-UI |

## A0. Stand van zaken (2026-12-08)

Gelezen: docs/VOORTGANG.md, docs/GRAAF-PROEF.md, docs/PLAN-heel-nederland.md (op main én op de branch van
PR #26), de open issues en PR's, de workflows en `git log` sinds begin november.

**Wat er van de graaf af is**
- Regio Delft (48 blokken, 14,7 MB): de vooraf bewerkte graaf is daar **sinds v1.1.0 (2026-11-20) de
  standaard** voor rondje en station, en sinds v1.2.0 rekent de Nopave-router daar ook A naar B.
  `?graaf=tegels` geeft de oude werking. Open punt 1 uit de opdracht ("vooraf standaard maken in Delft")
  is dus al gedaan; alleen de beslisregel in GRAAF-PROEF.md meet nog "route A" in plaats van het totaal (A1).
- De wekelijkse workflow `graaf.yml` (Delft) draait elke maandag met succes (runs van 30-11 en 7-12) en
  opent een PR `chore: graaf vJJJJMMDD-rN`. Drie van die PR's staan open en zijn nooit samengevoegd
  (#28, #34, #35); live staat nog `v20261120-r4`.
- **Heel Nederland (PR #26, open, niet samengevoegd)**: fase 0 (metingen), fase 1 (BGT voor heel NL via
  de PDOK-download, 2,34 GB afgeleid bestand, oordeel 99,93–100% gelijk), fase 2 (12 provincies parallel in
  29 min) en fase 3 (samenvoegen: 1.260 blokken, 14,5 mln wegstukken, 156 MB gzip, 605 stations) zijn klaar.
  De graaf staat als proefrelease `graaf-nl20261121-r1`; de deploy zet hem pas in de site als
  `public/graaf-nl/goedgekeurd.txt` een versie noemt (bestaat nog niet). Open: fase 4 (de app leest hem),
  fase 5 (kwaliteitspoort per provincie), fase 6 (livegang).

**Wat er sinds de proef is veranderd**
- Bron: Geofabrik in plaats van OpenFreeMap-tegels (v20261120-r4); BGT via de PDOK-download (PR #26).
- De Nopave-router kiest uit 5 kandidaten op de Nopav.es-score; standaard voor A naar B binnen de graaf.
- Nieuwe huisstijl Veldboek (v1.3.0).
- De deploy van de laatste commit op main (b00d142, 26-11) is mislukt door een storing bij GitHub
  ("No artifacts named github-pages"); live staat dus de versie van 26-11 11:28. De volgende push naar main
  deployt opnieuw.

**Bekende open punten uit de opdracht, nagekeken**
1. `?graaf=vooraf` standaard in Delft: **al gedaan** (v1.1.0). Beslisregel nog aanpassen: A1.
2. "Tests"-stap 0 s: **er draaiden wel tests.** De log van run 47828461771 toont `# tests 51, # pass 51`
   in 0,56 s; de stappenlijst rondt af op seconden. Wel verbeterd: zie A1.
3. Geofabrik en Overpass zijn in deze sandbox nog steeds geblokkeerd. GitHub-releases zijn wél bereikbaar
   (de NL-graaf van 157 MB in 6,5 s gehaald): lokaal testen met de echte NL-graaf kan dus.

**Ongeluk tijdens het samenvoegen (opgelost)**: de eerste push van de werkbranch startte via hun
push-trigger ook `fase0.yml` (12 BGT-downloads) en `graaf-nl.yml`. Beide binnen een halve minuut gestopt.
De push-triggers van `fase0.yml` en `bgt.yml` zijn weggehaald (alleen nog met de hand). `bgt.yml` loopt
bewust door: zijn artifact (bewaard 7 dagen) was verlopen, en `graaf-nl.yml` heeft het nodig voor een nieuwe
NL-build met de POI-lagen (A3). Het artifact wordt nu 30 dagen bewaard.

## A1. Losse eindjes

**Testsstap in de graafworkflow** (gecontroleerd):
- Er draaiden altijd tests (zie hierboven). Verbeterd: de unit-tests draaien nu **vóór** download en bouw
  (ze hangen niet van de nieuwe graaf af), dus een fout stopt de run binnen een minuut; `shell: bash` zet
  `pipefail` aan zodat `tee` een fout niet verbergt; en de stap faalt ook als er nul tests draaiden.
  `graaf-nl.yml` had geen unit-tests; nu wel (ook `test:graaf`).
- Lokaal gecontroleerd: dezelfde stap geeft exit 0 bij 57 geslaagde tests en exit 1 met één falende test.
- Bewijs in GitHub Actions: branch `exp/falende-test-bewijs` met een bewust falende test, `graaf.yml` daarop
  met de hand gestart (run 48112270001): **faalt na 12 s** bij "Unit-tests" (`# tests 58, # fail 1`), download,
  bouw en PR overgeslagen. De branch is vastgelegd in docs/branches-archief.md; verwijderen kan ik hier niet
  (de proxy weigert het), zie "Voor Oscar".

**Beslisregel** (GRAAF-PROEF.md, sectie "Beslisregel bijgesteld"): voortaan de koude mediaan van de tijd tot het
definitieve resultaat, niet tot route A. Waarom: dat is het wachten dat de gebruiker merkt, en de voorbewerking
haalt juist het wachten op data weg dat ná route A kwam. Met de nieuwe regel is regel 1 achteraf gehaald
(70–90% sneller).

## A2. Heel Nederland

**App (fase 4)**: `?graaf=nl` laadt `graaf-nl/actueel.json` (heel NL, uit de release); ontbreekt die, dan
`graaf/` (regio Delft), daarbuiten de kaarttegels zoals altijd. Blokken van beide in de datacache
(Cache Storage, `nopaves-data-v1`). De opdracht noemt IndexedDB; Cache Storage is hier al de opslag voor
tegels en blokken, werkt offline en bewaart HTTP-antwoorden zonder omzetten, dus die blijft (zelfde doel).
Lokaal getest met release `graaf-nl20261121-r1` (157 MB in 6,5 s gehaald via de REST-API).

**Kwaliteitspoort in vijf regio's** (gemeten in Node, `tools/graaf/regios_nl.mjs`, ruwe cijfers
`docs/graaf-nl/regios.json`; tijd is rekentijd in Node zonder worker, geen browsermeting):

| Regio | Geval | Graaf | Score | km | Onverhard | Oordeel gelijk | BRouter (score, s) |
|---|---|---|---|---|---|---|---|
| Veluwe | rondje-10 Kootwijkerzand | vooraf | 88 | 10,7 | 92% | 100% | |
| Veluwe | Ermelo station → Garderen | vooraf | 75 | 13,5 | 82% | 99,8% | 75 (6,1 s; Nopave 0,5 s) |
| Zuid-Limburg | rondje-10 Valkenburg | vooraf | 76 | 9,3 | 83% | 99,95% | |
| Zuid-Limburg | Valkenburg → Gulpen | vooraf | 70 | 9,7 | 80% | 100% | 71 (4,3 s; 0,3 s) |
| Zeeland | rondje-10 Domburg | vooraf | 62 | 9,7 | 72% | 99,3% | |
| Zeeland | Middelburg → Veere | vooraf | 66 | 8,2 | 71% | 100% | 64 (3,9 s; 0,3 s) |
| Drenthe | rondje-10 Appelscha | vooraf | 81 | 10,3 | 91% | 100% | |
| Drenthe | Assen → Rolde | vooraf | 64 | 7,5 | 68% | 100% | 62 (4,5 s; 0,3 s) |
| Drenthe | station-15 Appelscha | – | – | – | – | – | geen station op ~15 km (klopt: Appelscha heeft geen station dichtbij) |
| Wadden | rondje-10 West-Terschelling | **tegels** | 84 | 10,6 | 88% | – | terugval: zeeblokken ontbreken |
| Wadden | West-Terschelling → Formerum | vooraf | 73 | 8,4 | 83% | 100% | 68 (12,0 s; 0,2 s) |

- Oordeel per regio 99,6–100% (eis 98%): gehaald. Nopave tegen BRouter: score gelijk of hoger op 4 van 5.
- **Gat**: aan de kust ontbreken de zeeblokken in het manifest (open punt 1 van PR #26), dus een rondje op
  Terschelling valt terug op de tegels (wel juist, maar traag). Wordt in de build opgelost (A3-agent).
- Lange afstand voor de kampeerplanner: Leeuwarden → Appelscha als één A-naar-B: 72,4 km, 5,8 s, 277 MB
  geheugen in Node (Nopave op de NL-graaf). Ermelo → Nijmegen: de ellips raakt Duitsland, dus BRouter
  (75,6 km, 10,4 s). Beide bruikbaar als basisroute.

**Pipeline**: `bgt.yml` (run 48111214783) is geslaagd (68 min); het artifact `bgt-afgeleid` blijft 30 dagen.
Daarmee kan `graaf-nl.yml` opnieuw bouwen met de POI-lagen en veerponten zodra A3 klaar is.

## Keuzes en afwijkingen van de opdracht

- **Eén sessiebranch** in plaats van korte branches per onderdeel: de omgeving dwingt
  `ccr-1c759432-qufpev` af. PR's gaan per mijlpaal van daar naar main.
- **Hulpagenten parallel** (op verzoek "werk aan meerdere dingen tegelijk"): POI-lagen + veerponten,
  Huttenkaart, UI-onderzoek + logo, elk in een eigen worktree; hun werk wordt na controle samengevoegd.

## Metingen

Zie A2 (regio's). Browsermetingen (koud/warm, mediaan van 3) volgen op de mijlpaal.

## Aannames

- Omwegfactor 1,3 voor het stukje van de route naar een slaapplek en terug (hemelsbreed × 1,3 ≈ lopen);
  niet gemeten, wordt na het echte routeren per etappe zichtbaar (geschat tegen echt).
- Standaardtempo 12 min/km (5 km/u met bepakking), 8 min per 100 m klimmen, 10 min pauze per 2 uur: vuistregels,
  instelbaar.

## Open punten

- Drie wekelijkse graaf-PR's voor Delft (#28, #34, #35) staan open. Vervallen als heel NL live gaat.

## Voor Oscar

- Branch `exp/falende-test-bewijs` verwijderen (de proxy laat mij dat niet doen; vastgelegd in
  docs/branches-archief.md).
- Om 16:52 UTC startte een push per ongeluk `fase0.yml`; binnen 30 s gestopt, geen downloads bij PDOK.

## Voor later

- Korte gebruikersmeldingen per camping (vraagt een server, dus niet nu).
- Budget per tocht.
- Koppeling met boekingsplatforms.
