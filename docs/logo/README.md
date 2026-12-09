# Logo Nopav.es: drie varianten en een keuze

Opdracht C2. Elke variant heeft een woordmerk (licht en donker) en een beeldmerk dat als app-icoon werkt op
16, 32, 180 en 512 px. Alles in de kleuren van Veldboek (`public/tokens.css`); geen nieuwe kleur behalve het
korrelbruin `#7A6446` dat het huidige icoon (`tools/icons/icon.svg`) al gebruikt.

| Variant | Woordmerk | Beeldmerk | Voorbeeldvel |
| --- | --- | --- | --- |
| 1. streep | Literata 700, "pav" in `--inkt-3`, doorgestreept met een licht oplopend pad in heide | de p, doorgestreept, licht op mos | [voorbeeld-streep.png](voorbeeld-streep.png) |
| 2. korrel | Literata 700, "pav" valt uit elkaar in grind (letters gevuld met korrels, een paar eraf gerold) | een zandpad met korrel van boven, zoals op de kaart | [voorbeeld-korrel.png](voorbeeld-korrel.png) |
| 3. lus | Karla 700, de o van "no" is een rondje met een startkraal, "pav" in `--inkt-3` | het rondje groot, met korrel op de lijn en de start | [voorbeeld-lus.png](voorbeeld-lus.png) |

Bestanden: `streep/`, `korrel/`, `lus/` met `woordmerk.svg`, `woordmerk-donker.svg` en `beeldmerk.svg`.

## Keuze: variant 1, streep

1. **Het merk zegt de naam.** "no pav(é)s": de doorgestreepte bestrating is het hele idee van de app, en het
   staat al zo in de kop (`public/index.html:85`, `styles.css:741-743`). Uit de review (C0) kwam het
   doorgestreepte "pav" juist als iets wat goed is; deze variant maakt dat af in plaats van het te vervangen.
   Gebruikers die de app kennen herkennen het meteen.
2. **Het werkt klein.** Op 16 px blijven een lichte p en een roze streep over op groen; op 32 px is het een
   doorgestreepte p. De korrel- en lusvarianten worden op 16 px een kronkel of een ring zonder betekenis (zie de
   vergrote pixels rechts op de voorbeeldvellen). Het pad van variant 2 lijkt bovendien op wat veel
   wandel- en route-apps al als icoon voeren.
3. **Alleen huisstijlkleuren, en toegankelijk.** Inkt op vlak 13,8:1, "pav" (`--inkt-3`) op vlak 5,9:1, de
   heidestreep op vlak 5,8:1; donker: "pav" op bosgroen 6,2:1, streep 6,4:1. Heide en `--inkt-3` zijn even licht
   (1,0:1), dus de streep ligt in een uitsparing in de letters (een masker, doorzichtig op elke achtergrond):
   ook zonder kleurzien blijft hij los te zien. In het beeldmerk: p op mos 7,3:1, streep op mos 4,0:1, met een
   rand van mos tussen streep en letter.
4. **Geen nabootsing.** Een losse letter met een schuine streep is geen bestaand merk of verbodsbord: de streep is
   een pad met ronde einden, licht gebogen, en loopt over de bol van een Literata-p met schreef.

Waarom niet de andere twee: **korrel** is het mooist groot, maar het grindvlak wordt op 26 px (de maat in de app)
een grijze vlek en het SVG is 54 kB door de honderden stippen; het beeldmerk ligt dicht bij het huidige icoon en
bij gangbare route-iconen. **Lus** vertelt alleen "rondje", terwijl de app ook A naar B, stations en tekenen doet,
en Karla als woordmerk wijkt af van de koppen in Literata.

## Geleverde iconen (gekozen variant)

In `gekozen/`; sinds C3 ook in `public/icons/` (manifest, `index.html` en de service worker):

| Bestand | Maat | Doel |
| --- | --- | --- |
| `favicon.svg` | vector | `<link rel="icon" type="image/svg+xml">` |
| `favicon-32.png` | 32 | terugval voor browsers zonder svg-favicon |
| `favicon.ico` | 16, 32, 48 (png in ico) | oude browsers en `/favicon.ico` |
| `icon-192.png`, `icon-512.png` | 192, 512 | manifest, `"purpose": "any"` |
| `icon-maskable-192.png`, `icon-maskable-512.png`, `icon-maskable.svg` | 192, 512 | manifest, `"purpose": "maskable"`: teken op 80%, alles binnen de veilige cirkel (r = 40%) |
| `apple-touch-icon.png` | 180 | `<link rel="apple-touch-icon">`; volle achtergrond, iOS rondt zelf af |
| `woordmerk.svg`, `woordmerk-donker.svg` | vector | kop van de app, README, deelplaatjes |
| `controle-maskable.png` | | het maskable icoon onder vier maskervormen (cirkel, afgerond, druppel, vol) |

Voor C3, in het manifest naast de huidige iconen:

```json
{ "src": "icons/icon-maskable-192.png", "sizes": "192x192", "type": "image/png", "purpose": "maskable" },
{ "src": "icons/icon-maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable" }
```

en in `index.html` de favicon (nu `icon-192.png`, regel 14) vervangen door `favicon.svg` met `favicon-32.png` als
terugval. Het woordmerk in de kop kan tekst blijven (zoekbaar, schaalt mee); het SVG is voor plekken zonder de
lettertypen.

## Hoe gemaakt

- `bron/maak-logos.mjs` maakt alles opnieuw (`node docs/logo/bron/maak-logos.mjs`, Playwright nodig). De
  voorbeeldvellen zijn daarna met ImageMagick tot 256 kleuren verkleind; de iconen niet.
- **Tekst als omtrek: gelukt.** `bron/woff2.mjs` leest de variabele WOFF2-bestanden uit `public/fonts`
  (Brotli, glyf-transformatie, gvar-variaties) en geeft per letter een SVG-pad op elk gewicht; er is dus geen
  lettertype nodig om de logo's te tonen. De letterafstand (met kerning) komt uit de browser, omdat de decoder
  geen GPOS leest. `bron/test-omtrek.png` legt de paden (rood) over de browsertekst (blauw) voor Literata 400,
  650, 800 en Karla 400, 700: ze vallen samen, op de kerning na (vandaar de browsermaten).
- Niet gedaan: geen test op een echt toestel of thuisscherm; de maskervormen zijn nagebootst met CSS
  `border-radius`.
