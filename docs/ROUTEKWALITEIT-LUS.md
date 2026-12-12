# Routekwaliteit: een lus die blijft testen en verbeteren

Voorstel en eerste bouw, 11 dec 2026. De eigenaar koos de hele lus (fase A tot en met D). Het doel: steeds op
nieuwe plekken nieuwe routes testen met wisselende instellingen, zien wat er misgaat en blijven verbeteren tot de
router zo goed is als hij kan worden. Gebouwd bovenop ronde 2 (PR 42).

Bij elke bewering staat of hij **gecontroleerd** is (gemeten, gelezen in de code of de bron) of een **aanname**.

## 0. Kort: hoe de lus werkt

```
 elke week (zondagnacht, GitHub Actions)              elke week daarna (Claude, geplande taak)
 ┌───────────────────────────────────────┐            ┌──────────────────────────────────────────┐
 │ vaste set: 226 gevallen + gevonden    │──trend──▶  │ vondsten lezen, promoveren naar de set   │
 │ verkenner: 80 nieuwe plekken/instell. │──vondsten▶ │ grootste winst kiezen, oorzaak zoeken    │
 └───────────────────────────────────────┘            │ één oplossing, ratel groen → één PR      │
              ▲                                       └──────────────────────────────────────────┘
              │ bij elke PR die routering raakt: kern + Brabant-poort + ratel (basis tegen PR)   │
              └──────────────────────── Oscar voegt samen ◀────────────────────────────────────┘
```

| Onderdeel | Bestand |
| --- | --- |
| Gidsscore (0–100, `gidsscore-v1`) | `tools/routekwaliteit/score.mjs` |
| Vaste set uit Natura 2000 (`natura2000-v1`: 72 gebieden, 226 gevallen, 51 controle) | `maakset.mjs`, `sets/natura2000-v1.json` |
| Verkenner (seed per run; rondje 5–30 km, A naar B 4–18 km, kampeertocht 2–3 nachten, met en zonder groene omweg) | `verken.mjs` |
| Runner (rapport, natuur, natuuraanbod en natuurgat, deel door het gebied, router) | `draai.mjs` |
| Tabel, ratel, trend, prioriteit | `tabel.mjs` |
| Vondsten naar de vaste set | `promoveer.mjs`, `sets/gevonden.json` |
| Per PR: kern, Brabant-poort, ratel | `.github/workflows/routekwaliteit.yml` |
| Wekelijks: meten, verkennen, trend op `routekwaliteit-data` | `.github/workflows/routekwaliteit-week.yml` |
| Eén verbeterronde (voor de wekelijkse Claude-taak) | `.claude/skills/nopaves-routelus/SKILL.md` |
| Unit-tests | `tests/test_routekwaliteit.mjs` |

## 1. Waarom: wat Brabant liet zien

De Brabant-route uit de routegids (15–22 km per dag, zoveel mogelijk natuur, weinig bebouwing, onverhard) liet
zien dat de router per dag de directe onverharde weg nam in plaats van de weg door het natuurgebied. De vaste
testset miste dat. Twee oorzaken:

1. **We maten wat de router al optimaliseert.** De router weegt ondergrond (onverhard, half, verhard). Het rapport
   (`kwaliteit.js`) meet vooral ook ondergrond, omweg en heen-en-weer. Natuur kwam pas laat mee, als waarschuwing.
   Een route die netjes onverhard langs de rand van de Kampina loopt, scoort dan "goed".
2. **We vergeleken met drempels, niet met een betere route.** Pas toen de router rekende tussen dezelfde
   campings als de gids, werd het gat zichtbaar (17% natuur op de Kampina-dag). Een drempel zegt "goed genoeg";
   een referentie zegt "er ligt een betere route, en zoveel laat je liggen".

Daarbij is de set klein (12 tochten, 29 dagen). Wie alleen die 29 dagen bekijkt, repareert wat hij ziet en mist
de rest van het land.

## 2. Wat er al staat

| Onderdeel | Stand | Hoe bekend |
| --- | --- | --- |
| `public/kamperen/kwaliteit.js`: rapport per dag (omweg, heen-en-weer, verhard, straten, drukke wegen, toegang, natuur, bebouwd) | werkt | gecontroleerd (code gelezen, gedraaid) |
| `tools/routecheck/`: 12 tochten, `draai.mjs`, `tabel.mjs`, `schermen.mjs`, eerlijk vergelijken met `NACHTEN_UIT` | werkt | gecontroleerd |
| Hele set in de cloudomgeving (4 cores): **2 min 37 s**, 29 dagen | gemeten | gecontroleerd, 11 dec |
| Zelfde graaf, twee keer gedraaid: **dezelfde lijn en dezelfde natuurmaat** (8 van 8 dagen vergeleken) | deterministisch | gecontroleerd |
| Natuurmaat via de OpenFreeMap-tegels, live opgehaald | werkt vanuit de sandbox | gecontroleerd |
| Graaf van heel NL als release-bijlage: 167 MB (`graaf-nl20261209-r4.tar`) | | gecontroleerd |
| `tools/routecheck/poort.mjs` (Brabant als harde poort) | in ronde 2 gebouwd, nog niet op de branch gepusht | gelezen in de ronde 2-thread |
| Repo is publiek: standaard GitHub-runners zijn gratis | | gecontroleerd ([GitHub, jan 2026](https://github.blog/changelog/2026-01-01-reduced-pricing-for-github-hosted-runners-usage/)) |

## 3. Het ontwerp: vier lagen

### 3.1 Eén maat: de gidsscore

Per dag een getal van 0 tot 100, afgeleid van de criteria van de routegids (alleen de criteria, niets uit de
gids zelf), plus de bestaande harde fouten uit `kwaliteit.js`.

| Deel | Gewicht (eerste voorstel) | Bron |
| --- | --- | --- |
| Natuur: aandeel door bos, heide, duin, natuurgebied | 35 | `natuur.js` |
| Onverhard | 20 | stukken van de route |
| Weinig bebouwing en straten | 15 | `natuur.js` (bebouwd) + straten |
| Geen drukke wegen | 10 | stukken |
| Lengte binnen 15–22 km (of het eigen dagdoel) | 10 | rapport |
| Vorm: geen heen-en-weer, omweg in de pas | 10 | rapport |

De gewichten zijn een aanname; fase A rekent ze na op de bekende goede en slechte dagen (Brabant voor en na,
Oscars Veluwetocht) en past ze één keer aan. Daarna liggen ze vast in een versie (`gidsscore-v1`): wie ze
wijzigt, rekent de hele trend opnieuw uit.

Naast de score komt een tweede getal: het **natuurgat**, het verschil in natuur tussen onze route en de beste
bekende route tussen dezelfde punten (zie 3.2, referentie). Dat is de maat die Brabant eerder had gevangen.

### 3.2 Drie sets

**Kern (bestaat al):** de 12 tochten plus de Brabant-poort. Snel (ongeveer 3 minuten), handmatig gekozen,
draait bij elke wijziging aan routering. Blijft de harde poort.

**Breed (nieuw, gegenereerd):** honderden gevallen verspreid over heel Nederland, zodat we niet alleen de
plekken repareren die we kennen.

- Bron: de Natura 2000-gebieden van PDOK. Gecontroleerd: 209 gebieden in één verzoek, 120 groter dan 5 km²,
  87 groter dan 10 km². Daarvan de landgebieden (de grote wateren vallen af).
- Per gebied, vast en herhaalbaar (vaste seed):
  - een rondje van 10 en van 20 km vanaf een parkeerplaats of station aan de rand;
  - een dagetappe van 15–22 km die het gebied doorkruist, van rand tot rand;
  - voor een deel van de gebieden een tweedaagse tocht met de kampeerplanner.
- Ongeveer 300–400 gevallen (aanname, volgt uit de generator).
- De set krijgt een versie (`breed-v1.json`) en verandert nooit stilletjes. Een nieuwe versie betekent een nieuwe
  nulmeting.
- **Oefenen en controleren**: 80% van de gebieden is oefenset (daar kijken we naar bij het zoeken naar een
  verbetering), 20% is controleset (alleen de cijfers, nooit de kaartbeelden bij het kiezen van een oplossing).
  Wordt de oefenset beter en de controleset slechter, dan hebben we de router op de testset afgesteld in plaats
  van beter gemaakt.

**Referentie (nieuw):** de route waarmee we ons vergelijken, zodat "goed" niet "beter dan BRouter" of "boven een
drempel" betekent, maar "dicht bij een route die mensen met de hand door de natuur legden".

- Bron: de wandelroutes in OpenStreetMap (relaties `route=hiking`: LAW-routes, streekpaden, routes in nationale
  parken). Dezelfde bron en licentie als de graaf (ODbL). Aanname, te controleren in fase A: dat de
  Geofabrik-extract genoeg van deze relaties heeft en dat ze compleet genoeg zijn.
- We knippen er stukken van 15–22 km uit, laten onze router tussen dezelfde begin- en eindpunten rekenen en
  vergelijken natuur, onverhard en bebouwd. Het verschil is het natuurgat.
- Kanttekening: LAW-routes gaan soms bewust door een dorp (voor koffie of de bus). Daarom is de referentie een
  maatstaf voor natuur en onverhard, geen doel om precies na te lopen.
- De routes uit de gids zelf blijven buiten de repo (Oscars regel); die vergelijking doen we alleen lokaal, zoals
  ronde 2 deed.

### 3.3 Trend

Elke run schrijft per geval de maten weg, met de graafversie, de versie van de OpenFreeMap-tegels, de commit en
de versie van de set en de score. Daaruit één regel per run in `trend.csv`: mediane gidsscore, aantal fouten,
mediaan natuurgat, aantal keer BRouter, en dat apart voor oefen- en controleset.

Waar het staat (voorstel): een aparte databranch `routekwaliteit-data` die alleen de uitslagen bevat. Zo komt
er geen wekelijkse PR met data naar `main` (de graaf-PR's #28, #34 en #35 laten zien dat die blijven liggen).
Elke run zet ook een samenvatting met de tien slechtste gevallen in de samenvatting van de workflow.

### 3.4 De verbeterlus

1. **Meten**: de brede set draait (fase C).
2. **Kiezen**: de vijf slechtste gevallen van de oefenset op natuurgat en gidsscore, gegroepeerd naar oorzaak
   (langs in plaats van door het gebied, door een dorp, BRouter-terugval, heen en weer).
3. **Diagnose**: kaartbeelden (`schermen.mjs`) van die gevallen, met de referentie ernaast.
4. **Eén oplossing per PR**, met voor/na op kern (poort), breed (zelfde punten) en de cijfers van de controleset.
5. **Samenvoegen alleen met een groene ratel** (3.5) en na Oscars akkoord. Nooit meer dan één open
   verbeter-PR tegelijk, zodat ze niet opstapelen.

**Het eerste geval** staat al vast: Brabant dag 3. Ronde 2 gaat online met dit bekende gat: na de Kampina loopt
de dag door Helvoirt en haalt de natuurtoets van de Brabant-poort niet. De lus begint daar, en de oplossing
telt pas als de poort groen is zonder dat de rest van de kern of de brede set slechter wordt.

Stap 2 tot 4 kan een geplande Claude-routine doen (fase D), één keer per week na de brede run. Die routine
voegt nooit zelf samen.

### 3.5 De ratel: wat een wijziging nooit mag

- **Kern**: geen nieuwe fouten tegen `main`; de Brabant-poort groen.
- **Breed**: mediane gidsscore niet lager dan op `main`; aantal fouten niet hoger; natuurgat niet groter.
  Omdat de router deterministisch is op één graaf (gecontroleerd), is er geen ruismarge nodig zolang graaf en
  tegels gelijk zijn.
- **Controleset** niet slechter, ook als de oefenset beter wordt.
- Nooit: drempels of gewichten bijstellen om groen te worden, gevallen uit de set halen, of de controleset
  gebruiken om een oplossing te kiezen.

### 3.6 De kant-en-klare tochten gaan mee

Oscar (11 dec): wordt de router beter, dan moeten de kant-en-klare tochten per park (docs/TOCHTEN.md) mee. Elke week
rekent `tools/routekwaliteit/tochten.mjs` elke opgeslagen tocht opnieuw met dezelfde slaapplekken en tussenpunten en
vergelijkt de gidsscore met die van de keuring:

| Advies | Wanneer | Wat er gebeurt |
| --- | --- | --- |
| vernieuwen | minstens 3 punten hoger, geen nieuwe fout | nieuwe lijnen in een PR met kaartbeelden |
| slaapplek weg | een slaapplek staat niet meer in de data | tocht opnieuw maken met de generator, opnieuw keuren |
| slechter | lager, of een nieuwe fout | niets vervangen; eerst de terugval van de router of de graaf oplossen |
| houden | anders | niets |

Na een samengevoegde routerverbetering genereert de wekelijkse ronde ook per gebied opnieuw, en vervangt een tocht
als de beste nieuwe minstens 3 punten hoger scoort. Vervangen gaat altijd via een eigen PR en een nieuwe
tochtversie, nooit stil. Daarvoor moet elk tochtbestand bij de keuring de gidsscore meekrijgen
(`keuring.gidsscore`, `keuring.scoreVersie`); dat is afgestemd met het werk aan de tochten. Zolang er nog geen
tochten zijn, meldt de stap dat en doet hij niets (gecontroleerd).

## 4. Onafhankelijk worden van BRouter

### 4.1 Waar de app nu nog van BRouter afhangt

Gecontroleerd in `public/bronnen.js` (`maakPlan` en de functies die `br` meekrijgen) en in de routecheck:

| # | Waar | Wanneer | Hoe vaak nu |
| --- | --- | --- | --- |
| 1 | A naar B (`planRoute`) | buiten de graaf, of als de Nopave-router geen route vindt ("Nopave-router vond geen route; via BRouter gerekend") | 2 van 29 dagen in de kernset: Caitwickerzand → Beek en Hei (Nopave vond niets) en Harlingen → West-Terschelling (veer). In de brede set 6 van 71 etappes, alle zes bij de grens (Buurserzand, Maasduinen, Brunssummerheide, Geuldal, Springendal, Engbertsdijksvenen): de controle `nopaveDekt` eist dat de hele strook tussen A en B in de graaf ligt, en die stopt bij de grens |
| 2 | LAW-voorkeur (`law` ≠ 1) | elke route met een LAW-voorkeur: "die kent alleen BRouter" | niet in de testset (aanname: weinig gebruikt, de teller zegt het niet) |
| 3 | Rondje met een keerpunt (`planLus`, `bredeLus`) en de terugval van het eigen rondje (`planRondjeLussen`, `planRondje`) | rondje met twee punten, of als de eigen paden niet op te halen zijn | niet in de testset |
| 4 | Stranden en stukken zonder toegang mijden (`zonderOngewenst`, `routeMetUitwijk`) | alleen bij BRouter-routes; de Nopave-router markeert ze zelf | volgt uit 1–3 |
| 5 | Hoogte | SRTM uit BRouter als terugval als AHN ontbreekt | volgt uit 1–3 |
| 6 | Maatstaf | de graafproef en `docs/nopave-router/` vergeleken A naar B met BRouter ("3 van 10 gelijk of hoger") | historisch |

### 4.2 Stappenplan

1. **Meten in plaats van vergelijken.** De lus telt per run hoe vaak BRouter rekent, waar en waarom (het
   veld `router` en de meldingen staan al in de uitslag). Doel: 0 in kern en breed. De maatstaf wordt de
   gidsscore en de referentie, niet "even goed als BRouter".
2. **De gaten in A naar B dichten.** Elke BRouter-terugval in de brede set wordt een geval voor de verbeterlus:
   waarom vond de Nopave-router niets (Caitwickerzand → Beek en Hei is de eerste), en veren en eilanden in de
   graaf (Terschelling).
3. **LAW-voorkeur in de eigen graaf.** De wandelroutes uit OSM (dezelfde relaties als de referentie) als kenmerk
   in de graafbouw (`tools/graaf/`), met een korting in de kosten. Dat helpt meteen ook de natuur, omdat LAW-routes
   vaak door natuurgebieden gaan. Dit is graafwerk, geen routerwerk in ronde 2.
4. **Rondje met keerpunt en de terugval van het rondje** op de graaf rekenen.
5. **BRouter alleen nog achter `?router=brouter`**, als vergelijking voor de lus. Vindt de eigen router niets,
   dan een eerlijke melding in plaats van stil een andere router. Pas als stap 1 een paar weken 0 laat zien.
6. **Open vraag: buiten Nederland.** De graaf stopt bij de grens. Routes in Zuid-Limburg, Twente of de
   Achterhoek lopen soms over de grens. Een grensstrook uit de Belgische en Duitse extracten van Geofabrik zou
   dat oplossen (aanname: niet gemeten hoe groot de graaf daarmee wordt).

## 5. Kosten en grenzen

| Wat | Schatting | Hoe bekend |
| --- | --- | --- |
| Per PR (alleen bij wijzigingen aan routering, via een padfilter): kern, Brabant-poort, brede set op basis en PR in 4 + 4 runners | **4 minuten** van begin tot eind, en exact dezelfde cijfers als in de cloudomgeving | gecontroleerd: eerste run op PR 43, 11 dec |
| Wekelijks: vaste set (221) plus 80 verkenningen, 4 runners | 10–20 min | aanname: de vaste set meten we in 2 min per runner; de verkenner deed 40 gevallen in 9 min op één proces (kampeertochten zijn traag, tot 60 s) |
| GitHub-minuten | gratis (publieke repo, standaardrunners) | gecontroleerd |
| OpenFreeMap-tegels voor de natuurmaat | honderden tegels per run, live | aanname over het aantal. Beter: de tegels cachen per OpenFreeMap-versie, of natuur in de graaf bakken (ronde 3: natuur in de router), dan meet de lus zonder netwerk |
| PDOK Natura 2000 | één keer bij het maken van de set; de set komt in de repo | gecontroleerd dat het werkt; licentie nog na te kijken |
| Claude-routine (fase D) | één sessie per week, tokens op Oscars abonnement | aanname over de omvang |
| Cloudomgeving | GitHub-releases, PDOK, OpenFreeMap, BRouter, Overpass en Geofabrik zijn bereikbaar; de live site niet | gecontroleerd voor GitHub, PDOK en OpenFreeMap |

## 6. Fasering

| Fase | Wat | Draait vanzelf? | Akkoord nodig? |
| --- | --- | --- | --- |
| A | `tools/routekwaliteit/`: gidsscore, generator voor de brede set (Natura 2000), referentie uit OSM-wandelroutes, runner met verdeling over meerdere processen, tabel met de slechtste gevallen. Eerste nulmeting in de sandbox, eerste rapport | nee | nee, alleen nieuwe tools |
| B | CI: kern + Brabant-poort als verplichte check bij PR's die routering raken | bij elke PR | ja |
| C | Wekelijkse brede run met trend op de databranch | wekelijks | ja |
| D | Wekelijkse Claude-routine die de slechtste gevallen kiest en een verbeter-PR maakt | wekelijks | ja |
| BRouter | Stap 1 zit in A; stap 2–5 als gevallen in de lus | | per stap in een PR |

Fase A wacht met de runner op de wijzigingen van ronde 2 aan de planner: de tools lezen die code alleen, en
draaien opnieuw zodra PR 42 is samengevoegd.

## 7. Nulmeting (11 dec 2026, cloudomgeving)

Graaf `nl20261209-r4`, branch van PR 42 op f667087, set `natura2000-v1`, score `gidsscore-v1`. Drie processen
tegelijk: 221 gevallen in 3,8 minuten (gemeten).

| Maat | oefen | controle | alles |
|---|---:|---:|---:|
| Gevallen | 171 | 50 | 221 |
| Geen route | 0 | 0 | 0 |
| Gidsscore (mediaan) | 57,1 | 60,3 | 57,5 |
| Gidsscore (slechtste 10%) | 27,1 | 28,8 | 27,1 |
| Natuur (mediaan) | 21% | 25% | 22% |
| Etappe door het gebied zelf (mediaan) | 21% | 21% | 21% |
| Natuurgat: aanbod min route (mediaan) | -6% | -1% | -4% |
| Gevallen met een natuurgat > 15% | 13 | 5 | 18 |
| Gevallen met een fout (kwaliteit.js) | 14 | 3 | 17 |
| Via BRouter | 5 | 1 | 6 |

Wat opvalt (gemeten, de oorzaken zijn nog aannames):

- **De mediane route pakt iets méér natuur dan er in de buurt ligt** (natuurgat -4%): de router zoekt de natuur al
  op. Maar 18 gevallen laten meer dan 15% liggen, zoals het rondje van 10 km in het Fochteloërveen (13% natuur,
  66% in de buurt). Kanttekening: het aanbod weet niet of je er mag lopen; het Fochteloërveen is voor een deel
  afgesloten.
- **Het natuurgat is nog te mild.** De etappe door de Kampina scoort 56 met 33% natuur, maar het aanbod in de
  ellips eromheen is maar 16% (veel boerenland), dus volgens het natuurgat doet de route het goed. Het aanbod is een
  gemiddelde; wat we willen weten is wat de beste haalbare route pakt. Daarvoor is de referentie (3.2, OSM-
  wandelroutes) of een tweede router-run met een sterke natuurvoorkeur nodig. Dat is de eerste verbetering aan de
  meetlat zelf.
- **Drukke wegen in de polders**: de meeste fouten zijn rondjes en etappes in veenweide- en merengebieden
  (Lauwersmeer, Leekstermeer, Lingegebied, Oudegaasterbrekken) met 3–7 km over drukke wegen. Daar is weinig keus,
  maar 4,9 km rijbaan in een rondje van 20 km is te veel.
- **BRouter alleen nog bij de grens.** Een eerste versie van de set had 24 etappes via BRouter, maar dat kwam
  door eindpunten in de Noordzee. Nu liggen begin en eind altijd op land bij een parkeerplaats of station, en zijn
  het er 6, alle aan de grens.
- **Etappes lopen voor 21% door het Natura 2000-gebied zelf** (mediaan). De begin- en eindpunten liggen 6,5 km van
  het midden, dus voor kleine gebieden is dat de bovengrens. Een maat om naast de natuur te volgen.

Eerste gevallen voor de verbeterlus, in deze volgorde: Brabant dag 3 (door Helvoirt, uit de kernset), de etappe
door de Kampina, het Fochteloërveen, de drukke wegen in de polders.

### Eerste verkenning (seed 20261211, 40 gevallen)

21 rondjes, 11 etappes en 8 kampeertochten, overal in Nederland. Gidsscore mediaan 49,7, 5 met een fout, 0 via
BRouter (gemeten). Wat bovenkomt zijn vooral kampeertochten met een dag over drukke wegen (tot 5,4 km) of een dag
die 35% te lang is, en een A-naar-B over de Veluwe met 63% verhard. Die gaan bij de eerste wekelijkse ronde naar
de vaste set.


## 8. De meetlat bijgesteld (11 dec 2026, avond)

Voordat de rondes begonnen is de meetlat zelf nagelopen.

- **Natuur op zoom 14.** De natuurmaat las de kaarttegels op zoom 12. Daar vallen kleine bos-, duin- en heidevlakken
  weg: een rondje in het Bargerveen telde 10% natuur, op zoom 14 23%; Solleveld 10% tegen 19%. De meetlat
  (`MEET_ZOOM` in `score.mjs`) meet nu op 14. De app zelf rekent nog op 12. De tegels worden acht tegelijk
  opgehaald (`natuur.js`), dus de vaste set kost nog steeds ongeveer 4 minuten.
- **Referentie in plaats van aanbod.** Het natuurgat meet nu tegen de natuurlijkste geldige route die onze eigen router
  kan maken via punten in dichte natuur (`referentie.mjs`, `sets/referentie-natura2000-v1.json`). Geldig betekent:
  lengte binnen de marge, niet heen en weer en niet drukker. Bij 45 van de 221 gevallen vond hij een natuurlijkere
  route. Voor rondjes vindt hij vaak geen kandidaten (51 gevallen); daar is de referentie zwak (open punt).
- **Keurpagina.** Waar de meetlat twijfelt, keurt een mens: `stapel.mjs` kiest paren (onze route tegen de referentie,
  minstens 5 punt verschil) en losse routes uit het grijze midden (score 35 tot 70), `keuring.mjs` maakt de
  kaartbeelden, `keurpagina/` is de pagina. Links en rechts staan door elkaar, vast per geval.
- **Eerste keurstapel (30 kaartjes, 29 gekeurd).** Losse routes: wat de eigenaar *goed* vond had een gidsscore met
  mediaan 70, *twijfel* 41, *slecht* 30. De score loopt dus de goede kant op, met overlap tussen 40 en 60. Vier keer
  werd "rare omweg" aangetikt; de vorm weegt nu maar 10 punten (open punt voor een ronde). Paren (onze route tegen
  de referentie): de referentie had steeds minstens 5 punt meer natuur, maar werd maar 7 van de 14 keer beter
  gevonden, 5 keer even goed en 2 keer slechter. Natuur alleen voorspelt de keuze dus maar half; asfalt en dorpen
  wegen mee.
- **Ruime natuurmaat.** Het duidelijkste geval: een rondje door het Noordhollands Duinreservaat telde 8% natuur, en
  de eigenaar vond het juist het natuurlijkst. Open duin heeft daar geen eigen landbedekking in de tegels, alleen het
  vlak van het Natura 2000-gebied, en dat telde niet. De meetlat telt nu ook Natura 2000, het Natuurnetwerk,
  nationale parken en `conservation`, maar alleen waar geen boerenland, gewoon gras of bebouwing ligt
  (`RUIM_GEBIED` in `natuur.js`, `MEET` in `score.mjs`; de tegels leveren daarvoor ook `landbouw`). Duinreservaat nu
  97% tegen 89% voor de referentie: de keuze van de eigenaar. Twee andere paren werden daarmee gelijk, waar de
  eigenaar de referentie beter vond. De app zelf meet nog als vroeger.

Nieuwe nulmeting (vaste set, zoom 14, ruime maat, referentie): gidsscore mediaan 68,4 oefen en 74,7 controle, natuur
49% en 62%, fouten 14 en 3, BRouter 5 en 1.

## 9. 20 rondes

Elke ronde: minstens 100 nieuwe routes van de verkenner, de grootste oorzaak kiezen (op de oefenset en de verkenner,
nooit op de controleset), één verbetering, dan de ratel op de vaste set, de kernset en de Brabant-poort. Alleen met een
groene ratel en een goede poort blijft een ronde staan. Alles op één branch; aan het eind één PR.

### Ronde 1: drukke wegen in de kosten

Gevonden: van de 14 fouten in de oefenset waren er 12 "meer dan 3 km over drukke wegen", vooral in de polders van
Noord-Holland. De router woog een provinciale weg (`highway=tertiary`) even zwaar als een stille straat. Verbetering:
de weging naar de omgeving (`metOmgeving` in `bronnen.js`) geeft wegen die kwaliteit.js als druk telt (`primary`,
`secondary`, `tertiary`) een factor 1,5 op hun kosten.

Geprobeerd en (nog) niet gehouden: natuur goedkoper (0,85 op onverhard), bebouwing duurder (1,3) en bij het kiezen
tussen kandidaten punten voor natuur en tegen bebouwing. Op de brede set gaf dat het meeste (natuur mediaan 32% naar 35% op de oude maat,
fouten 14 naar 5), maar bij de Brabant-tocht koos de planner er andere nachten door en faalde de poort (Kampina 1,4 km,
dag 3 bebouwd 12%). Zonder grens maakte de router soms een derde langere omweg om een dorp heen (Helvoirt: 18,7 naar
24,4 km); daarvoor is er nu een grens (`OMGEVING_MAX_LANGER`, 12% langer dan de route zonder weging). Dit komt terug
in een volgende ronde, samen met de keuze van de nachten.

| Maat (vaste set, ruime maat) | oefen voor | oefen na | controle voor | controle na |
|---|---:|---:|---:|---:|
| Gidsscore (mediaan) | 68,4 | 69,5 | 74,7 | 80,3 |
| Gidsscore (slechtste 10%) | 28,5 | 29,3 | 29,5 | 29,5 |
| Natuur (mediaan) | 49% | 47% | 62% | 66% |
| Gevallen met een fout | 14 | 6 | 3 | 2 |
| Via BRouter | 5 | 5 | 1 | 1 |

Ratel groen, Brabant-poort goed. Kernset: drukke wegen omlaag in Friesland (6,7 naar 3,9 km), Brabant (1,3 naar 0,3),
Heuvelrug (1,9 naar 0,7); Ermelo-Nijmegen koos andere nachten (drukke wegen 2,0 naar 2,8 km, natuur 67% naar 78%).

Op 110 nieuwe routes van de verkenner (zaad r01-20261211, 50 rondjes, 40 etappes, 20 tochten): gidsscore mediaan
43,7 naar 47,3, fouten 16 naar 14, BRouter 3 naar 2. Eén tocht in Zeeland (over de Westerschelde) rekent langer dan
4 minuten, ook zonder deze ronde: de Nopave-router vindt geen route over het water en bouwt dan drie keer een
grotere graaf voordat BRouter het overneemt. De meting draait elke tocht daarom in een eigen proces met een harde
tijdslimiet (`MAX_S`); het geval telt als "te traag". Kandidaat voor een latere ronde.

### Ronde 2: rondjes kiezen ook op natuur, bebouwing en drukke wegen

Gevonden (oefenset en verkenner): rondjes in een natuurgebied die toch langs de rand of door een dorp liepen. De
router koos tussen kandidaat-rondjes alleen op de ondergrond. Verbetering, alleen voor rondjes (die raken de keuze van
de nachten in de kampeerplanner niet): in de kosten natuur 0,85 op onverhard en bebouwing 1,3, en bij het kiezen punten
voor het aandeel natuur (0,5) en tegen bebouwing (0,5) en drukke weg (0,5), op de schaal van het aandeel onverhard.
Voor A naar B telt bij het kiezen nu ook het aandeel drukke weg (een verkenner-etappe ging in ronde 1 van 0,4 naar
2,4 km drukke weg doordat de mooiste ondergrond langs de provinciale weg lag).

| Maat (vaste set, ruime maat) | oefen r1 | oefen r2 | controle r1 | controle r2 |
|---|---:|---:|---:|---:|
| Gidsscore (mediaan) | 69,5 | 72,1 | 80,3 | 80,8 |
| Gidsscore (slechtste 10%) | 29,3 | 29,6 | 29,5 | 30,7 |
| Natuur (mediaan) | 47% | 48% | 66% | 66% |
| Gevallen met een fout | 6 | 4 | 2 | 2 |

Ratel groen, Brabant-poort goed. Verkenner (dezelfde 110): gidsscore 47,3 naar 48,0, natuur 24% naar 28%. Kernset:
Ermelo-Nijmegen drukke wegen 2,8 naar 0,5 km (natuur 78% naar 66%); rondje Valkenburg 360 m heen en weer (was 120).

### Ronde 3: A naar B met een grote omweg zoekt nog eens in een groter gebied

Nieuwe verkenner: seed r03-20261212, 110 gevallen (46 etappes, 50 rondjes, 14 tochten). Gevonden (oefenset): A naar B
scoort het slechtst (oefen 55,6 tegen 71,4 voor rondjes; verkenner 49,0 tegen 67,9). Drie dingen geprobeerd:

1. **Natuur en bebouwing ook in de kosten voor A naar B** (0,85 / 1,3, kiezen 0,5 / 0,5): etappes oefen 55,6 naar
   55,7, maar de slechtste 10% 19,8 naar 18,4 en 2 fouten meer. Met dezelfde nachten bij Brabant: meer natuur op elke
   dag, maar dag 3 23% verhard (poort: hooguit 20%). Ook alleen kiezen (zonder kosten) brak dag 3. Afgewezen.
2. **De natuur in de router tellen zoals de meetlat** (ruim, ook Natura 2000-gebied zonder landbouw of bebouwing):
   per route klopt het veel beter (afwijking van de meetlat 18 naar 5 procentpunt op 60 routes; op zoom 13 nog 2),
   maar de rondjes werden er niet beter van (oefen 71,4 naar 71,3; zoom 13: 71,2). In een groot Natura 2000-gebied is
   dan bijna alles natuur en weegt de ondergrond weer zwaarder. Staat als optie in de code (`RUIM=aan`), uit.
3. **Grote omweg: opnieuw zoeken in een groter gebied** (gehouden). De router zoekt A naar B in een ellips van 1,4 ×
   hemelsbreed en ging alleen groter zoeken als er géén route was. In de Biesbosch lag het pontje net buiten de ellips:
   31,6 km om (BRouter 23,5 km). Nu: is de route meer dan 1,75 × hemelsbreed, dan zoekt hij nog eens in de volgende
   ellips en neemt die route alleen als hij minstens 3% korter is en niet meer dan 1 km extra over drukke wegen gaat
   (in Zeeland was een dam 3 km korter maar 9 km langs de N-weg).

| Maat (vaste set) | oefen r2 | oefen r3 | controle r2 | controle r3 |
|---|---:|---:|---:|---:|
| Gidsscore (mediaan) | 72,1 | 72,1 | 80,8 | 80,8 |
| Gidsscore (slechtste 10%) | 29,6 | 29,6 | 30,7 | 30,7 |
| Etappes: slechtste 10% | 19,8 | 22,3 | | |
| Gevallen met een fout | 4 | 4 | 2 | 2 |

Ratel groen, Brabant-poort goed, kernset ongewijzigd. Eén etappe veranderd: Biesbosch 31,6 naar 24,8 km, score 8,2
naar 23,5. Verkenner: niets veranderd (de ene tocht die eerst veranderde, door de dam, blijft nu zoals hij was).
Kleine ronde; de grote les zit in 1 en 2: voor A naar B ligt de winst niet in nog meer natuur in de kosten, maar in
de keuze van de nachten (die nu bij elke routerwijziging omvalt) en in de grens met Duitsland en België (5 van de 55
oefen-etappes gaan nog via BRouter, allemaal bij de grens).

### Ronde 4: rondjes zonder lusjes en achtjes (en de meetlat telt geen zee meer als aanbod)

Nieuwe verkenner: seed r04-20261212, 110 gevallen (53 rondjes, 48 etappes, 9 tochten).

**Meetlat.** Het natuuraanbod (de natuur die in de buurt te halen is, maat voor het natuurgat als er geen referentie
is) telde zee en wad mee: bij Harlingen was 42% "aanbod" de Waddenzee (een beschermd gebied over open water en
droogvallend wad). De kaarttegels leveren nu ook de waterlaag (`osmtegels.js`, alleen voor de natuurmaat) en het
aanbod telt punten in het water niet mee (`natuurRaster` met `{ water: true }`; de app gebruikt dat niet). Harlingen
42% naar 0%; in de verkenner van ronde 3 zakten de gevallen met een natuurgat boven 15% van 5 naar 3.

**Router.** In de eerste keurstapel kregen vier routes "rare omweg". Bij de rondjes daarvan loopt de route later
terug over een plek waar hij al was, zonder daar heen en weer te gaan: een lusje, een acht, een lob. Nieuwe maat
`raakpunten` (`kamperen/kwaliteit.js`): elk rondje met "rare omweg" had er minstens één (de vierde had 390 m heen en
weer), van de rondjes zonder die opmerking één op de vier. Op de vaste set had de helft van de rondjes er een. Bij
het kiezen van een rondje gaat er nu per raakpunt 0,05 af (op de schaal van het aandeel onverhard; `RAAK=0` zet het
uit).

| Maat | voor | na (0,05) | na (0,10, niet gekozen) |
|---|---:|---:|---:|
| Raakpunten, oefen-rondjes vaste set (116) | 84 | 62 | 48 |
| Rondjes met een raakpunt | 56 | 46 | 38 |
| Gidsscore rondjes oefen (gemiddeld) | 71,4 | 71,1 | 70,9 |
| Raakpunten, verkenner-rondjes (53) | 39 | 26 | |
| Gidsscore verkenner (gemiddeld, 110) | 59,4 | 59,2 | |

Ratel groen (mediaan oefen 72,1 blijft 72,1), Brabant-poort goed, kernset alleen rondje Valkenburg anders: heen en
weer 360 naar 120 m, natuur 36% naar 39%. Eerlijk: de gidsscore zakt een fractie, want die telt de vorm van een
rondje nauwelijks (alleen heen en weer). De keuring zegt dat lusjes storen; de score zegt het niet. Daarom gaan in
de volgende keurstapel paren voor/na van deze ronde mee: valt het oordeel tegen, dan gaat de aftrek terug naar 0.

### Ronde 5: A naar B kiest zwaarder tegen drukke wegen

Verkenner van ronde 4 (seed r04-20261212) opnieuw gebruikt. Gevonden: de meerdaagse tochten scoren het laagst
(gemiddeld 43); van de fouten in 23 verkenner-tochten gaan er 5 over drukke wegen (3 tot 6 km op één dag). Drie dingen
geprobeerd:

1. **Drukke wegen zwaarder in de kosten** (2 in plaats van 1,5): verkenner beter (fouten 11 naar 6), maar op de vaste
   set oefen-mediaan 72,1 naar 71,5 en fouten 4 naar 7. Ratel rood, afgewezen. De ratel deed precies waarvoor hij
   er is.
2. **Aftrek voor heen en weer bij rondjes** (per 100 m boven 100 m): heen en weer maar 6% minder. Gemeten waar het zit:
   80% is het toegangspad bij de start (van de parkeerplaats naar de paden en terug), dat delen alle kandidaten.
   Afgewezen; staat als optie (`UIT`), uit.
3. **A naar B kiest zwaarder tegen drukke wegen** (gehouden): bij het kiezen tussen kandidaten 1,5 punt per procent
   drukke weg in plaats van 0,5 (de kosten blijven 1,5).

| Maat | voor | na |
|---|---:|---:|
| Vaste set: oefen-mediaan / slechtste 10% | 72,1 / 29,6 | 72,1 / 29,6 |
| Vaste set: etappes oefen (gemiddeld) | 55,9 | 56,0 |
| Verkenner (110): fouten | 11 | 10 |
| Verkenner: drukke weg per route (km) | 0,33 | 0,29 |
| Verkenner: slechtste 10% | 26,2 | 26,5 |

Ratel groen, Brabant-poort goed. Kleine winst. De vier tocht-dagen met veel drukke weg bleven: daar is binnen de
lengtegrens geen kandidaat zonder. Volgende stap daarvoor zit in de planner (andere nachten of een tussenpunt), niet
in de router.

Ook nieuw: `stapel.mjs --voor <meting> --na <meting>` maakt voor/na-paren voor de keurpagina (keurstapel 2 toetst
ronde 4).

### Ronde 6: geen veilige verbetering (onderzoek)

Vier pogingen, alle vier teruggedraaid. Wat ze leerden:

1. **Rondjes: natuur zwaarder** (kosten 0,7 in plaats van 0,85, of kiezen 1,0 in plaats van 0,5): oefen 71,1 naar
   70,8 en 71,1. Geen winst.
2. **Rondjes: meer kandidaten om uit te kiezen** (10 of 16 in plaats van 5): 71,1 naar 71,0 en 70,9. Hoe meer keus,
   hoe slechter, omdat de keuzemaat van de app (onverhard, smalle paadjes, natuur, bebouwing) niet dezelfde is als de
   gidsscore. Dat is bewust: smalle paadjes zijn voor trailrunners de kern van de app en staan niet in de gids. Niet
   "rechttrekken" naar de meetlat.
3. **Nachtkeuze: drempel voor verhard boven 20%** (zoals bebouwing al een drempel had): Brabant werd slechter (dag 3
   22% verhard en 11% bebouwd). Ook met een grens op de omweg naar de natuur (`natuurlijker` mag geen gidsgrens
   breken die de directe route haalt) blijft dag 3 op 23% zodra A naar B anders weegt.
4. **Waarom de slechtste routes zo laag scoren**: in de verkenner hebben de 15 slechtste routes een natuuraanbod van
   0 tot 5% (stations in steden, polders, Weerribben rond het water). Daar valt met de router weinig te winnen; de
   score zegt daar vooral iets over de plek.

Ook gemeten: de 5 oefen-etappes die via BRouter gaan, liggen allemaal bij de grens. Met de Nopave-router geforceerd
lukken ze alle vijf (geen fout), maar 3 van de 5 scoren lager (BRouter loopt door Duitsland of België). Echt
onafhankelijk worden daar vraagt een graaf met een grensstrook, niet een andere weging.

### Ronde 7: rondjes kiezen ook tegen asfaltstraten

Nieuwe verkenner: seed r07-20261212, 110 gevallen (56 rondjes, 42 etappes, 12 tochten). Gevonden (oefenset): bij rondjes
kost bebouwing gemiddeld 5,9 punten, en de gids telt daarin ook straten mee (woonstraat, landweg met asfalt:
`kwaliteit.js`). De keuze tussen kandidaat-rondjes keek alleen naar het bebouwde vlak op de kaart, niet naar de weg
zelf. Nu: per procent asfaltstraat 1 punt aftrek (op de schaal van het aandeel onverhard). Gemeten 0,3 / 0,6 / 1,0 /
1,5 op de oefen-rondjes; 1,0 gekozen (de slechtste 10% het best, 1,5 gaf meer drukke weg).

| Maat | voor | na |
|---|---:|---:|
| Vaste set, oefen-rondjes (116): gemiddeld / slechtste 10% | 71,1 / 27,6 | 71,5 / 28,1 |
| Vaste set: oefen-mediaan / slechtste 10% (alle 171) | 72,1 / 29,6 | 72,1 / 29,8 |
| Verkenner-rondjes (56): gemiddeld / slechtste 10% | 63,6 / 29,9 | 63,8 / 29,5 |
| Verkenner-rondjes: aandeel straat | 10,8% | 10,3% |

Ratel groen, Brabant-poort goed, kernset ongewijzigd voor de rondjes. Kleine maar consistente winst op de vaste set;
op de verkenner gemengd (gemiddeld iets beter, slechtste 10% iets slechter, raakpunten 33 naar 37). `KSTR=0` zet het
uit.

### Ronde 8: een fout gevonden, kiezen op natuur telde nooit mee

Bij het uitproberen van kiezen op natuur voor A naar B gaven 0,5, 1,5 en 3 precies dezelfde routes. Oorzaak: in
`metOmgeving` (bronnen.js) heette de omhullende van de graaf `[z, w, n, o]`, en die `w` overschaduwde de weging. Het
raster bewaarde zo de westgrens als weging, en `omgevingPunten` gaf altijd 0. Kiezen op natuur en bebouwing
(`kiesNatuur`, `kiesBebouwd`) telde dus sinds ronde 2 nooit mee, ook niet bij rondjes: de winst van ronde 2 kwam
helemaal uit de kosten (natuur 0,85 en bebouwing 1,3 per meter). Hersteld door de omhullende anders te noemen.

Daarna nagemeten wat de knoppen nu echt doen (vaste set, oefen-rondjes 116, voor = ronde 7: 71,5 / slechtste 10% 28,1):

| Variant | gemiddeld | slechtste 10% |
|---|---:|---:|
| natuur 0,5 en bebouwing 0,5 (de stand die er stond) | 71,2 | 27,1 |
| natuur 1 en bebouwing 1 | 71,1 | 27,1 |
| alleen natuur 0,5 | 71,4 | 27,9 |
| alleen bebouwing 0,5 | 71,2 | 27,1 |
| 0,5 / 0,5 met het ruime raster op zoom 13 | 71,2 | 27,0 |
| A naar B kiesNatuur 1 (oefen-etappes 55, voor 56,0) | 55,9 | 22,8 |

Geen enkele variant wint: de kosten sturen al naar de natuur, en extra kiezen op natuur ruilt vooral drukke weg in
(druk per rondje 0,31 naar 0,32 tot 0,35 km). Dus staan beide op 0, en zijn de routes precies die van ronde 7
(vaste set: 0 van 221 veranderd, ratel groen). De knoppen werken nu wel, voor een volgend idee.

### Ronde 9: een wijknaam is geen bebouwing (meetlat en routerapport)

Nieuwe verkenner: seed r08-20261212, 110 gevallen (55 rondjes, 46 etappes, 9 tochten). Opvallend: twee Veluwe-etappes
bij Arnhem met 88 en 95% natuuraanbod kregen maar 47 en 51% natuur en 49 en 53% "bebouwd", terwijl de kaart bos, heide
en onverharde paden laat zien (Schaarsbergen naar Deelen). Oorzaak: de kaarttegels geven ook `place=suburb`,
`neighbourhood` en `quarter` als landuse. Dat is de naam van een stuk gemeente (rond Arnhem valt half de zuidelijke
Veluwe binnen zo'n wijk), geen bebouwing; echte woonwijken hebben hun eigen `landuse=residential`. In de ruime
natuurmaat telt een punt in een Natura 2000-gebied niet als natuur als het "in bebouwing" ligt, dus de wijk drukte
ook de natuur.

Wat veranderd is: `natuurLangs` (de meetlat, en het rapport dat de app bij een tocht laat zien) telt wijken niet meer
als bebouwd. Het natuuraanbod en de referentie volgen; de 45 bewaarde referentielijnen zijn opnieuw gemeten (natuur
gemiddeld +1,1 procentpunt, maat `z14-ruim-zonderwijk`). `MEETWIJK=aan` meet nog zoals daarvoor.

| Effect van alleen de meetlat (zelfde routes) | voor | na |
|---|---:|---:|
| Verkenner r08 (101 met natuurmaat): bebouwd / natuur gemiddeld | 22,4% / 39,8% | 15,3% / 41,4% |
| Vaste set (221): bebouwd / natuur gemiddeld | 10,7% / 51,9% | 7,5% / 52,4% |
| Routes met meer dan 10 procentpunt minder "bebouwd" | | 19 + 19 |
| Vaste set: oefen-mediaan / slechtste 10% | 72,1 / 29,8 | 72,5 / 29,9 |

De scores zijn dus niet vergelijkbaar met die van ronde 8 en eerder: de ratel van deze ronde vergelijkt de routes van
ronde 8 en 9 allebei met de nieuwe meetlat (groen, 0 van 221 routes veranderd).

Geprobeerd en niet gehouden: ook het raster van de router en de planner de wijken laten negeren (`WIJK=uit`). Vaste
set neutraal (oefen-rondjes 72,1 → 72,1, 6 veranderd), verkenner-rondjes 59,2 → 59,1 (13 veranderd, 8 slechter, meer
drukke weg, vooral bij rondjes aan de rand van een stad: Groote Wielen bij Leeuwarden, Eindhoven, Nijmegen). In de router werkt de wijk blijkbaar als een ruwe maat voor "dicht bij het
dorp". Daarom telt `natuurRaster` wijken standaard nog wel mee; de routes van de router zijn ongewijzigd. Let op: de
planner kiest nachten en varianten mede op het bebouwd-cijfer van `natuurLangs`; de kernset is daarmee nagerekend:
ongewijzigd, Brabant-poort goed.

### Ronde 10: rondjes met een rondere vorm

Uit keurstapel 1: drie rondjes kregen de opmerking "rare omweg" (twee keer toch "goed"). Op de kaart zijn het smalle
lussen: twee bijna evenwijdige lijnen, of een lange steel met een lusje. Maat: 4πA/P² (1 = cirkel, vierkant 0,79). Die
drie rondjes: 0,10 tot 0,12; de vaste set heeft als mediaan 0,21. Nu krijgt een kandidaat-rondje bij het kiezen een
bonus van 0,5 × min(maat, 0,25), op de schaal van het aandeel onverhard (`lusVorm` en `kiesVorm` in bronnen.js).

| Maat | voor | na |
|---|---:|---:|
| Vaste set, oefen-rondjes (116): gemiddeld / slechtste 10% | 72,1 / 28,1 | 72,2 / 27,9 |
| Vaste set: smalle lussen (maat < 0,12) / mediaan maat | 23 / 0,21 | 15 / 0,22 |
| Verkenner r10 (seed r10-20261212, 54 rondjes): gemiddeld | 67,8 | 67,7 |
| Verkenner r10: smalle lussen | 9 | 7 |
| Vaste set oefen-mediaan / slechtste 10% (alle 171) | 72,5 / 29,9 | 72,5 / 29,9 |

Ook geprobeerd: 1,5 (smalle lussen 12, maar natuur 58 → 57% en score 71,9). Ratel groen, Brabant-poort goed, kernset
ongewijzigd. De gidsscore ziet vorm nauwelijks (alleen heen en weer), dus deze ronde staat of valt met keurstapel 3
(paren `*-r10`): kiest Oscar vaker 'voor', dan gaat `kiesVorm` terug naar 0. `KVORM=0` zet het uit.

### Ronde 11: keuren met "allebei goed" en "allebei slecht", en plekken zonder kans apart

Oscar bij de keurstapels: soms zijn beide routes slecht, soms beide goed, en op sommige plekken is naar onze maatstaf
geen goede onverharde route te maken. Twee aanpassingen aan de meetlat, geen aan de router:

1. **Keurpagina**: bij een paar vier knoppen (A beter, allebei goed, allebei slecht, B beter; toetsen 1–4 en de
   pijlen) en de reden "Hier is geen goede onverharde route". Voor de beslisregel van een voor/na-paar tellen alleen A
   en B; `gelijk-goed` en `gelijk-slecht` houden een ronde niet tegen. Oudere oordelen met `gelijk` blijven geldig.
2. **Tabel**: twee regels erbij, alleen ter informatie (de ratel kijkt er niet naar): de mediane gidsscore waar
   natuur in de buurt is (natuuraanbod >= 10%) en het aantal plekken met bijna geen natuur in de buurt (< 10%).
   Verkenner r10: 48 van de 110 plekken hebben bijna geen natuur in de buurt (stations in steden, polders); waar wel,
   is de mediaan 86,7 tegen 56,0 over alles. Vaste set oefen: 49 van 171, mediaan 83,3 tegen 72,5. Een lage score zegt
   daar vooral iets over de plek. Die plekken blijven in de sets: daar toetsen we dat de router geen fouten maakt en
   drukke wegen mijdt.

Idee voor later (interface, apart werk): de app herkent zo'n plek en zegt dat er weinig onverhard is, met de
dichtstbijzijnde natuur.

Geprobeerd en niet gehouden: rondjes kiezen zwaarder tegen drukke wegen (`KDR`). Met 2: oefen-rondjes 72,2 → 72,2,
drukke weg 0,31 → 0,27 km per rondje, nieuwe plekken 67,7 → 68,0 (slechtste 10% 25,3 → 26,5); maar de ratel werd rood
op de controleset (mediaan 81,4 → 81,3). Met 4 ook een slechtere staart op de oefenset (27,9 → 26,8). Teruggedraaid.

### Ronde 12: een boog die nodig is, is geen fout (meetlat)

Van de 7 fouten bij de verkenner r10 waren er 3 "route is 2,2–2,5× de afstand hemelsbreed", en op de kaart gaan alle
drie om water heen: de pont van Hoek van Holland naar de Maasvlakte, de pont bij Druten, en een tweede route bij
Voornes Duin waar de kortste looproute even lang is (16,7 tegen 16,6 km). Daar is geen kortere looproute; de router
deed niets fout. Ook in de vaste set (Biesbosch, Goeree).

Nu: komt de boog boven de waarschuwing (1,6× hemelsbreed), dan rekent `draai.mjs` ook de kortste looproute (variant
`kort`) en telt `kwaliteit.js` de boog vanaf `max(hemelsbreed, kortste / 1,3)` (`kortKm`, `omwegVermijdbaar`); 1,3 is
een gewone kortste route. De gidsscore (vorm) gebruikt die maat ook. Een echte omweg blijft een waarschuwing of fout:
NL9801017 loopt 22,7 km waar de kortste 15,3 is (1,93: waarschuwing), NL9802054 blijft een fout. `KORT=uit` meet zoals
daarvoor. De app zelf geeft nog geen `kortKm` door: daar verandert niets.

| Alleen de meetlat (zelfde routes) | voor | na |
|---|---:|---:|
| Vaste set: fouten oefen / controle | 4 / 2 | 2 / 2 |
| Vaste set: oefen-mediaan | 72,5 | 72,7 |
| Verkenner r10, etappes: fouten "boog" | 3 | 0 |

Kanttekening: de variant `kort` is niet altijd de echte kortste (bij de Biesbosch 27,2 km, langer dan onze 24,8 km,
omdat hij het grotere zoekgebied van ronde 3 niet gebruikt). Dan wint de maat met hemelsbreed of telt de route als
niet langer dan nodig; dat is mild maar niet fout.

Idee van de thread over kaartlagen (PR 50, meting B): wandelroutes (lwn/rwn/nwn) als klein voordeel op zachte stukken.
Vraagt een nieuwe graaf met de wandelrelaties als kenmerk; staat op de lijst voor als de grensstrook-graaf er is.

### Ronde 13: meten hoeveel routes over een mountainbikepad gaan (nulmeting)

Oscar zag bij de keurstapel een kronkelpad bij Wolfheze: in OpenStreetMap is dat MTB-singletrack (`highway=path`,
`bicycle=designated`, `mtb:scale=1`, `foot=permissive`, deel van de MTB-route Arnhem); de route van vóór ronde 10 liep er
volgens Overpass 5,2 km over, die van erna 1,7 km. De graaf van de router bewaart `bicycle` en `mtb:scale` niet
(`tools/graaf/bron_pbf.py`, TAGS), dus de router ziet het verschil tussen een wandelpad en een MTB-pad niet.

Nieuw: `tools/routekwaliteit/mtb.mjs` meet per route de km over een pad met `mtb:scale` dat voor de fiets is
aangewezen en niet ook voor wandelaars, uit de kaarttegels (zoom 14, laag transportation, die velden heeft
OpenFreeMap wel). Bij Wolfheze 4,1 en 1,7 km (de tegels vereenvoudigen iets). Veld `mtbKm` in de uitslag en een regel
in de tabel; geen onderdeel van de gidsscore. `MTB=uit` slaat de meting over.

| Nulmeting | routes met > 200 m MTB-pad | km samen |
|---|---:|---:|
| Vaste set (221) | 14 (oefen 7, controle 7) | 12,4 |
| Verkenner r10 zonder tochten (93) | 5 | 4,6 |

Vooral Veluwe, Sallandse Heuvelrug, Engbertsdijksvenen, Dwingelderveld. De thread van de grensstrook bouwt een graaf
met deze kenmerken (`bicycle`, `mtb`, `mtb:scale`, `route_mtb`, `route_hiking_*`); daarop volgt de ronde die MTB-paden
ontmoedigt.

### Keurstapel 3 (beoordeeld 12 dec)

Ronde 10 (rondere rondjes, 11 paren): 3 keer 'na' beter (met als reden onder meer minder asfalt), 0 keer 'voor', 4 keer
allebei goed, 4 keer allebei slecht. Ronde 10 blijft. Ronde 4 (minder lusjes, 8 paren): 8 keer allebei slecht, dus
geen voorkeur; de regel (terug als 'voor' vaker wint) geeft geen reden om terug te draaien, en de meetlat zag minder
lusjes. Losse routes: 6 goed, 3 twijfel, 1 slecht (vr04-050: heen en weer). Bij het rondje bij Wolfheze (vr10-044,
allebei slecht) vroeg Oscar naar het MTB-pad: zie ronde 13.

### Tussendoor: de ratel in CI en de keuring van de tochten (12 dec)

- **Ratel in CI.** De workflow kopieerde alleen de tools van de PR naar de basis; de meetlat (natuur.js, kwaliteit.js,
  de natuurtegels in bronnen.js) kwam nog van main. Na de merge met main faalde dat op ontbrekende exports, en daarvoor
  mat de basis stilletjes met de oude meetlat (de lokale ratel per ronde mat wel steeds gelijk). Nu routeert de basis
  met zijn eigen app en meet hij met de meetlat van de PR (`tools/routekwaliteit/meetlat.mjs`, `MEETLAT`). CI groen.
- **Tochtenkeuring.** De opgeslagen gidsscore van een kant-en-klare tocht komt van een oudere meetlat, dus leken 12 van
  de 20 tochten te vernieuwen terwijl natuur en onverhard van oude en nieuwe lijnen bijna gelijk waren. Bij een andere
  meetlat beslissen nu de lijnen zelf (`adviesLijnen`): 3 vernieuwen (Utrechtse Heuvelrug lijn 3n, Veluwe lijn 3n,
  Veluwe rond 3n), 2 slechter (Utrechtse Heuvelrug lijn 2n, Van Gogh terug 1n: natuur 83 → 76%), 15 houden. De twee
  terugvallen zijn een vondst voor een volgende ronde.

### Ronde 14: de nieuwe graaf, en MTB-paden ontmoedigen (onderzoek, standaard uit)

Op de proefgraaf `graaf-nl20261212-r6` (grensstrook en de kenmerken `bicycle`, `mtb:scale`, `route_mtb`,
`route_hiking_*`).

- **Gevonden en hersteld:** de kenmerken veranderden routes ver van de grens (de grensstrook-thread zag
  Oostvaardersplassen-rondje20 81,1 → 67,0). Oorzaak: `maakTraject` deelt een route op in stukken met dezelfde tagtekst,
  dus een pad viel uiteen op alleen een kenmerk, met een ander eindoordeel. Nu tellen de kenmerken niet bij het opdelen
  (`zonderKenmerken` in graaf.js); de kosten kunnen ze wel lezen. Vaste set op r6 tegen r4: ratel groen (oefen 72,7 →
  72,7, controle 81,4 → 81,4), **via BRouter 6 → 0**, 23 van 221 routes anders (zonder de fix 39 en de ratel rood).
- **MTB-pad 3× duurder (`MTBW=3`):** MTB-km op de vaste set 11,2 → 2,3 (oefen 7 → 0 routes), op de verkenner (seed
  r14, 101 zonder tochten) 11,2 → 0,4 km (9 → 0 routes) met een gelijke mediaan (50,9). Maar de ratel wordt rood
  (controle-mediaan 81,4 → 80,9) en één oefenrondje verliest veel natuur (NL9803015-rondje10, 89 → 44%). De gidsscore
  telt een MTB-pad niet als slecht, dus de meetlat ziet alleen wat het kost.
- **Zacht stuk in een wandelroute 5% goedkoper (`WANDEL=0.95`, samen met MTBW 3):** oefen 72,7 → 71,6 en een fout
  meer. Afgewezen.

Besluit: de knoppen `mtb` en `wandel` staan in de code (bronnen.js, standaard 1, dus zonder effect) en de
MTB-voor/na-paren gaan naar keurstapel 4: of een MTB-pad vermijden de natuur waard is, is een oordeel en geen maat.
Vindt Oscar 'na' (zonder MTB) vaker beter, dan wordt MTB vermijden onderdeel van de meetlat en daarna van de router.

### Ronde 15: meer rondjes om uit te kiezen (onderzoek, afgewezen) en keurstapel 4

- **10 kandidaat-rondjes in plaats van 6:** op de vaste oefenset veranderen maar 4 rondjes, 1 beter, samen −26 punten
  (NL9802062-rondje20 −16: minder natuur, meer drukke weg), en 20% trager. De keuze tussen rondjes (de score van de app
  plus de knoppen van eerdere rondes) wijkt dus nog af van de meetlat; meer kandidaten maakt dat erger, niet beter.
  Niet gehouden.
- **Tochten nagezocht:** de terugval bij Van Gogh terug 1n (dag 1: 12,4 → 18,8 km, natuur 89 → 76%) komt niet van de
  router zelf. De opgeslagen lijn loopt 2 km langs zijn eigen tussenpunt (de planner schoof het tussenpunt van een
  doodlopend pad af, `zonderUitstulping`), de nieuwe lijn gaat er wel over. Of dat schuiven gebeurt, hangt van kleine
  verschillen in de eerste route af. De opgeslagen tocht blijft staan (advies 'slechter' vervangt niets).
- **Keurstapel 4** (naam `keuring-4`, 18 items): 10 voor/na-paren met en zonder MTB-ontmoediging (ronde 14, op graaf
  r6; alleen oefen en verkenner) en 8 losse routes van nieuwe plekken (verkenner r14). Regel: kiest Oscar bij de
  -r14-paren vaker de route zonder MTB ('na'), dan komt MTB vermijden in de meetlat en daarna in de router.
