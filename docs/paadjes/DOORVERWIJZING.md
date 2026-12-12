# Paadjes: een nieuw adres (voorbereid, niets omgezet)

Tot Oscar kiest, blijft Paadjes op https://oscardillewaard-ai.github.io/nopaves/. Dit bestand zegt wat er bij
elke keuze gebeurt, en wat er al klaarstaat. Er is niets omgezet: geen CNAME, geen hernoemde repo.

## Het belangrijkste om te weten

**Je opslag hoort bij het adres.** Bewaarde routes, instellingen, je tocht en de lokale teller staan in de
browser onder de *origin*: `https://oscardillewaard-ai.github.io`. Het pad (`/nopaves/`) hoort daar niet bij.

- Blijft de origin gelijk (optie A: repo hernoemen), dan gaat alles vanzelf mee. Niemand verliest iets.
- Verandert de origin (optie B: een eigen domein), dan ziet de nieuwe plek die opslag **niet**. Zonder extra
  stap begint iedereen daar leeg. Dat botst met "niets mag verloren gaan" uit de leidraad, dus optie B heeft
  een overdracht nodig (zie onder).

Dit is gecontroleerd aan hoe browsers opslag scheiden (same-origin policy). Niet gecontroleerd: hoe GitHub
Pages zich precies gedraagt bij een hernoemde repo of een eigen domein op dít account; dat staat hieronder
als aanname waar het speelt.

## Optie A: repo hernoemen naar `paadjes` (zelfde origin)

Nieuw adres: https://oscardillewaard-ai.github.io/paadjes/

1. Oscar: Settings → General → Repository name → `paadjes` → Rename.
2. Aanname: GitHub stuurt de repo zelf door (git, issues), maar **niet** de Pages-site; `/nopaves/` geeft dan
   een 404. Daarom een tweede, kleine repo `nopaves` met alleen een Pages-site uit
   `docs/paadjes/doorverwijzing/` (`index.html` plus `sw.js`, kopiëren naar de root van die site).
3. Die pagina doet wat de doorverwijzing vanuit Tezt deed (docs/VERHUIZING.md, stap E): querystring en hash
   blijven (gedeelde routes en `?router=nopave` werken), de oude service worker op `/nopaves/` meldt zich af,
   en alleen `nopaves-app-*` gaat weg. Opslag en datacache blijven staan.
4. In de app hoeft niets: alle paden zijn relatief. Wel aanpassen: `tools/serve.py` (pad `/paadjes/`),
   `basis` in de tests, de links in README en CLAUDE.md, en `canonical` in de doorverwijzing controleren.

Risico: klein. Wie een oude link opent, komt via één extra sprong op de goede plek en houdt alles.

## Optie B: een eigen domein (paadjes.nl, paadjes.app of paadj.es)

Nieuw adres: bijvoorbeeld https://paadj.es/ (de app staat dan in de root; werkt, want alle paden zijn relatief).

1. Oscar: het domein kopen, DNS naar GitHub Pages (A-records en `www` als CNAME, zie de GitHub-docs), en in
   Settings → Pages het domein invullen plus "Enforce HTTPS".
2. Aanname: met een eigen domein op deze repo stuurt GitHub `github.io/nopaves/` met een 301 door. Dan draait er
   op de oude plek geen JavaScript meer, en kan de opslag niet mee. **Doe dit dus niet op deze repo.** Zet het
   domein op een nieuwe repo (of een tweede Pages-workflow) en laat `/nopaves/` een overdrachtspagina worden.
3. Overdracht (nog te bouwen, ongeveer een halve dag): de pagina op `/nopaves/` pakt de `paadjes.*`-sleutels in
   en stuurt ze in de **hash** mee naar het nieuwe domein (de hash gaat nooit naar een server). `overstap.js` op
   het nieuwe domein leest ze één keer, zet alleen lege sleutels, en haalt de hash weg. Offline tochten
   (Cache API) gaan niet mee; die zet je op de nieuwe plek opnieuw klaar. Zonder JavaScript: een gewone link.
4. Nadeel: twee origins naast elkaar, een eenmalige sprong met je data in de adresbalk, en de overdracht moet
   bestand zijn tegen een kwaadwillende link (alleen lege sleutels vullen, alleen bekende namen, maximale
   grootte). Dat is te doen, maar het is meer werk en meer risico dan optie A.

## Advies

Eerst de merkcheck (BOIP/EUIPO), dan de domeinkeuze. Wil je nu al een nieuw adres: optie A, want daarmee gaat
gegarandeerd niemands opslag verloren. Een eigen domein kan later alsnog, met de overdracht uit optie B.

## Wat er al klaarstaat

- `docs/paadjes/doorverwijzing/index.html` en `sw.js`: de doorverwijzing voor optie A (niet online).
- In de app: nieuwe cachenamen (`paadjes-app-v1`, `paadjes-tochten`), opslag onder `paadjes.*`, en de oude
  router-namen als alias. Dat werkt op elk adres.
