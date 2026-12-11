# De route door Paadjes: hoe je van idee naar route komt

Gevraagd door Oscar op 11 dec 2026: "zoek uit wat de beste workflow is" in de app, voor
Rondje, A naar B, Kamperen en Meer. Dit is onderzoek en een voorstel. Er is nog niets gebouwd.

**Hoe het onderzocht is.** Nagekeken: de app op `main` (f218f12) doorgelopen via de knoppen
met Playwright, op een telefoon (390 × 844) en op de pc (1280 × 800), 13 stappen per toestel
(script: `test-uitvoer/loop.mjs`, niet in git). De schermen hieronder komen daaruit. Ronde 2 van
de kampeerplanner verandert de soortkeuze in **Rondje | A naar B | Kamperen | Meer** (Station
gaat onder Meer). Dat staat nog niet op GitHub, dus dat deel is beschreven op basis van wat
die thread meldde, niet gezien.

## Kort

Rondje is al goed: drie tikken van openen tot route, en op de telefoon zie je daarna meteen de
score, de lengte en GPX. Dat is sneller dan komoot en Strava. De rest van de app volgt niet
hetzelfde patroon. A naar B, Meer en vooral Kamperen werken elk net anders. Het voorstel: **één
vast ritme voor elke soort route**, zodat je het één keer leert.

```
Soort  →  Waar  →  Hoe ver  →  Plan  →  Route (score, km, GPX)  →  Aanpassen · Bewaren · Delen
```

| Soort | Waar | Hoe ver | Daarna |
|---|---|---|---|
| Rondje | start | km of minuten | route |
| A naar B | start en eind | (volgt uit start en eind) | route |
| Kamperen | start en eind, of een rondje vanaf de auto | dagen en km per dag | voorstel, dan dagplanning |
| Meer (tekenen, in gebied, elke straat, station) | per soort | per soort | route |

## Wat er nu gebeurt (gezien)

### 1. Eerste keer openen

![Eerste bezoek op de telefoon](workflow/telefoon_01_eerste-bezoek.png)

- Je ziet heel Nederland en "Tik op de kaart of gebruik je locatie". Wie op deze zoom tikt,
  raakt al snel water: "Dat punt ligt in het water. Kies een plek op land." (gezien bij een
  tik midden op de kaart).
- Er bestaat een welkomstblok met "Gebruik mijn locatie" (`#welkom` in index.html), maar het
  stond in deze doorloop verborgen.

### 2. Rondje: goed

![Resultaat rondje op de telefoon](workflow/telefoon_05_rondje-resultaat.png)

- Locatie of zoeken, afstand (5 / 10 / 15 / 20 of plus en min), "Plan rondje". Daarna klapt
  het paneel in tot score, km, aandeel onverhard en GPX: de kaart krijgt de ruimte.
- Op de pc staat onder de route het hele planblok nog een keer ("Aanpassen" met soort,
  start, afstand). Het paneel wordt daardoor lang, en het is niet meteen duidelijk of je de
  route nu aanpast of een nieuwe maakt.

![Resultaat rondje op de pc](workflow/desktop_05_rondje-resultaat.png)

### 3. A naar B: start en eind zitten in één regel

![A naar B met twee punten](workflow/telefoon_09_a-naar-b-twee-punten.png)

- De regel zegt "Start: op de kaart" met daaronder "eind op de kaart · sleep om te
  verschuiven". Er is één zoekknop; die zoekt alleen de start. Een eindpunt zoeken op naam
  kan niet, alleen tikken op de kaart.
- komoot, Strava en de kampeerplanner zelf werken met twee regels: start en eind, elk met
  zoeken, locatie en tikken.

### 4. Meer: drie soorten dingen in één lijst

![Meer met Mijn routes open](workflow/telefoon_12_mijn-routes.png)

- In de lijst staan **andere manieren om te plannen** (Tekenen, In gebied, Elke straat),
  **een ander scherm** (Kampeertocht) en **je bibliotheek** (GPX openen, Mijn routes).
- Als Meer open is, blijft de vorige soort eronder staan: "A naar B" onderstreept, met
  "Plan route · kies start en eind". Je ziet niet goed in welke soort je nu zit.
- Mijn routes zit diep: Meer, dan Mijn routes, dan scrollen.

### 5. Kamperen: een andere app

![Kampeerplanner op de telefoon](workflow/telefoon_13_kamperen-start.png)

- Eigen pagina met eigen kop (oud woordmerk, acht knoppen in de balk op de pc, waarvan vijf
  nog grijs), eigen stappen (Opzet, Voorstel, Dagplanning, Klaar voor vertrek) en een start en
  eind die je **typt**, terwijl je in de rest van de app op de kaart tikt.
- Waar je was, gaat niet mee: de link geeft alleen de vlaggen door (`kamperen.html` +
  `location.search`, app.js r. 3424). Je was in Delft en begint weer bij heel Nederland, met
  honderden slaapplekken tegelijk op de kaart.

![Kampeerplanner op de pc](workflow/desktop_13_kamperen-start.png)

## Hoe andere route-apps het doen

| App | Ritme | Wat Paadjes ervan kan leren |
|---|---|---|
| komoot | sport kiezen, start (tikken of zoeken), bestemming, rondje of enkele reis, voorkeuren met een schuifjes-icoon, verharding per stuk in de zijbalk | rondje en enkele reis zijn één planner met een schakelaar, niet twee schermen |
| Strava | Kaarten, Route maken, sport, start, punten zetten; voorgestelde routes met afstand en hoogte, en drie routes om te vergelijken | drie voorstellen naast elkaar (doet Paadjes al met A, B en C) |
| Trail Router | start (locatie of kaart), afstand, voorkeur voor groen of verlicht, route, GPX | weinig keuzes vooraf; de voorkeur is één regel |

Bronnen: [komoot hulp: routeplanner](https://www.komoot.com/help/routeplanner),
[komoot: wat is er nieuw](https://www.komoot.com/da-dk/whats-new),
[Strava hulp: routes maken op mobiel](https://support.strava.com/en-us/articles/15401660-creating-routes-on-mobile),
[Trail Router in de App Store](https://apps.apple.com/us/app/-/id1500479574).
De stappen van komoot en Strava komen uit hun hulppagina's en artikelen, niet uit eigen
gebruik; hun schermen kunnen intussen iets anders zijn.

Wat Paadjes al beter doet dan deze drie: een rondje op afstand in drie tikken, zonder account,
en na het plannen meteen de score en het aandeel onverhard.

## Voorstel, op volgorde van wat het meeste oplevert

1. **Kamperen in hetzelfde ritme** (deels in ronde 2). De kampeerplanner begint met dezelfde
   startregel als Rondje en A naar B (tikken, locatie of zoeken), en neemt mee waar je was:
   kaartuitsnede en start in de link (`#p=…`). De stappen Voorstel en Dagplanning blijven,
   die zijn eigen aan kamperen. In de balk alleen wat in deze stap kan; de rest verschijnt
   als het kan, in plaats van grijs te wachten.
2. **A naar B met twee regels**: Start en Eind, elk met locatie, zoeken en tikken. Een tik op
   de kaart vult de eerste lege regel. Een knop "Keer om" tussen de twee (die naam gebruikt de oude interface al).
3. **Meer opsplitsen.** Onder Meer alleen andere manieren van plannen (Station, Tekenen, In
   gebied, Elke straat). **Mijn routes** en **GPX openen** naar een vaste plek in de kop (een
   bladwijzer-icoon met tekst "Mijn routes"), want dat is wat je terugzoekt, geen manier van
   plannen. Als Meer open is, de vorige soort niet meer als gekozen tonen.
4. **Eerste bezoek**: het welkomstblok tonen met "Gebruik mijn locatie" en "Zoek een plek",
   en de kaart daarna onthouden. Tikken op heel Nederland blijft mogelijk.
5. **Na het plannen op de pc**: onder de route één knop "Aanpassen" die het planblok opent,
   in plaats van het hele blok er nog eens onder.
6. **Dezelfde woorden overal**: "Plan rondje", "Plan route", "Plan tocht"; "Nieuwe route" op
   één plek (nu "Nieuw", "Nieuwe route" en "Opnieuw" door elkaar); GPX, Link en Bewaar in elke
   soort in dezelfde volgorde.

### Wat waar thuishoort

- Punt 1 raakt het werk van ronde 2 (soortkeuze met Kamperen). Doorgegeven aan die thread is
  alleen de bevinding; wat zij al bouwen gaat voor.
- Punten 2 tot 6 kunnen in het Paadjes-werk (spoor B, na ronde 2), omdat daar alle teksten
  en schermen toch al worden aangepakt. Elk punt krijgt dan een Playwright-test die via de
  knoppen werkt, zoals CLAUDE.md vraagt.
- Niet gemeten: hoe echte gebruikers dit ervaren. De lokale teller (`nopaves.log`) zou kunnen
  laten zien hoe vaak Meer en Mijn routes gebruikt worden, maar die staat alleen in jouw eigen
  browser.
