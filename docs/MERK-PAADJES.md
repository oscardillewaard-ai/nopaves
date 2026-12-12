# Leidraad: van Nopav.es naar Paadjes

Dit document is de leidraad voor de nieuwe naam, de thema's en het logo. Het is
gebaseerd op onderzoek (december 2026) naar namen van outdoor-apps, kleurgebruik op
kaarten, toegankelijkheid en app-iconen. Waar iets advies is en geen vaststaand feit,
staat dat erbij. Het is een richting: zie je iets dat aantoonbaar beter werkt, doe dat en
leg uit waarom.

---

## 1. Naam en merk

### De naam
- **Naam:** Paadjes
- **Woordmerk:** paadj.es (de punt in de accentkleur, een knipoog naar Nopav.es)
- **In lopende tekst:** "Paadjes" (met hoofdletter, zonder punt)
- **Waarom:** positief en beschrijvend (zegt wat de app doet, zonder ontkenning), warm
  door het verkleinwoord, kort (7 tekens, 2 lettergrepen), past bij alle modi (rondje,
  A naar B, meerdaagse tocht), en de .es-schrijfwijze maakt de overgang vanaf Nopav.es
  logisch.
- **Toon:** vriendelijk en rustig, als een wandelmaatje dat de weg weet. Geen
  ontkenningen in slogans of teksten ("geen asfalt", "niet verhard"); zeg wat er wél is:
  zandpaden, bospaden, heide, duinen, zacht onder je voeten.
  Voorbeelden van de toon: "Paadjes vindt de zandpaden", "Zo veel mogelijk onverhard",
  "Een rondje van 10 km door het bos".
- **"Verhard"/"onverhard"** blijven gewoon bruikbaar als vakwoorden in de interface
  (filters, percentages). De regel over ontkenningen geldt voor naam, slogans en
  merkteksten.

### Nog te controleren (Oscar)
- **Merk:** "Paadjes" is nog niet gecontroleerd in de merkregisters van BOIP en EUIPO.
  De bestaande wandelapp **Olifantenpaadjes** gebruikt hetzelfde woord als kernwoord: dat
  is een middelgroot risico. Onderscheid je op natuur, onverhard en meerdaagse tochten.
- **Domeinen:** paadjes.nl en paadjes.app gaven op 11 dec bij de registry (RDAP) "niet
  gevonden", wat meestal betekent dat ze vrij zijn (niet geregistreerd, wel nagekeken op
  die dag). paadj.es is niet gecontroleerd; de .es-registry heeft eigen voorwaarden.
- **Reserve-namen** als de check tegenvalt: Zandspoor of Zachtpad. Vermijden: Ommetje
  (app van de Hersenstichting), Klompenpad (geregistreerd merk), Struin, Kronkel en
  Zandpad (bezet of met een ongewenste bijklank).

---

## 2. Thema's

### Vaste regels voor ALLE thema's
Deze regels liggen buiten de thema's vast en mogen per thema niet afwijken.

1. **Verhard en onverhard altijd ook aan de lijnstijl te zien, nooit alleen aan kleur.**
   Onverhard = doorgetrokken lijn, 5–6 px. Verhard = streepjeslijn (bv. 8–6), 4–5 px.
2. **Elke routelijn heeft een rand (casing)** van 2–3 px: licht bij een donkere lijn,
   donker bij een lichte lijn, zodat de lijn op elke kaartondergrond zichtbaar blijft.
3. **Contrast:** tekst minimaal 4,5:1 (WCAG AA). Routelijnen, iconen en randen van
   knoppen minimaal 3:1 ten opzichte van wat ernaast ligt (WCAG 1.4.11).
4. **De kaart is de ondergrond, de route is de sterkste laag:** demp de kaarttegels per
   thema (bv. opacity 0,75–0,85 of een gedempte kaartstijl).
5. **Waarschuwingen altijd met icoon én tekst**, nooit alleen met rood.
6. **Geen streepjes in het logo of in decoratieve paadjes:** streepjes betekenen "verhard".
7. **Kleurenblindheid:** test elk thema met een simulator (bv. Coblis of Color Oracle).
   Blauw met oranje is het veiligste paar; vermijd limoen naast oranje.
8. **Systeeminstellingen volgen:** `prefers-color-scheme: dark` → Bos;
   `prefers-contrast: more` → Zon. De gebruiker kan dit altijd zelf overschrijven.
9. **Thema en donkere kaart apart instelbaar** ("Kaart donker: automatisch / altijd /
   nooit"). Andere apps kregen klachten toen de kaart blind de systeeminstelling volgde.
10. **Hoogtelijnen en kaartlabels moeten in elk thema leesbaar blijven**, ook in de
    donkere thema's.

### Ontwerptokens
Elk thema vult dezelfde set CSS-variabelen. Gebruik deze namen (of de bestaande namen in
tokens.css, als die al hetzelfde betekenen):

`--bg`, `--surface`, `--text`, `--text-2`, `--accent`, `--on-accent`,
`--route-unpaved`, `--route-paved`, `--route-casing`, `--warning`, `--map-filter`,
`--map-opacity`

De lijnstijl (dik, gestreept, casing) zit in de kaartcode, niet in de thema's.

### De zes thema's
De contrastwaarden zijn berekend met de WCAG-formule en kunnen ±0,1 afwijken.
Controleer ze na het bouwen met een contrastchecker, en ook tegen de echte kaarttegels.

**1. Veldboek (STANDAARD, licht).** Crème veldnotitieboek, rustig en aards. De bestaande
identiteit, past bij overdag op de telefoon en bij plannen op de pc.

| Rol | Kleur | Contrast |
|---|---|---|
| Achtergrond | #F5F0E0 | – |
| Tekst | #1C3A2A | ≈ 10,9:1 |
| Secundaire tekst | #4A5A50 | ≈ 6,4:1 |
| Accent / knop | #1F5E3A (witte tekst ≈ 7,7:1) | ≈ 6,8:1 |
| Route onverhard | #1F5E3A, doorgetrokken, witte casing | – |
| Route verhard | #D55E00, gestreept, witte casing | ≈ 3,9:1 op wit |
| Waarschuwing | #A8321E + icoon | ≈ 5,9:1 |

Let op: donkergroen op groene bostegels botst qua kleur; de casing is hier verplicht.

**2. Bos (donker, automatisch 's avonds).** De donkere variant van Veldboek.

| Rol | Kleur | Contrast |
|---|---|---|
| Achtergrond | #10201A | – |
| Tekst | #F0E8D0 | ≈ 13,8:1 |
| Accent | #C0D060 | ≈ 10:1 |
| Route onverhard | #A0E0C0 (mint), donkere casing #10201A | – |
| Route verhard | #E69F00, gestreept | ≈ 5,8:1 op donkere kaart |
| Waarschuwing | #FFA040 + icoon | ≈ 9:1 |

Let op: mint (blauwig groen), geen limoen; donkere kaartstijl met leesbare hoogtelijnen.

**3. Heide (licht, paars accent).** Augustus op de Veluwe.

| Rol | Kleur | Contrast |
|---|---|---|
| Achtergrond | #F2EEF0 | – |
| Tekst | #2A1F2E | ≈ 13,7:1 |
| Accent / knop | #5A2A6E (witte tekst ≈ 10,5:1) | ≈ 9,2:1 |
| Route onverhard | #5A2A6E, witte casing | – |
| Route verhard | #D55E00, gestreept | ≈ 3,4:1 |
| Waarschuwing | #A8321E + icoon | ≈ 5,7:1 |

Let op: paars valt goed op tegen groene en beige kaarttegels.

**4. Duin (licht, zand en zee).** Helmgras, zand en Noordzeeblauw.

| Rol | Kleur | Contrast |
|---|---|---|
| Achtergrond | #F0E8D0 | – |
| Tekst | #22333A | ≈ 10,7:1 |
| Accent | #005A8C | ≈ 6:1 |
| Route onverhard | #005A8C, witte casing | – |
| Route verhard | #D55E00, gestreept | ≈ 3,2:1 |
| Waarschuwing | #A8321E + icoon | ≈ 5,3:1 |

Let op: een blauwe route kan wegvallen tegen water op de kaart; casing en een wat
dikkere lijn zijn hier essentieel.

**5. Tent (nachtrood).** Kaartlezen in de tent zonder je nachtzicht kwijt te raken.

| Rol | Kleur | Contrast |
|---|---|---|
| Achtergrond | #000000 | – |
| Tekst | #FF5A3A | ≈ 6,8:1 |
| Route onverhard | #FF5A3A, dik | ≈ 6,8:1 |
| Route verhard | #B03A28, gestreept | ≈ 3,5:1 |
| Waarschuwing | #FFA040 + icoon (bewuste uitzondering) | ≈ 10:1 |

Let op: alles in één tint, dus het onderscheid hangt af van helderheid en streepjes.
Kaarttegels donker met een rode filter; een dimknop in de app.

**6. Zon (hoog contrast).** Voor fel zonlicht op het strand of de heide.

| Rol | Kleur | Contrast |
|---|---|---|
| Achtergrond | #FFFFFF | – |
| Tekst | #000000 | 21:1 |
| Accent / knop | #000000 met witte tekst | 21:1 |
| Route onverhard | #6A1B9A, 7–8 px, witte casing | ≈ 9,4:1 |
| Route verhard | #D55E00, gestreept, zwarte casing | ≈ 3,9:1 op wit |
| Waarschuwing | #B00020 + icoon | ≈ 7,3:1 |

Let op: tekst minimaal 16 px en gewicht 600, grotere knoppen, sterk vereenvoudigde
kaartondergrond. Ook automatisch bij `prefers-contrast: more`.

### Wisselen tussen thema's
- Standaard: Veldboek overdag, Bos als het systeem donker staat.
- Tent en Zon met een snelknop op de kaart (één tik), plus in de instellingen.
- De keuze wordt bewaard (localStorage) en geldt voor alle modi: Rondje, A naar B,
  Kamperen en alles onder Meer.

---

## 3. Logo

- **Symbool:** één kronkelend paadje als S-vorm van onder naar boven, doorgetrokken (geen
  streepjes). Hooguit één tweede vorm (zon of heuvel). Geen tekst in het app-icoon.
- **Kleuren:** crème #F5F0E0 op donkergroen #1C3A2A. Een donkere variant (groen pad op
  zwart) en een getinte variant (alleen het silhouet) voor iOS.
- **Woordmerk:** de serif van Veldboek, "paadj.es" met de punt in de accentkleur. Het
  doorgestreepte "pav" verdwijnt: dat is een ontkenning.
- **Testen:** op 16 px (favicon), 29 px en 180 px; in grijstinten; en op een homescreen
  naast andere outdoor-apps.
- **Familie met Huttenkaart:** dezelfde opbouw (één symbool op een effen vlak) en hetzelfde
  serif-woordmerk, elk met een eigen grondkleur (bv. leisteenblauw voor Huttenkaart,
  bosgroen voor Paadjes).

---

## 4. Overstappen naar de nieuwe naam

- Overal "Nopav.es"/"Nopaves" → "Paadjes" in de interface, titels, manifest (`name`,
  `short_name`), meta-tags, deelteksten, GPX-metadata, PDF-reisgids, README, CHANGELOG en
  de Nopave-router → een nieuwe naam die past (bv. Paadjes-router), met de oude
  URL-parameters als alias zodat bestaande links blijven werken.
- **Gegevens van gebruikers blijven bewaard:** localStorage-sleutels en caches met de oude
  naam worden eenmalig overgezet, niets mag verloren gaan.
- **Service worker en caches:** nieuwe namen, oude netjes opruimen, scope controleren.
- **Repo en adres:** de repo heet nu `nopaves` en de site staat op `/nopaves/`. Een
  eigen domein of een hernoemde repo is een keuze van Oscar (zie "Voor Oscar"). Tot die
  keuze blijft het adres hetzelfde; bereid een doorverwijzing voor (zoals bij de
  verhuizing vanuit Tezt) zodat gedeelde links blijven werken.
- **Aankondiging in de app,** eenmalig en positief: "Nopav.es heet nu Paadjes".
