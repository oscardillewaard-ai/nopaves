# Wijzigingen

Alle noemenswaardige wijzigingen aan Paadjes (tot december 2026 Nopav.es), in gewone taal. Versies volgen
[semver](https://semver.org/lang/nl/): groot.klein.reparatie.

## Komt eraan: Paadjes

- **De eigen router rekent nu ook over de grens.** De kaart van de router loopt tot zo'n 10 km België en Duitsland
  in. Routes bij de grens (Zuid-Limburg, Twente, de Achterhoek, Zeeuws-Vlaanderen) hoeven daardoor niet meer via
  BRouter, en kunnen een mooi pad net over de grens pakken. Over de grens kent de app de ondergrond alleen uit
  OpenStreetMap, en het hoogteprofiel is daar nog een rechte lijn.
- **Nopav.es heet nu Paadjes.** Zelfde app, nieuwe naam en een nieuw logo: één kronkelend paadje. Je bewaarde
  routes, instellingen, je tocht en offline tochten gaan vanzelf mee, en oude links blijven werken.
- **Zes thema's**: Veldboek en Bos zoals je ze kent, Heide en Duin, Tent (rood licht, zodat je 's nachts je
  nachtzicht houdt) en Zon (zwart op wit voor fel zonlicht). Kies in Voorkeuren, of tik Tent en Zon direct op de
  kaart. Automatisch volgt Bos je donkere modus en Zon de instelling "meer contrast". "Kaart donker" kies je apart.
- **Rustiger van begin tot route.** A naar B heeft een regel voor de start én voor het eind (zoeken, mijn locatie,
  Keer om). Mijn routes staat in de kop, Meer is alleen nog voor plannen, de kaart begint waar je de vorige keer
  keek, en na het plannen klapt het planblok in met één knop Aanpassen.
- **Routelijnen beter te zien** op elke kaart en voor kleurenblinden: elke soort ondergrond een eigen dikte en
  streep, en een rand die bij elk thema past.
- **Kant-en-klare tochten per nationaal park.** In Kamperen kies je een tocht die al klaarstaat: 20 tochten in 9
  parken, van 1 nacht heen en terug tot 3 nachten rond of van station naar station. Elke tocht is uitgerekend,
  gekeurd (zo veel mogelijk natuur en onverhard, dagen van 10 tot 22 km) en met de hand bekeken. Met GPX, een link
  om te delen en "Deze tocht lopen", waarna je hem in de planner verder aanpast.

## v1.4.0 (2026-12-09): Kampeertocht

- **Plan een tocht van een paar dagen, met elke nacht een legale slaapplek.** Onder Meer → Kampeertocht: kies
  start en eind, je datum en het aantal nachten, en je krijgt een paar voorstellen langs Groene Boekje,
  trekkersvelden en campings. Werk er een uit tot een planning per dag, met de echte route, het hoogteprofiel,
  wanneer je aankomt en wanneer de zon ondergaat.
- **Ook een rondje vanaf de auto**, of elke dag een rondje vanaf één camping.
- **Eerlijke waarschuwingen**: lange stukken zonder drinkwater, aankomst in het donker, een pad dat op jouw
  datum dicht is, een veerpont (met naam en vaartijd, als OpenStreetMap die kent) en wanneer je de
  Natuurkampeerkaart nodig hebt. Of een plek open is, weten we niet altijd; dan staat er "open: onbekend".
- **Klaar voor vertrek**: per nacht bijhouden wat je geboekt hebt (met een klaargezette mail), een checklist,
  GPX per dag of voor de hele tocht, een reisgids om te printen, en de tocht offline klaarzetten.
- **De gewone app is rustiger.** Op de pc zweeft het paneel boven de kaart, knoppen zijn vlakken in plaats van
  kaders, en de hoofdknop zegt waarom hij nog uit staat ("Tik je start op de kaart"). Een nieuw logo en
  pictogram.
- **Overal in Nederland sneller.** De vooraf bewerkte kaart, die rond Delft al werd gebruikt, geldt nu voor heel
  Nederland: buiten Delft krijg je je route 3 tot 8 keer sneller (gemeten op vijf plekken: 1 à 3 seconden in
  plaats van 8 à 12). Op twee van de vijf proefroutes scoorde de route iets lager; dat zoeken we nog uit. De oude
  werking: `?graaf=tegels`.
- Plannen terwijl de app de kaart nog aan het klaarzetten was, stopte soms meteen met "Gestopt". Opgelost.
- Alles werkt verder zoals het werkte.

## v1.3.0 (2026-11-21): Een nieuwe look, Veldboek

- **Nopav.es ziet er anders uit.** Een rustige, aardse stijl: mos, veen, stro en heide op salie-grijs papier,
  een boekletter voor koppen en cijfers, fijne lijnen. In het donker het diepe groen van het bos.
- **De kaart is kalmer**, zodat je route beter opvalt. Geen golfjes meer op het water, nog maar een vleugje korrel op bos en heide; onverharde paden
  staan als veenbruine stippellijntjes op de kaart.
- **De route vertelt zelf de ondergrond.** Hoe zachter de grond, hoe dikker de lijn: onverhard dik, asfalt
  dun, klinkers gestreept, onbekend gestippeld. Elke route heeft een rand, zodat hij op elke achtergrond te
  zien is. Ook als je kleuren slecht onderscheidt, zie je het verschil.
- **De andere routes zijn grijs**, met een letter. Zo zie je meteen welke route je gekozen hebt.
- **Grotere knoppen**: alles wat je aantikt is minstens 44 pixels, handig met koude vingers.
- **Een nieuw pictogram**: een zandpad naar de horizon.
- Alles werkt verder precies zoals het werkte. In de lagenkeuze heet de eigen kaart nu "Kaart".

## v1.2.0 (2026-11-20): De Nopave-router

- **Van A naar B rond Delft rekent Nopav.es nu zelf.** Binnen de regio Delft plant de Nopave-router je route
  van A naar B, in plaats van BRouter. Dat gaat 3 tot 9 keer sneller (meestal binnen 1 à 3 seconden), en op
  17 proefroutes scoorde hij gelijk of hoger op 16. Buiten de regio blijft BRouter rekenen. Wil je toch
  BRouter: voeg `?router=brouter` toe aan het adres.
- **De Nopave-router.** De eigen router van Nopav.es heet voortaan de Nopave-router. Gebruik
  `?router=nopave`; de oude naam `?router=eigen` blijft werken.
- **Groenere routes rond Delft.** De vooraf bewerkte routekaart weegt paden nu op de officiële ondergrond
  (BGT) in plaats van alleen op OpenStreetMap. Rondjes en routes naar een station worden daardoor groener.
- **A naar B met de Nopave-router** kiest uit vijf echt verschillende routes de route met de hoogste
  Nopav.es-score, hooguit 15% langer dan de kortste.

## v1.1.0 (2026-11-20): Snel plannen rond Delft

- **Rond Delft plan je veel sneller.** Binnen de regio Delft (van Den Haag tot Rotterdam en van Hoek van
  Holland tot Zoetermeer) gebruikt de app nu een vooraf bewerkte routekaart, gebouwd uit OpenStreetMap
  met de officiële ondergrond (BGT) en hoogtes (AHN) er al in. Een rondje of een route naar een station
  staat er daardoor in een paar seconden, en de app hoeft veel minder op te halen.
- De routes zijn daar vaak ook groener (op 7 van 10 proefplekken een hogere score). "Groene omwegen" biedt
  daardoor minder vaak iets aan.
- Buiten die regio werkt alles zoals voorheen. Wil je binnen de regio toch de oude werking: voeg
  `?graaf=tegels` toe aan het adres.
- Achter de schermen: de routekaart wordt elke week opnieuw gebouwd en pas na geslaagde tests aangeboden.

## v1.0.0 (2026-11-20): Plankaart, sneller en een eigen huis

- **Eigen huis**: Nopav.es staat nu op https://oscardillewaard-ai.github.io/nopaves/. De oude
  link (`/Tezt/onverhard/`) stuurt je door, en gedeelde routelinks blijven werken. Je bewaarde
  routes en instellingen gaan mee.
- **De plankaart**: kies soort, start en afstand op één kaart en tik op Plan. De oude indeling blijft
  bereikbaar met `?ui=oud`.
- **Sneller**: de eerste route staat er veel eerder (een rondje van 10 km koud ongeveer 4 s in plaats
  van 11 s). Kaarttegels, BGT en hoogte worden bewaard voor de volgende keer, en het rekenen gebeurt
  op de achtergrond, met een Stop-knop die echt stopt.
- **Afstand in minuten**, op basis van je eigen tempo.
- **Rondjes in een natuurgebied**: druk lang in een Natura 2000-gebied voor "Rondjes in <naam>".
- **Duidelijker score**: overal "26% onverhard · 28% half", met een uitleg waarom een route die score
  krijgt.
- **Mijn gebruik**: een teller die alleen in je eigen browser bijhoudt wat je doet. Hij wordt nooit
  verstuurd.
- **Proeven achter een schakelaar** (niet standaard): `?router=eigen` (eigen router voor A naar B),
  `?stations=ringen` (stations zoeken in ringen) en `?graaf=vooraf` (vooraf bewerkte routegraaf, alleen
  regio Delft).
