---
name: paadjes-huisstijl
description: Huisstijl van Paadjes (zes thema's, tokens, routelijnen, toon, contrast). Gebruik bij elk nieuw of gewijzigd scherm, onderdeel, kleur, tekst of kaartlaag in public/, en vóór een PR die de interface raakt.
---
<!-- Eigen skill van Paadjes (opgezet bij de naamswissel, dec 2026). Leidraad: docs/MERK-PAADJES.md;
     keuzes en contrasttabel: docs/PAADJES.md; tokens en onderdelen: DESIGN.md. -->

# Paadjes-huisstijl

Paadjes is een veldgids voor onverharde paden: rustig, aards, de kaart is de hoofdzaak en de route het meest
opvallende op het scherm. Er zijn zes thema's, en alles wat je bouwt moet in alle zes kloppen. Deze skill
is de werkvolgorde; de regels zelf staan in CLAUDE.md ("Huisstijl Veldboek en de zes thema's") en DESIGN.md.

## Waar wat staat

| Wat | Bestand |
|---|---|
| Tokens Veldboek (licht) en Bos (donker) | `public/tokens.css` (`:root`, `[data-theme="dark"]` en de @media-terugval) |
| Tokens Heide, Duin, Tent, Zon, plus de stalen in de themakeuze | `public/themas.css` (`:root[data-thema="…"]`, `[data-staal="…"]`) |
| Kaartkleuren, routelijnen, randkeuze (`kiesRand`) | `public/kaarttokens.js` (`KAART.licht/donker/nacht/helder`, `ROUTE`) |
| Kaartstijl per variant | `public/kaartstijl.js` (`kaartStijl(variant)`) |
| Themakeuze, Kaart donker, snelknoppen | `public/thema.js`, `public/weergave.js`, inline script in de `<head>` van index.html en kamperen.html |
| Contrast meten | `node tools/ontwerp/themacontrast.mjs` (alle zes; `--streng` faalt bij een fout) |

`<html>` krijgt `data-thema` (veldboek, bos, heide, duin, tent, zon), `data-theme` (light/dark, voor de oude
tokens) en `data-kaart` (licht, donker, nacht, helder). Een themawissel stuurt het document-event `paadjes:thema`.

## Werkvolgorde bij een nieuw of gewijzigd scherm

1. **Eerst kijken wat er is.** Zoek in `styles.css` of `kamperen.css` naar een onderdeel dat hetzelfde doet
   (melding, startregel, themaknop, vlak met `--vlak-2`). Hergebruik dat; bedenk geen nieuwe vorm.
2. **Alleen tokens.** Geen losse kleur, lettertype of schaduw in css of js. Nieuwe kleur nodig? Voeg een token
   toe in `tokens.css` (licht én donker) en in **elk** thema in `themas.css`. Vergeet je er een, dan valt dat
   thema terug op Veldboek en klopt het contrast niet meer.
3. **Vorm**: kaders alleen om wat je kunt aantikken; wat je leest is een vlak (`--vlak-2`, hoek `--hoek-vlak`).
   Knoppen `--hoek`, aanraakdoel minimaal `--doel` (44 px). Schaduw alleen voor wat boven de kaart zweeft.
   Lijnpictogrammen (1,6 px) uit de `<symbol>`-set in index.html; geen emoji.
4. **Letters**: Literata voor koppen, knoppen en grote cijfers, Karla voor tekst. In Zon gaat het gewicht
   vanzelf naar 600 en de basistekst naar 17 px (`--tekst-maat`). Een vaste kleine maat (13–15 px) groeit
   daar níet mee: gebruik voor nieuwe tekst `var(--tekst-maat)` of `em`, geen vaste px onder 16.
5. **Elke toestand**: leeg, laden, fout, en lang (lange plaatsnaam, 3 regels tekst op 390 px).
6. **Kaart en route**: de route is de sterkste laag. Gebruik `routeTokens(kaartNu())` en `kiesRand(lijn, KT)`;
   nooit één vaste randkleur. Ondergrond altijd ook aan de lijnstijl te zien (onverhard dik en doorgetrokken,
   verhard gestreept, onbekend gestippeld), nooit alleen aan kleur.
7. **Waarschuwingen** altijd met pictogram én tekst, in `--waarschuwing`; nooit alleen rood.

## Controleren (verplicht, in deze volgorde)

1. `node tools/ontwerp/themacontrast.mjs` moet "alle thema's OK" geven. Nieuwe tekst/achtergrond-combinatie?
   Voeg het paar toe aan de lijst `tekst` of `vorm` in dat script, zodat het voortaan meegemeten wordt.
2. Schermafbeeldingen in **alle zes thema's**, telefoon (390 × 844) en pc. Snel: zet in Playwright
   `localStorage['paadjes.thema']` op het thema vóór het laden, of tik in Voorkeuren op de themaknop
   (`#themakeuze [data-keuze="heide"]`). Bekijk vooral Tent (alles rood op zwart: valt iets weg?) en Zon
   (zwart op wit: zijn vlakken nog van elkaar te onderscheiden?).
3. Een Playwright-test die het nieuwe scherm via de knoppen bedient (CLAUDE.md, Tests).
4. Daarna de algemene skills: `ui-review` → `ui-polish` → `accessibility-review` → bij nieuwe tekst `ux-copy`.

## Toon

Vriendelijk en rustig, als een wandelmaatje dat de weg weet. Zeg wat er wél is: zandpaden, bospad, heide,
duin. Geen ontkenning in naam, slogans of merkteksten ("geen asfalt", "Paadjes ziet niet…"); "verhard" en
"onverhard" mogen als vakwoord in filters en percentages. Knoppen zeggen wat er gebeurt ("Plan rondje",
"Thema kiezen"). In lopende tekst "Paadjes", als woordmerk "paadj.es" met de punt in `--route`.

## Niet doen

Verlopen, glas, gekleurde schaduwen, een tweede accentkleur, kaarten in kaarten, alles in een kader, crème
met terracotta, streepjes in het logo of in decoratieve paadjes (streepjes betekenen verhard), en een naam die
met `onverhard-` begint (die wist de oude Tezt-plek).
