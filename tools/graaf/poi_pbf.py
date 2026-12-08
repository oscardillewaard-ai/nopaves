#!/usr/bin/env python3
"""POI-lagen voor de (kampeer)planner uit het OpenStreetMap-extract van heel Nederland, in dezelfde wekelijkse
build als de graaf (.github/workflows/graaf-nl.yml, knip-job). Kleine aparte bestanden naast de blokken:

    stations      treinstations: railway=station/halt, of public_transport=station met train=yes; zonder
                  metro, tram en museumlijnen (dezelfde regel als de graaf: bron_pbf.py is_trein)
    campings      tourism=camp_site (nodes, ways en relaties: middelpunt)
    drinkwater    amenity=drinking_water en water_point, fontein of kraan met drinking_water=yes
    supermarkten  shop=supermarket
    veerponten    route=ferry (ways), lijn vereenvoudigd; ook ponten zonder voetgangers (veld foot)
    parkeren      amenity=parking (nodes en vlakken: middelpunt), zonder private/customers en parkeren langs de straat
    afsluitingen  wegen en paden met access:conditional, foot:conditional of seasonal (lijn vereenvoudigd)

    pip install osmium
    python3 tools/graaf/poi_pbf.py netherlands-latest.osm.pbf uit/poi --versie nl20261208-r1 [--bron URL] [--md stats.md]
    osmium tags-filter -o poi.osm.pbf netherlands-latest.osm.pbf $(python3 tools/graaf/poi_pbf.py --filter)

Het voorfilter (osmium tags-filter, met --filter) is optioneel: het geeft dezelfde uitkomst, maar dit script
hoeft dan niet alle knooppunten van Nederland in het geheugen te houden.

Formaat van uit/poi/<laag>.json (compact, één item per regel):
    {"laag", "versie", "bron", "osmDatum", "velden": ["lat", "lon", "osm", ...], "aantal", "items": [[...], ...]}
lat/lon op 5 decimalen (~1 m; bij een vlak het middelpunt, bij een lijn het punt halverwege); osm is
"<type>/<id>" (achter https://www.openstreetmap.org/ te plakken); een ontbrekende tag is null; een lijn (veld
"lijn") is [[lat, lon], ...], vereenvoudigd met Douglas-Peucker. Is een laag na gzip groter dan --deel-drempel
(1,5 MB), dan komt hij in tegels op zoom 10: <laag>.json is dan een index met "indeling": {"soort": "tegels",
"zoom": 10, "tegels": [{"x", "y", "bestand", "aantal"}]} en de items staan in <laag>/z10_<x>_<y>.json (zelfde
kop, plus "tegel": [10, x, y]).

uit/poi/stats.json: per laag het aantal, de verdeling over node/way/relation, wat is overgeslagen (en waarom)
en per veld hoe vaak het gevuld is: de basis voor "hoe compleet is OpenStreetMap hier".
"""
import gzip
import importlib.util
import json
import math
import os
import sys

import osmium

HIER = os.path.dirname(os.path.abspath(__file__))
# zelfde treinregel als de graaf; via het pad, want python3 -I zet de map van het script niet in sys.path
_spec = importlib.util.spec_from_file_location('bron_pbf', os.path.join(HIER, 'bron_pbf.py'))
bron_pbf = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(bron_pbf)

LAGEN = {
    'stations': ['naam', 'soort'],
    'campings': ['naam', 'website', 'telefoon', 'tents', 'opening_hours', 'dog', 'fee', 'backcountry', 'group_only', 'access'],
    'drinkwater': ['soort', 'naam', 'opening_hours', 'seasonal', 'access'],
    'supermarkten': ['naam', 'opening_hours'],
    'veerponten': ['naam', 'opening_hours', 'seasonal', 'duration', 'foot', 'bicycle', 'operator', 'lijn'],
    'parkeren': ['naam', 'parking', 'access', 'fee', 'capacity'],
    'afsluitingen': ['naam', 'highway', 'access', 'foot', 'access:conditional', 'foot:conditional', 'seasonal', 'lijn'],
}
# osmium tags-filter: een ruime voorselectie (de echte keuze staat in kies())
VOORFILTER = ['nwr/railway=station,halt', 'nwr/public_transport=station', 'nwr/tourism=camp_site',
              'nwr/amenity=drinking_water,water_point,fountain,parking', 'nwr/man_made=water_tap', 'nwr/shop=supermarket',
              'w/route=ferry', 'w/access:conditional', 'w/foot:conditional', 'w/seasonal']
SLEUTELS = ('railway', 'public_transport', 'tourism', 'amenity', 'man_made', 'shop', 'route',
            'access:conditional', 'foot:conditional', 'seasonal')
NIET_TREIN = ('subway', 'light_rail', 'monorail', 'funicular', 'tram')
GEEN_PAD = ('motorway', 'motorway_link', 'trunk', 'trunk_link', 'construction', 'proposed', 'abandoned', 'razed', 'raceway', 'bus_guideway')
LANGS_STRAAT = ('street_side', 'lane', 'on_kerb', 'half_on_kerb')
TOLERANTIE_M = {'veerponten': 10, 'afsluitingen': 5}
DEEL_ZOOM = 10
DEEL_DREMPEL = 1_500_000  # bytes na gzip
TYPE = {'n': 'node', 'w': 'way', 'r': 'relation'}


def naam_van(t):
    return t.get('name:nl') or t.get('name')


def kies(t, soort):
    """De lagen waar dit object kandidaat voor is (soort: 'n', 'w' of 'r')."""
    uit = []
    if t.get('railway') in ('station', 'halt') or (t.get('public_transport') == 'station' and t.get('train') == 'yes'):
        uit.append('stations')
    if t.get('tourism') == 'camp_site':
        uit.append('campings')
    a = t.get('amenity')
    if a in ('drinking_water', 'water_point') or (t.get('drinking_water') == 'yes' and (a == 'fountain' or t.get('man_made') == 'water_tap')):
        uit.append('drinkwater')
    if t.get('shop') == 'supermarket':
        uit.append('supermarkten')
    if soort == 'w' and t.get('route') == 'ferry':
        uit.append('veerponten')
    if a == 'parking':
        uit.append('parkeren')
    if soort == 'w' and 'highway' in t and (t.get('access:conditional') or t.get('foot:conditional') or t.get('seasonal', 'no') != 'no'):
        uit.append('afsluitingen')
    return uit


def velden_van(laag, t):
    """De velden van een item (dict), of een tekst met de reden om het over te slaan."""
    g = t.get
    if laag == 'stations':
        if bron_pbf.is_museum(t):
            return 'museum- of toeristenlijn'
        metro = g('station') in NIET_TREIN or any(g(k) == 'yes' for k in ('subway', 'light_rail', 'tram', 'monorail'))
        if not bron_pbf.is_trein(t) or (g('station') in NIET_TREIN and g('train') != 'yes'):
            return 'metro, tram of lightrail' if metro else 'geen train=yes of NS-vervoerder'
        return {'naam': naam_van(t), 'soort': g('railway') if g('railway') in ('station', 'halt') else 'station'}
    if laag == 'campings':
        return {'naam': naam_van(t), 'website': g('website') or g('contact:website') or g('url'), 'telefoon': g('phone') or g('contact:phone'),
                **{k: g(k) for k in ('tents', 'opening_hours', 'dog', 'fee', 'backcountry', 'group_only', 'access')}}
    if laag == 'drinkwater':
        if g('access') in ('private', 'no'):
            return 'access=' + g('access')
        if g('drinking_water') == 'no':
            return 'drinking_water=no'
        soort = g('amenity') if g('amenity') in ('drinking_water', 'water_point', 'fountain') else 'water_tap'
        return {'soort': soort, 'naam': naam_van(t), 'opening_hours': g('opening_hours'), 'seasonal': g('seasonal'), 'access': g('access')}
    if laag == 'supermarkten':
        return {'naam': naam_van(t) or g('brand'), 'opening_hours': g('opening_hours')}
    if laag == 'veerponten':
        return {'naam': naam_van(t), **{k: g(k) for k in ('opening_hours', 'seasonal', 'duration', 'foot', 'bicycle', 'operator')}}
    if laag == 'parkeren':
        if g('access') in ('private', 'no', 'customers', 'delivery'):
            return 'access=' + g('access')
        if g('parking') in LANGS_STRAAT:
            return 'langs de straat (parking=street_side, lane, on_kerb)'
        if g('parking') in ('garage_boxes', 'carports'):
            return 'garageboxen of carports'
        return {'naam': naam_van(t), **{k: g(k) for k in ('parking', 'access', 'fee', 'capacity')}}
    if laag == 'afsluitingen':
        if g('highway') in GEEN_PAD:
            return 'snelweg, in aanleg of opgeheven'
        return {'naam': naam_van(t), **{k: g(k) for k in ('highway', 'access', 'foot', 'access:conditional', 'foot:conditional', 'seasonal')}}
    raise ValueError(laag)


# ---------- meetkunde (lat/lon; lokaal plat genoeg voor middelpunten en vereenvoudigen) ----------
def naar_m(punten):
    lat0 = math.radians(sum(p[0] for p in punten) / len(punten))
    return [(p[1] * 111320 * math.cos(lat0), p[0] * 110540) for p in punten]


def vereenvoudig(punten, tolerantie):
    """Douglas-Peucker (tolerantie in meters) op [[lat, lon], ...]; begin en eind blijven."""
    if len(punten) < 3:
        return punten
    xy = naar_m(punten)
    houd = [False] * len(punten)
    houd[0] = houd[-1] = True
    stapel = [(0, len(punten) - 1)]
    while stapel:
        a, b = stapel.pop()
        (ax, ay), (bx, by) = xy[a], xy[b]
        dx, dy = bx - ax, by - ay
        lengte2 = dx * dx + dy * dy
        verst, vi = -1.0, -1
        for i in range(a + 1, b):
            px, py = xy[i]
            if lengte2 == 0:
                d = math.hypot(px - ax, py - ay)
            else:
                f = max(0.0, min(1.0, ((px - ax) * dx + (py - ay) * dy) / lengte2))
                d = math.hypot(px - (ax + f * dx), py - (ay + f * dy))
            if d > verst:
                verst, vi = d, i
        if verst > tolerantie:
            houd[vi] = True
            stapel += [(a, vi), (vi, b)]
    return [p for p, h in zip(punten, houd) if h]


def halverwege(punten):
    """Het punt halverwege een lijn (langs de lijn gemeten)."""
    xy = naar_m(punten)
    stukken = [math.hypot(xy[i][0] - xy[i - 1][0], xy[i][1] - xy[i - 1][1]) for i in range(1, len(xy))]
    rest = sum(stukken) / 2
    for i, l in enumerate(stukken):
        if rest <= l and l > 0:
            f = rest / l
            return [punten[i][0] + f * (punten[i + 1][0] - punten[i][0]), punten[i][1] + f * (punten[i + 1][1] - punten[i][1])]
        rest -= l
    return punten[len(punten) // 2]


def oppervlak_en_zwaartepunt(ring):
    """Oppervlak (m², zonder teken) en zwaartepunt [lat, lon] van een gesloten ring, of (0, None)."""
    xy = naar_m(ring)
    a = cx = cy = 0.0
    for i in range(len(xy) - 1):
        (x0, y0), (x1, y1) = xy[i], xy[i + 1]
        k = x0 * y1 - x1 * y0
        a += k
        cx += (x0 + x1) * k
        cy += (y0 + y1) * k
    if abs(a) < 1e-6:
        return 0.0, None
    cx, cy = cx / (3 * a), cy / (3 * a)
    lat0 = math.radians(sum(p[0] for p in ring) / len(ring))
    return abs(a) / 2, [cy / 110540, cx / (111320 * math.cos(lat0))]


def gemiddelde(punten):
    return [sum(p[0] for p in punten) / len(punten), sum(p[1] for p in punten) / len(punten)]


def middelpunt_way(punten):
    if len(punten) >= 4 and punten[0] == punten[-1]:
        _, z = oppervlak_en_zwaartepunt(punten)
        if z:
            return z
    return gemiddelde(punten)


def middelpunt_relatie(lijnen):
    """lijnen: [(rol, [[lat, lon], ...])] van de leden die ways zijn. Gesloten buitenringen: zwaartepunt naar
    oppervlak; anders (ringen in stukken) het midden van de omhullende rechthoek van de buitenleden."""
    buiten = [p for rol, p in lijnen if rol != 'inner' and p] or [p for _, p in lijnen if p]
    if not buiten:
        return None
    if all(len(p) >= 4 and p[0] == p[-1] for p in buiten):
        delen = [oppervlak_en_zwaartepunt(p) for p in buiten]
        totaal = sum(a for a, z in delen if z)
        if totaal > 0:
            return [sum(a * z[0] for a, z in delen if z) / totaal, sum(a * z[1] for a, z in delen if z) / totaal]
    alle = [q for p in buiten for q in p]
    return [(min(q[0] for q in alle) + max(q[0] for q in alle)) / 2, (min(q[1] for q in alle) + max(q[1] for q in alle)) / 2]


def tegel(lat, lon, zoom):
    """Tegel (x, y) zoals public/osmtegels.js tegelXY."""
    n = 2 ** zoom
    r = math.radians(lat)
    return int((lon + 180) / 360 * n), int((1 - math.log(math.tan(r) + 1 / math.cos(r)) / math.pi) / 2 * n)


def rond(v):
    return round(v, 5)


# ---------- lezen ----------
def lees(pbf):
    """Twee rondes over het extract. (1) Alles met een van de gezochte sleutels, met coördinaten: nodes, ways
    (met de plek van hun knooppunten) en relaties (met hun leden). (2) De ways die lid zijn van een gevonden
    relatie (vaak zonder eigen tags), voor het middelpunt. Geeft {laag: [(type, id, tags, geometrie)]}."""
    vondsten = {laag: [] for laag in LAGEN}
    relaties = []
    fp = osmium.FileProcessor(pbf).with_locations().with_filter(osmium.filter.KeyFilter(*SLEUTELS))
    for o in fp:
        soort = o.type_str()
        t = dict(o.tags)
        lagen = kies(t, soort)
        if not lagen:
            continue
        if soort == 'n':
            if not o.location.valid():
                continue
            geom = ('punt', [o.location.lat, o.location.lon])
        elif soort == 'w':
            punten = [[nd.location.lat, nd.location.lon] for nd in o.nodes if nd.location.valid()]
            if len(punten) < 2:
                continue
            geom = ('lijn', punten)
        else:
            relaties.append((o.id, t, lagen, [(m.type, m.ref, m.role) for m in o.members]))
            continue
        for laag in lagen:
            vondsten[laag].append((soort, o.id, t, geom))
    # (2) leden van relaties
    opslag = fp.node_location_storage
    nodig = {ref for _, _, _, leden in relaties for typ, ref, _ in leden if typ == 'w'}
    lijnen = {}
    if nodig:
        for w in osmium.FileProcessor(pbf, osmium.osm.WAY).with_filter(osmium.filter.IdFilter(nodig)):
            punten = []
            for nd in w.nodes:
                try:
                    plek = opslag.get(nd.ref)
                except KeyError:
                    continue
                if plek.valid():
                    punten.append([plek.lat, plek.lon])
            lijnen[w.id] = punten
    for rid, t, lagen, leden in relaties:
        z = middelpunt_relatie([(rol, lijnen.get(ref)) for typ, ref, rol in leden if typ == 'w'])
        if z is None:  # alleen nodes als lid
            punten = []
            for typ, ref, _ in leden:
                if typ != 'n':
                    continue
                try:
                    plek = opslag.get(ref)
                except KeyError:
                    continue
                if plek.valid():
                    punten.append([plek.lat, plek.lon])
            z = gemiddelde(punten) if punten else None
        if z is None:
            continue
        for laag in lagen:
            if laag not in ('veerponten', 'afsluitingen'):  # die gaan alleen over ways
                vondsten[laag].append(('r', rid, t, ('punt', z)))
    return vondsten


def maak_items(laag, vondsten):
    """Items (rijen volgens LAGEN) en wat er is overgeslagen."""
    items = []
    overgeslagen = {}
    for soort, oid, t, (vorm, geom) in vondsten:
        v = velden_van(laag, t)
        if isinstance(v, str):
            overgeslagen[v] = overgeslagen.get(v, 0) + 1
            continue
        if 'lijn' in LAGEN[laag]:
            lijn = []
            for p in vereenvoudig(geom, TOLERANTIE_M[laag]):
                q = [rond(p[0]), rond(p[1])]
                if not lijn or lijn[-1] != q:
                    lijn.append(q)
            v['lijn'] = lijn
            punt = halverwege(geom)
        else:
            punt = geom if vorm == 'punt' else middelpunt_way(geom)
        items.append([rond(punt[0]), rond(punt[1]), TYPE[soort] + '/' + str(oid)] + [v[k] for k in LAGEN[laag]])
    if laag == 'stations':
        items, dubbel = ontdubbel_stations(items)
        if dubbel:
            overgeslagen['dubbel (zelfde naam binnen 300 m)'] = dubbel
    items.sort(key=lambda i: (i[0], i[1], i[2]))
    return items, overgeslagen


def ontdubbel_stations(items, binnen=300):
    """Zelfde naam binnen 300 m (bv. een stationsnode en een stationsvlak): één houden, liefst de node."""
    voorkeur = {'node': 0, 'way': 1, 'relation': 2}
    items = sorted(items, key=lambda i: (voorkeur[i[2].split('/')[0]], i[2]))
    gehouden = []
    for i in items:
        if i[3] and any(j[3] == i[3] and math.hypot((i[0] - j[0]) * 110540, (i[1] - j[1]) * 111320 * math.cos(math.radians(i[0]))) < binnen for j in gehouden):
            continue
        gehouden.append(i)
    return gehouden, len(items) - len(gehouden)


# ---------- schrijven ----------
def laag_json(kop, items):
    k = json.dumps(kop, ensure_ascii=False, separators=(',', ':'))
    regels = ',\n'.join(json.dumps(i, ensure_ascii=False, separators=(',', ':')) for i in items)
    return (k[:-1] + ',"items":[\n' + regels + '\n]}\n').encode('utf-8')


def gz_grootte(data):
    return len(gzip.compress(data, 9, mtime=0))


def schrijf_laag(uitmap, laag, kop, items, drempel):
    """Schrijf <laag>.json (of een index met tegels); geeft {bytes, gz, tegels}."""
    data = laag_json(kop, items)
    gz = gz_grootte(data)
    if gz <= drempel:
        with open(os.path.join(uitmap, laag + '.json'), 'wb') as f:
            f.write(data)
        return {'bytes': len(data), 'gz': gz, 'tegels': 0}
    per_tegel = {}
    for i in items:
        per_tegel.setdefault(tegel(i[0], i[1], DEEL_ZOOM), []).append(i)
    os.makedirs(os.path.join(uitmap, laag), exist_ok=True)
    lijst = []
    totaal = {'bytes': 0, 'gz': 0}
    for (x, y) in sorted(per_tegel):
        deel = per_tegel[(x, y)]
        bestand = f'{laag}/z{DEEL_ZOOM}_{x}_{y}.json'
        d = laag_json({**kop, 'aantal': len(deel), 'tegel': [DEEL_ZOOM, x, y]}, deel)
        with open(os.path.join(uitmap, bestand), 'wb') as f:
            f.write(d)
        totaal['bytes'] += len(d)
        totaal['gz'] += gz_grootte(d)
        lijst.append({'x': x, 'y': y, 'bestand': bestand, 'aantal': len(deel)})
    index = {**kop, 'indeling': {'soort': 'tegels', 'zoom': DEEL_ZOOM, 'tegels': lijst}}
    with open(os.path.join(uitmap, laag + '.json'), 'w', encoding='utf-8') as f:
        json.dump(index, f, ensure_ascii=False, separators=(',', ':'))
    return {**totaal, 'tegels': len(lijst)}


def statistiek(laag, items, vondsten, overgeslagen, grootte):
    n = len(items)
    typen = {}
    for i in items:
        typ = i[2].split('/')[0]
        typen[typ] = typen.get(typ, 0) + 1
    gevuld = {}
    for j, veld in enumerate(LAGEN[laag]):
        if veld == 'lijn':
            continue
        k = sum(1 for i in items if i[3 + j] not in (None, ''))
        gevuld[veld] = {'aantal': k, 'aandeel': round(k / n, 3) if n else 0}
    return {'aantal': n, 'kandidaten': len(vondsten), 'typen': typen, 'overgeslagen': overgeslagen, 'gevuld': gevuld, **grootte}


def markdown(stats):
    r = [f"# POI-lagen ({stats['versie']}, OSM {stats['osmDatum'] or 'datum onbekend'})", '',
         '| Laag | aantal | node/way/relatie | gzip kB | tegels | gevuld | overgeslagen |', '|---|---:|---|---:|---:|---|---|']
    for laag, s in stats['lagen'].items():
        t = s['typen']
        gevuld = ', '.join(f"{v} {round(100 * g['aandeel'])}%" for v, g in s['gevuld'].items() if v != 'soort')
        weg = ', '.join(f'{k}: {v}' for k, v in s['overgeslagen'].items())
        r.append(f"| {laag} | {s['aantal']} | {t.get('node', 0)}/{t.get('way', 0)}/{t.get('relation', 0)} | {s['gz'] / 1000:.0f} | {s['tegels'] or ''} | {gevuld} | {weg} |")
    return '\n'.join(r) + '\n'


def main():
    args = sys.argv[1:]
    if args == ['--filter']:
        print(' '.join(VOORFILTER))
        return

    def optie(naam, std=None):
        if naam in args:
            i = args.index(naam)
            waarde = args[i + 1]
            del args[i:i + 2]
            return waarde
        return std

    versie = optie('--versie', '')
    bron = optie('--bron')
    md = optie('--md')
    drempel = int(optie('--deel-drempel', DEEL_DREMPEL))
    pbf, uitmap = args
    kop = osmium.io.Reader(pbf, osmium.osm.NOTHING)
    h = kop.header()
    datum = h.get('osmosis_replication_timestamp') or h.get('timestamp') or ''
    kop.close()
    os.makedirs(uitmap, exist_ok=True)
    vondsten = lees(pbf)
    stats = {'versie': versie, 'bron': bron or os.path.basename(pbf), 'osmDatum': datum, 'lagen': {}}
    for laag, velden in LAGEN.items():
        items, overgeslagen = maak_items(laag, vondsten[laag])
        laagkop = {'laag': laag, 'versie': versie, 'bron': stats['bron'], 'osmDatum': datum, 'velden': ['lat', 'lon', 'osm'] + velden, 'aantal': len(items)}
        grootte = schrijf_laag(uitmap, laag, laagkop, items, drempel)
        stats['lagen'][laag] = statistiek(laag, items, vondsten[laag], overgeslagen, grootte)
    with open(os.path.join(uitmap, 'stats.json'), 'w', encoding='utf-8') as f:
        json.dump(stats, f, ensure_ascii=False, indent=1)
    if md:
        with open(md, 'w', encoding='utf-8') as f:
            f.write(markdown(stats))
    print(json.dumps({laag: {'aantal': s['aantal'], 'gz': s['gz'], 'tegels': s['tegels']} for laag, s in stats['lagen'].items()}))


if __name__ == '__main__':
    main()
