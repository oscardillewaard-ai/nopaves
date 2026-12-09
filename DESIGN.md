# Nopav.es: ontwerp (Veldboek)

Een veldgids voor onverharde paden: rustig, aards, de kaart is de hoofdzaak en de route het meest opvallende
op het scherm. Dit is het naslagwerk bij de huisstijl in CLAUDE.md: welke tokens er zijn, hoe de onderdelen
eruitzien en hoe je controleert of het klopt. Achtergrond: docs/ontwerp/richtingen.md (richting A, "Veldboek,
maar af") en docs/UI-REVIEW.md.

## Tokens

Alles via tokens. Interface: `public/tokens.css`. Kaart en routelijnen: `public/kaarttokens.js`. In
`styles.css`, `app.js` en `kaartstijl.js` geen losse kleur, letter of schaduw: voeg een token toe en gebruik
dat. Houd `tools/ontwerp/paletten.mjs` (veldboek) gelijk met tokens.css, dan meet de kleurcheck het mee.

### Kleur

| rol | token | licht | donker (Bosgroen) |
| --- | --- | --- | --- |
| paneel (papier) | `--pagina` | `#E9EBE1` | `#163A28` |
| vlak, en een tint dieper (lezen) | `--vlak`, `--vlak-2` | `#F7F7F1`, `#E0E3D6` | `#1D4532`, `#24503B` |
| wat je aantikt | `--knop`, `--knop-hover` | `#DCE0D0`, `#D1D6C3` | `#2A5842`, `#316349` |
| tekst, zachter, zachtst | `--inkt`, `-2`, `-3` | `#26291F`, `#4B5040`, `#5C6250` | `#EEF3EA`, `#C2D3C4`, `#A5BCA9` |
| rand van invoer | `--lijn-kleur` | `#4B5040` | `#A9C2AE` |
| scheidingslijn | `--rand` (`--scheiding`) | `#BFC4AF` | `#2F6047` |
| hoofdknop, gekozen keuze | `--route`, `--route-inkt` | mos `#3E5A24`, `#F7F7F1` | frisgroen `#C6E36A`, `#14301F` |
| score | `--score-vlak`, `-cijfer`, `-tekst` | `#3E5A24`, `#F7F7F1`, `#D8DDC8` | `#24503B`, `#C6E36A`, `#C2D3C4` |
| tekenen en focus | `--heide` | `#8E4A73` | `#E3A8CB` |
| fout | `--fout-vlak`, `-rand`, `-inkt` | `#F4DCD3`, `#B5533F`, `#6B1F12` | `#4A211B`, `#B5604D`, `#FFD3C7` |
| let op (wachtmelding) | `--let-op-vlak`, `-rand` | `#F1E7BF`, `#A8841F` | `#3F3A16`, `#A8962E` |

Ondergrond (`--onverhard`, `--half`, `--open`, `--gesloten`, `--onbekend`): licht `#2F7D4A`, `#C98A12`,
`#A64F86`, `#3D4250`, `#ABA69A`; donker `#4FBF9A`, `#E8B54A`, `#B65A96`, `#BDC2CC`, `#6E7568`.
Eén accent: mos (donker frisgroen). Heide is alleen voor tekenen, focus en de streep in het woordmerk.

### Letters

- **Literata** (`--kop`, 650 en 600): het woordmerk, koppen (h2, Aanpassen, Details), de hoofdknop, de score en
  grote cijfers (afstand, km, hoogtemeters, badges).
- **Karla** (`--tekst`): lopende tekst en alle bediening. `--bediening` = Karla 600 16px: knoppen, het spoor,
  snelkeuzes, menu's. Kleine data in Karla met tabelcijfers (`--mono` is een alias van `--tekst`).
- Geen mono, geen hoofdletterlabels, geen derde lettertype.

### Vorm

- Hoeken: `--hoek` 4 px (knoppen, velden, keuzes in het spoor), `--hoek-vlak` 6 px (vlakken, dialogen),
  `--hoek-sheet` 8 px (bovenkant van de sheet).
- Lijnen: `--lijn` 1,5 px in `--lijn-kleur`, alleen om invoer (velden) en de voortgangsbalk; de ondergrondstrook
  en de legenda hebben 1 px in inkt. Scheidingen: `--scheiding` (1 px `--rand`).
- Pictogrammen: lijnen van 1,6 px, geen emoji.

### Afstanden en maten

- `--r-1` t/m `--r-6`: 4, 8, 12, 16, 24, 32 px. `--goot` 16 px.
- `--doel` 44 px: het kleinste aanraakdoel.
- `--zweef-breed` 404 px en `--zweef-marge` 12 px: het zwevende paneel op de pc. `--paneel-breed` 440 px: de
  tussenmaat (701-860 px), paneel onder de kaart.

### Beweging

`--duur-kort` .12s (menu, overslaanlink), `--duur` .25s, `--duur-sheet` .28s met `--curve`. Met
`prefers-reduced-motion: reduce` geen animatie (sheet, poppetje, puls).

### Schaduw

Geen schaduw in het paneel (`--schaduw: none`). Alleen wat boven de kaart zweeft krijgt `--schaduw-zwevend`:
het paneel op de pc, kaartknoppen, popups, menu, toast, dialogen, de welkomstregel en de overslaanlink.
`--schaduw-markering` voor pinnen op de kaart. Geen gekleurde schaduw. Twee randen die technisch een
`box-shadow` zijn, ook als token: `--woordmerk-rand` (papier rond de streep in het woordmerk) en `--binnen-streep`
(de streep in heide links van het gebied waarbinnen je plant).

## Onderdelen

- **Knop**: een vlak in `--knop`, geen kader, `--bediening`, minstens 44 px hoog. Aanwijzen (`--knop-hover`)
  alleen bij `(hover: hover)`; op een aanraakscherm blijft hij anders hangen. Knoppen in de kop zijn
  doorzichtig. Uit: halve dekking.
- **Hoofdknop** (`button.hoofd`): `--route` met `--route-inkt`, Literata 650 20px; de planknop is 52 px hoog. Eén
  per scherm. Uitgeschakeld: een gestippeld vlak (`--vlak-2`, rand `--rand`, tekst `--inkt-2`) met een tweede regel
  die zegt waarom ("Tik je start op de kaart", "Kies start en eind", "Kies nog een eind", "Even rekenen…").
  Die tekst staat in de knop (app.js), niet in css, zodat een schermlezer hem voorleest.
- **Keuze en spoor** (`.segment`, `.keuze`): één spoor in `--vlak-2` met 3 px binnenruimte; de keuzes zijn
  doorzichtig in `--inkt-2`, de gekozen staat vol in `--route`. Staat "Meer" open, dan is dat de volle knop en is
  de soort die geldt onderstreept (3 px mos). Meer is een lijst (`.meerlijst`), geen raster.
- **Invoer** (velden, zoeken, typen van de afstand): het enige met een kader, `--lijn` in `--lijn-kleur`, 44 px.
- **Vlak**: wat je leest (startregel, statistieken, binnen-dit-gebied) is `--vlak-2` met `--hoek-vlak`, geen
  kader. Wat je in een vlak kunt aantikken is een doorzichtige knop die bij aanwijzen `--knop` wordt.
- **Regels van de plankaart**: start (vlak met twee knoppen), afstand op één regel (stepper, getal met eenheid,
  snelkeuzes zonder gat), voorkeuren als instellingsregel (naam links, samenvatting rechts, pijl).
- **Score**: `--score-vlak` met het cijfer in Literata 58 px (`--score-cijfer`) en het bijschrift in
  `--score-tekst`. Donker een rustig vlak met een frisgroen cijfer, geen groot limoenvlak.
- **Melding**: bovenaan het paneel, dus ook te zien in de piek. Fout (`#fout`, `--fout-*`) en wachtmelding
  (`#wacht`, `--let-op-*`) zijn vlakken met een rand van `--lijn` in hun statuskleur (de enige kaders naast
  invoer). Eerst wat er is, dan wat je kunt doen, in gewone
  taal; technische details ingeklapt onder "Details". Waar opnieuw proberen helpt: de knop "Opnieuw proberen".
  Eén melding tegelijk, nooit dezelfde tekst twee keer. De toast (bewaren, link) zweeft onderin.
- **Sheet en zwevend paneel**: telefoon (tot 700 px) een sheet met piek, half en vol; in de piek staat de
  plankaart tot en met de hoofdknop, of na plannen de piekbalk. Pc (vanaf 861 px) zweeft het paneel links op de
  kaart, zo hoog als de inhoud; de kaart loopt eronder door en `fitBounds` houdt rekening met het paneel.
- **Kaartbediening**: vlakken in `--vlak` met `--schaduw-zwevend`, geen rand, 44 px. Geen zoomknoppen op een
  aanraakscherm (`pointer: coarse`); op de pc rechtsonder. De schaal staat naast het paneel. Nederlandse namen
  (Inzoomen, Uitzoomen, Kaartlagen). Kaartlagen: drinkwater staat aan, winkels en de rest met een tik erbij.
- **Chips**: de routekeuze A, B, C (knopvlak; gekozen vol in mos met een omgekeerde badge), de badge met de score,
  "binnen dit gebied" (vlak met een heidestreep links en een kruisje), de omwegchip op de kaart.
- **Woordmerk**: Literata 700, "pav" in `--inkt-3`, doorgestreept met een licht oplopend pad in heide dat met
  een rand in `--pagina` uit de letters is gesneden (zoals het logo in docs/logo/gekozen). 26 px op de
  telefoon, 32 px op de pc.
- **Overslaanlink**: de eerste Tab, "Naar het planpaneel"; alleen te zien bij focus, zweeft linksboven.

## Routelijnen

Hoe zachter de grond, hoe dikker de lijn: onverhard 6,5, half 5,5, open verharding (klinkers) 4 gestreept,
gesloten (asfalt) 2,8, onbekend 2,8 gestippeld. Elk stuk heeft een rand van 1,5 px aan elke kant (licht `#26291F`,
donker `#EEF3EA`) die tegen elk kaartvlak minstens 3:1 haalt. De korrel (stippen, streepjes) zit op de lijn, in de
strook en heel licht op de natuur in de kaart. Alternatieven in één neutrale grijstint met een letter; elk stuk een
onzichtbare tikzone. Alles in `ROUTE` in kaarttokens.js.

## Toegankelijkheid

- Tekst minstens 4,5:1 op zijn achtergrond (ook op `--knop`, het spoor en het scorevlak).
- Routerand minstens 3:1 tegen elk kaartvlak; focusring (heide, 2 px) minstens 3:1.
- De vijf ondergrondklassen onderling ΔE >= 12 bij deuteranopie, protanopie en tritanopie.
- Aanraakdoelen minstens 44 × 44 px (`--doel`). Twee bewuste uitzonderingen in `doelen.mjs`: de greep van het
  telefoonpaneel (de volle breedte, 26 px hoog; slepen en tikken) en de bronvermelding op de kaart (links in een
  regel tekst). Een uitgeschakelde knop telt niet mee (de eenheid km zonder tempo).
- Toestanden niet alleen met kleur: de gekozen keuze is vol, de lijnen verschillen in dikte en streep.
- Een knop draagt zijn naam als tekst of `aria-label`; uitgeschakeld zegt hij waarom.

Controleren:

```bash
node tools/ontwerp/kleurcheck.mjs veldboek          # contrast, routelijnen tegen de kaart, ΔE per kleurzien
node tools/ontwerp/richtingen/doelen.mjs            # aanraakdoelen < 44 px en de hoogte van het paneel
AXE=/pad/naar/axe.min.js node tools/ontwerp/a11y.mjs   # axe-core (WCAG 2.1 AA), axe-core los installeren
UITVOER=docs/ui-review/na node tools/ontwerp/richtingen/review-schermen.mjs   # schermen telefoon en pc
```

De scripts met een browser lezen `NOPAVES_URL` (standaard een lokale server) en `CHROMIUM_PAD` waar dat nodig is.

## Niet doen

Verlopen, glas, gekleurde schaduwen, een tweede accentkleur, kaarten in kaarten, alles in een kader, kaders om
knoppen, crème met terracotta, Literata voor gewone bediening, hoofdletterlabels, hover op een aanraakscherm,
tekst in css (`content:`) voor iets dat een schermlezer moet horen, losse kleuren of schaduwen buiten de tokens.

## Open

- **Eén laag css.** styles.css heeft nog lagen uit eerdere stijlen (oorspronkelijk, Korrel, UX-fasen) die
  elkaar overschrijven. De Veldboek-overlaag is teruggevouwen; de rest opschonen is te groot voor één stap
  (UI-REVIEW "zou" 15).
- **"Aanpassen" via css.** De kop boven de plankaart na plannen staat nog in `::before`; hoort als echte kop in
  de html.
- **Uitleg.** Het uitlegvenster beschrijft nog de oude stappen (UI-REVIEW "zou" 8).
- **Natuurgebieden zoeken.** Rondjes in een gebied vind je nu alleen via Meer; zoeken op naam ontbreekt
  ("zou" 10).
- **Waarom bij de score.** De regel toont nog de formule; in gewone taal is beter ("zou" 7).
- **Voorkeurenvenster.** Lang en dicht op de telefoon ("zou" 14).
- **Woorden.** "Station", "Naar station" en "Zoek routes naar stations" voor één ding ("zou" 9); kiezen en dan
  overal gelijk trekken, met de tests.
- **Welkomstvlak.** Alleen nog in de oude interface (`?ui=oud`; "kan" 20); gaat mee weg met die vlag (eerst
  vastleggen in docs/branches-archief.md).
- **Knoppen tegen het paneel.** `--knop` scheelt maar 1,1:1 (licht) en 1,5:1 (donker) met het paneel: de knop
  is herkenbaar aan zijn tekst, niet aan zijn vlak. Bewuste keuze (minder kaders); houd het in het oog.
- **Start in het water, ver uitgezoomd.** De melding "Dat punt ligt in het water" komt pas vanaf zoom 10; daaronder
  is een tik niet preciezer dan de afstand tot een smalle dijk (Afsluitdijk) en zegt de planner zelf dat er geen
  paden bij de start liggen. Beter: bij een tik ver uitgezoomd eerst inzoomen.
- **Kaart na plannen.** Na het tussenresultaat past de kaart nog één keer op de definitieve routes, ook als je
  intussen zelf schoof of zoomde. Overwegen: niet meer passen zodra je de kaart zelf bewoog.
