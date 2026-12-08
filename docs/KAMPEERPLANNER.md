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
| A1 Losse eindjes | bezig | testsstap: gecontroleerd en verbeterd; bewijs met falende test loopt |
| A2 Heel Nederland | bezig | fase 0–3 klaar (PR #26, samengevoegd op de werkbranch); fase 4–6 (app, poort, livegang) open |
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
  met de hand gestart. Uitkomst: *loopt*.

## Keuzes en afwijkingen van de opdracht

- **Eén sessiebranch** in plaats van korte branches per onderdeel: de omgeving dwingt
  `ccr-1c759432-qufpev` af. PR's gaan per mijlpaal van daar naar main.
- **Hulpagenten parallel** (op verzoek "werk aan meerdere dingen tegelijk"): POI-lagen + veerponten,
  Huttenkaart, UI-onderzoek + logo, elk in een eigen worktree; hun werk wordt na controle samengevoegd.

## Metingen

*(volgen)*

## Aannames

*(volgen)*

## Open punten

- Drie wekelijkse graaf-PR's voor Delft (#28, #34, #35) staan open. Vervallen als heel NL live gaat.

## Voor Oscar

- *(volgt; wordt bijgehouden)*

## Voor later

- Korte gebruikersmeldingen per camping (vraagt een server, dus niet nu).
- Budget per tocht.
- Koppeling met boekingsplatforms.
