# UI-review Nopav.es (C1), 8 december 2026

**Waarvoor**: een rondje, een route naar een station of van A naar B plannen over zo veel mogelijk onverhard.
**Voor wie**: trailrunners en hardlopers in Nederland, thuis aan het plannen (pc of telefoon) en soms onderweg.
**De ene taak**: start kiezen, lengte kiezen, plannen, en de route zien en meenemen (GPX).

## Hoe bekeken

- De app (stand `b00d142`, v1.3.0) lokaal geserveerd met `tools/serve.py` en in Chromium bekeken met Playwright:
  telefoon 390 × 844 en pc 1440 × 900, licht en donker. 28 schermafbeeldingen in [ui-review/voor/](ui-review/voor/),
  gemaakt met `tools/ontwerp/richtingen/review-schermen.mjs`. Daarbij gemeten (paneelhoogte, rekentijd, foutteksten,
  toegankelijke namen, tabvolgorde): [ui-review/voor/metingen.json](ui-review/voor/metingen.json). Aanraakdoelen:
  `tools/ontwerp/richtingen/doelen.mjs`.
- Wat ik **niet** gecontroleerd heb: een echte telefoon (alleen Chromium met telefoonmaten), echte GPS, een
  schermlezer (alleen de toegankelijkheidsboom via `ariaSnapshot`), axe-core (niet geïnstalleerd in deze omgeving;
  ONTWERP.md meldt 0 overtredingen bij v1.3.0), de live site zelf (github.io is hier niet bereikbaar; de code is gelijk
  aan `main`).
- Skills: `ui-design-review:ui-review` (werkwijze en indeling hieronder), `ui-design-review:ui-compare` (§4),
  `uxkin:no-ui-slop` en `frontend-design:frontend-design` (voor de richtingen). De UXKIN-MCP-server was niet verbonden
  (proxy weigert), dus de vergelijking in §4 komt uit kennis, niet uit opgevraagde voorbeelden.

## 1. De C0-punten nagelopen

| C0-punt | Oordeel | Bewijs |
|---|---|---|
| Onderste sheet neemt bij het begin de helft van het scherm | **Klopt** | 446 van 844 px = 53% (`metingen.json`, [telefoon-01](ui-review/voor/telefoon-01-begin-licht.png)). De piek is zo hoog als de plankaart tot en met de knop (`public/app.js:2941-2948`), dus elke regel in de plankaart kost kaart. Op 390 px lopen de snelkeuzes naar een eigen regel, wat 52 px extra kost. |
| Op de pc is het paneel grotendeels leeg | **Klopt** | De inhoud stopt op 438 van 900 px; de onderste helft van het vaste zijpaneel van 440 px is leeg ([pc-01](ui-review/voor/pc-01-begin-licht.png)). |
| Uitgeschakelde "Plan rondje" is grijs op grijs en zegt niet waarom | **Klopt** | `public/styles.css:734`: doorzichtig, inkt-3, rand `--rand` (1,4:1 tegen het paneel). Geen `aria-describedby`, geen `title`; de reden staat alleen indirect twee regels hoger ("Tik op de kaart…"). In donker hetzelfde ([telefoon-19](ui-review/voor/telefoon-19-begin-donker.png)). |
| Tijdens het rekenen alleen een loopicoontje en "Stop" | **Klopt** | Bewust zo gebouwd: `styles.css:302` ("zonder tekst"), de status staat in een `sr-only`-element (`index.html:256`) en de piekbalk krijgt een lege `psamen` (`app.js:841`). Gemeten: in Delft 3,3 s (graaf), buiten de graaf (Utrecht) eerste route na 3,8 s en klaar na 12,4 s, een start in het water 34 s, offline na 60 s nog steeds bezig ([telefoon-15](ui-review/voor/telefoon-15-rekenen-3s.png), [telefoon-17](ui-review/voor/telefoon-17-offline.png)). De tekst die er wél is ("Rondjes zoeken…", "Paden ophalen: 3 van 12 kaarttegels") ziet niemand. |
| Startpunt in het IJsselmeer zonder waarschuwing geaccepteerd | **Klopt, en erger** | Met een echte tik op het IJsselmeer: geen melding, knop actief ([telefoon-02](ui-review/voor/telefoon-02-start-in-ijsselmeer.png)). Er is alleen een rechthoek-controle "in Nederland" (`app.js:349`, `559`). Na 34 s volgt een fout, maar die is **op de telefoon onzichtbaar**: `#fout` staat onder de planknop (`app.js:3159`) en wordt in de piek verborgen (`styles.css:430`). Je ziet dus 34 s een poppetje en daarna niets ([telefoon-03](ui-review/voor/telefoon-03-fout-water.png)). De tekst zelf is "Het lukte niet bij BRouter: geen enkel rondje gevonden: geen heenweg naar het keerpunt; geen heenweg naar het keerpunt; …" (8 keer herhaald). |
| "↶" heeft geen tekst; "?" niet te vinden als knop | **Deels** | Beide hebben een toegankelijke naam via `aria-label` ("Ongedaan maken", "Uitleg"; `index.html:89-90`), dus een schermlezer hoort iets zinnigs. Playwright vond `name: '?'` niet omdat de naam "Uitleg" is: de zichtbare tekst zit niet in de naam (WCAG 2.5.3 *label in naam*; spraakbediening "tik op vraagteken" werkt niet). De echte gaten zitten elders: Leaflet heet "Zoom in", "Zoom out", "Layers" en "A JavaScript library for interactive maps" (Engels), de routekeuze heet "A 65", snelkeuzes heten "5" zonder km, en het tabblad Hoogte/Ondergrond is een `role="tablist"` met knoppen met `aria-pressed` in plaats van tabs (`index.html:269`). |
| Alles even zwaar, zware omlijningen (wireframe) | **Klopt** | `styles.css:477` geeft élke knop een rand van 1,5 px in `--lijn-kleur` (#4B5040). De regel "kaders om wat je kunt aantikken" maakt in deze app bijna alles omkaderd, omdat bijna alles aantikbaar is: soort, start-knoppen, stepper, km-vak, gekozen snelkeuze, kopknoppen. Alleen de leesvlakken (startregel, cijfers) zijn al vlak. |
| Km-keuze dubbel en chips rechts met een gat | **Klopt** | Stepper (− 10 km +) én snelkeuzes 5/10/15/20; `.snelkeuzes { margin-left: auto }` (`styles.css:663`) zet ze op de telefoon op een eigen regel, rechts uitgelijnd ([telefoon-04](ui-review/voor/telefoon-04-start-delft.png)). |
| "Meer" als raster van gelijke knoppen; "Mijn routes" moeilijk te vinden | **Klopt** | Vijf gelijke knoppen in twee kolommen ([telefoon-05](ui-review/voor/telefoon-05-meer.png), [pc-04](ui-review/voor/pc-04-meer.png)). Daarbij blijft "Rondje" groen terwijl "Meer" open staat: twee keuzes tegelijk. Het woord "Meer" betekent in het voorkeurenvenster ook nog iets anders (`index.html:230`). |
| "Paadjes · strand overslaan" ziet er niet uit als instellingen | **Klopt** | `styles.css:762`: geen rand, geen vlak, inkt-2. Leest als een bijschrift; alleen het pijltje verraadt een knop. |
| Standaard Leaflet-zoomknoppen en -attributie | **Klopt** | 30 × 30 px (onder 44), Engelse namen, attributie met vlag. Op een aanraakscherm zijn zoomknoppen overbodig (knijpen). |
| Beginkaart toont heel NL met België en Duitsland | **Deels** | Voor een nieuwe gebruiker klopt het: `setView([52.1, 5.3], 8)` (`app.js:297`). Maar wie terugkomt, krijgt zijn laatste start terug (`app.js:3357-3358`) en de eigen locatie als hij eerder toestemming gaf (`app.js:3318-3323`). Wat ontbreekt: de laatste kaartuitsnede onthouden als er geen start is (na "Nieuw"). |

## 2. Aanvullende bevindingen

### Moet (blokkeert de hoofdtaak of de toegankelijkheid)

1. **Fouten zijn op de telefoon onzichtbaar.** Zie het waterpunt hierboven: in de piek wordt `#fout` verborgen
   (`styles.css:430`) en hij staat onder de knop (`app.js:3159`). Dat geldt voor elke fout: buiten Nederland, geen paden,
   BRouter of PDOK onbereikbaar. Oplossen: de melding in de piek tonen, boven de planknop, met een vervolgstap
   ("Kies een start op land" + de knop "Mijn locatie").
2. **De route staat na het plannen niet in beeld.** In vier van de vijf resultaten loopt de route buiten de kaart
   ([telefoon-08](ui-review/voor/telefoon-08-rondje-piek.png), [telefoon-12](ui-review/voor/telefoon-12-station-piek.png),
   [pc-06](ui-review/voor/pc-06-rondje-licht.png), [pc-08](ui-review/voor/pc-08-station-donker.png)); bij Station is het
   gekozen station niet te zien. Oorzaak: er wordt alleen ingezoomd op het eerste tussenresultaat (`toonResultaat(nieuw)`
   → `tekenRoute` → `app.js:1299-1302`); de definitieve routes en alternatieven vallen erbuiten. Oplossen: na het
   definitieve resultaat opnieuw passend maken, met de hoogte van het paneel als marge.
3. **Offline of een trage bron: eindeloos wachten.** Offline na 60 s nog steeds alleen het poppetje, geen melding, en
   witte vlakken waar kaarttegels ontbreken ([telefoon-17](ui-review/voor/telefoon-17-offline.png)). Oplossen:
   `navigator.onLine` en een tijdslimiet per bron, met "Geen verbinding: plannen heeft internet nodig" en "Opnieuw".
4. **Foutteksten zijn technisch en herhalen zich** ("Het lukte niet bij BRouter: … geen heenweg naar het keerpunt"
   ×8). Oplossen: ontdubbelen, in gewone taal zeggen wat er mis is en wat je kunt doen; de techniek achter "Details".
5. **25 winkelpictogrammen stapelen over de start.** De laag winkels staat standaard aan (`app.js:1645`); rond Delft
   Centraal ligt de startpin eronder ([telefoon-08](ui-review/voor/telefoon-08-rondje-piek.png),
   [telefoon-11](ui-review/voor/telefoon-11-a-naar-b-half.png)). Al genoemd als vervolgpunt in ONTWERP.md, nog niet
   gedaan. Oplossen: standaard alleen drinkwater, en pictogrammen samenvoegen als ze elkaar raken.
6. **Toetsenbord: acht tabstops op de kaart vóór het paneel**, geen link om over te slaan, en Engelse namen
   (`metingen.json`: kaart, Zoom in, Zoom out, lagen, Leaflet, OpenFreeMap, OpenMapTiles, OSM, pas dan Uitleg).
   Oplossen: een link "Naar het planpaneel" als eerste tabstop, Nederlandse titels voor de Leaflet-knoppen.

### Zou (maakt het rommelig, onaf of onduidelijk)

7. **"Waarom" bij de score is formuletaal**: "65: onverhard + half samen 75% (telt 75%), smalle paadjes 66% (15%),
   langste verharde stuk 0,7 km (10%, vol bij 0, niets vanaf 2 km)" ([telefoon-09](ui-review/voor/telefoon-09-rondje-half.png)).
   Beter: één zin ("Driekwart onverhard of half verhard, veel smalle paadjes, langste stuk asfalt 0,7 km") en de
   formule achter "Hoe telt de score?".
8. **De uitleg klopt niet meer met de interface**: volgorde van de soorten wijkt af van het segment, de sneltoetsen
   1–6 noemen de oude volgorde, en ↺ "opnieuw beginnen" bestaat in de nieuwe interface niet meer (`index.html:336-352`,
   [telefoon-18](ui-review/voor/telefoon-18-uitleg.png)).
9. **Woorden wisselen**: "Station", "Naar station" en "Zoek routes naar stations" voor één ding; "Meer" voor twee
   dingen; "Start: uit de link" bij een gewone start.
10. **Zoeken vindt geen natuurgebieden.** "Nationaal Park Utrechtse Heuvelrug" geeft eerst het MH17-monument in
    Vijfhuizen ([telefoon-13](ui-review/voor/telefoon-13-zoeken.png)): de Locatieserver kent adressen en wegen, geen
    parken. Voor een trailapp is "start bij de Veluwezoom" juist de vraag. `gebieden.js` heeft al natuurgebieden.
11. **Tijdens het rekenen lijkt alles nog te werken**: de plankaart blijft actief ogen, maar tikken doet niets
    (`app.js:2957`: `if (stopper) return`); de voortgangsbalk staat boven de soortkeuze ([pc-05](ui-review/voor/pc-05-rekenen.png)).
12. **De kop met het woordmerk kost op de telefoon in elke stand 60 px**, ook in de piek met het resultaat, waar die
    ruimte de route had kunnen tonen ([telefoon-08](ui-review/voor/telefoon-08-rondje-piek.png)).
13. **Hover blijft hangen op een aanraakscherm** (`styles.css:30` zonder `@media (hover: hover)`): na een tik op "+"
    blijft die grijs ([telefoon-14](ui-review/voor/telefoon-14-lange-naam.png)).
14. **Voorkeurenvenster**: vier soorten bediening door elkaar (segment, vinkje, keuzelijst, stepper), vinkregels
    32 px hoog (`styles.css:48`), "Paadjes eerst" breekt over twee regels ([telefoon-06](ui-review/voor/telefoon-06-instellingen.png)).
15. **De css bestaat uit vier lagen** (oorspronkelijk, Korrel, UX-fasen, Veldboek; 812 regels) die elkaar
    overschrijven, met losse waarden in de eerste laag (hoeken van 10, 12, 14 en 18 px op `styles.css:28, 81, 92, 226,
    316`). Dat gaat tegen "alles via tokens" in en maakt C3 riskant: een wijziging in een vroege regel doet niets of
    juist te veel. Eerst opruimen, dan restylen.
16. **Donker**: het frisgroen als groot vlak (score, gekozen route, hoofdknop) is fel en leunt naar het cliché
    "donker met zuurgroen" ([telefoon-20](ui-review/voor/telefoon-20-rondje-half-donker.png)). Als cijfer of knop is
    het prima, als vlak te veel.

### Kan (afwerking)

17. Kaartlagenknoppen tonen alleen getallen (wat is "139"?) en zijn 40 px hoog (`styles.css:296`).
18. Na zoeken krimpt de sheet niet terug: lege ruimte onder de knop ([telefoon-14](ui-review/voor/telefoon-14-lange-naam.png)).
19. Favicon is een PNG van 192 px (`index.html:14`); geen SVG-favicon en geen `maskable`-icoon in het manifest.
20. Het welkomvlak staat nog in de html maar is in de nieuwe interface altijd verborgen (`app.js:2725`).
21. Routekeuze "A 65" zou "Route A, score 65" moeten heten; snelkeuze "5" wordt "5 km".

## 3. Toestanden

| Toestand | Stand | Bewijs |
|---|---|---|
| Leeg (nieuwe gebruiker) | Werkt, maar de lege kaart zegt niets; het welkomvlak is uitgezet, de uitleg zit in één regel in de sheet | telefoon-01, pc-01 |
| Laden | Alleen poppetje + Stop, geen tekst, geen schatting | telefoon-07, -15, pc-05 |
| Fout | Op de telefoon onzichtbaar; op de pc zichtbaar maar technisch | telefoon-03, metingen.json |
| Offline | Geen detectie, eindeloos laden | telefoon-17 |
| Lange namen | Goed: de startnaam loopt over twee regels, niets valt weg | telefoon-14 |
| Donker | Goed leesbaar; het frisgroen als vlak is fel | telefoon-19, -20, pc-08 |
| Toetsenbord | Focusring zichtbaar (heide, 2 px), maar 8 tabstops op de kaart vóór het paneel | pc-02, metingen.json |
| Toegankelijke namen | Kopknoppen goed, Leaflet Engels, routekeuze en snelkeuzes zonder context, tablist zonder tabs | metingen.json (`aria`) |
| Aanraakdoelen | Paneel ≥ 44 px; Leaflet-zoom 30 px, kaartlagen 40 px, greep 28 px | doelen.mjs |

## 4. Vergelijking met kaart- en route-apps

Niet echt geopend (UXKIN niet verbonden, geen telefoon; uit kennis van deze producten): Komoot, AllTrails, Strava
routebouwer, Google Maps, Apple Maps, OsmAnd, Gaia GPS, Footpath. **Huttenkaart** deels echt bekeken: de live site is
hier niet bereikbaar, dus de repo lokaal geserveerd; alleen de schil laadde (de Alpendata niet), plus README en
`styles.css` gelezen.

| | Begin (telefoon) | Plannen | Resultaat | Voorkeuren | Bewaard |
|---|---|---|---|---|---|
| Nopav.es | sheet 53%, kaart van heel NL | soort (4) + start + km (dubbel) + regel voorkeuren + knop | score groot, balk ondergrond, cijfers, A/B | venster (modaal), vier soorten bediening | onder "Meer" |
| Komoot | kaart met zoekveld, sheet klein | start/eind zoeken of tikken, sport kiezen | afstand · tijd · ↑↓, wegtypen én ondergrond als balk, hoogteprofiel | per sport in een lijst | eigen tab |
| Strava routebouwer | kaart, voorgestelde routes als kaarten | tekenen of genereren; chips voor afstand, hoogte, ondergrond (verhard/alles/onverhard) | afstand, hoogte, tijd onderin, profiel over de breedte | chips boven de kaart | eigen tab |
| AllTrails | kaart + lijst paden in een sheet | eigen route tekenen (betaald) | lengte, hoogte, tijd, moeilijkheid | filters als chips in een sheet | eigen tab |
| Google / Apple Maps | kaart vol, zoekbalk boven, piek = één regel | bestemming zoeken | piek: tijd en afstand + één hoofdknop; route past boven de sheet | lijst met schakelaars ("vermijd …") | eigen plek |
| OsmAnd / Gaia GPS | kaart vol, bediening als zwevende knoppen | tekenen met "volg paden" | afstand, profiel in een onderpaneel | lange lijsten per profiel | eigen menu |
| Footpath | kaart vol, bijna geen bediening | tekenen met de vinger, ongedaan-knop op de kaart | afstand onderin | weinig | lijst |
| Huttenkaart | kaart + onderpaneel; pc drie kolommen | tabs Plannen · Tocht · Mijn tochten · Meer bovenaan | dagplanning links, details rechts | in Plannen | **eigen tab** |

**Wat de meeste doen**: de kaart krijgt bij het begin twee derde of meer van het scherm; de piek is één regel met één
hoofdactie; laden en fouten staan als tekst in het paneel, met stoppen of opnieuw; de route past na het plannen boven
het paneel; bewaarde routes hebben een vaste plek op het eerste niveau; voorkeuren zijn een lijst met schakelaars;
zoomknoppen alleen op de pc.

**Waar Nopav.es afwijkt, en of dat helpt**: de score als hoofdcijfer en de ondergrond in de lijn zelf zijn eigen en
sterk (houden). De dubbele km-keuze, het modale voorkeurenvenster, "Mijn routes" onder "Meer" en de stille
laad- en fouttoestanden zijn nadelen zonder winst.

**Wat te veranderen**, belangrijkste eerst: (1) fouten en voortgang als tekst in de piek; (2) route na het plannen
passend boven het paneel; (3) sheet terug naar ≤ 40% door één afstandsregel en een compacte kop; (4) "Mijn routes"
op het eerste niveau (net als "Mijn tochten" in Huttenkaart); (5) voorkeuren als regel met een samenvatting die er
als instelling uitziet.

## 5. Wat al goed werkt

De aardse kleuren en de rustige kaart passen bij trail; de routelijn die zelf de ondergrond vertelt (dikte, korrel,
streep) is eigen en goed leesbaar; contrast en kleurenblindheid zijn gemeten en in orde; de aanraakdoelen in het
paneel zijn 44 px; lange namen lopen netjes over.

## 6. Voorstel voor C3 (volgorde)

1. Moet 1–4 (fouten zichtbaar, route in beeld, offline, foutteksten): gedrag, los van de stijl.
2. CSS opruimen (Zou 15) tot één laag op tokens, zodat de gekozen richting in één keer doorgevoerd kan worden.
3. De gekozen richting ([ui-richtingen/README.md](ui-richtingen/README.md)) met de structuur uit
   `tools/ontwerp/richtingen/_basis.css`.
4. Winkels standaard uit, toetsenbord en namen (Moet 5–6), daarna de Zou- en Kan-punten.
