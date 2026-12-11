"""Packraft- en kajakonderzoek (docs/PACKRAFTEN.md): telt in een OSM-extract wat een vaargraaf nodig heeft.

Waterlijnen per soort (met lengte), vaarrecht op die lijnen (canoe, boat, access, motorboat, voorwaarden),
in- en uitstapplekken (canoe=put_in/egress, leisure=slipway), draagstukken (canoe=portage), hindernissen
(stuw, dam, sluis) en kanoroutes (route=canoe), voor heel het extract en per waterpark (kader).

Gemeten op 11 dec 2026 via een eenmalige workflow (packraft-meting, daarna verwijderd); uitkomst in
docs/packraft/vaartags-nl-20261211.json.

Gebruik: python3 -I tools/packraft/vaartags.py <extract.osm.pbf> <uit.json>
"""
import json
import sys
from collections import Counter, defaultdict

import osmium

# Ruwe kaders (zuid, west, noord, oost) rond de parken waar de tochten niets vonden, plus twee kanogebieden.
PARKEN = {
    'Biesbosch': (51.68, 4.70, 51.82, 4.95),
    'Weerribben-Wieden': (52.63, 5.90, 52.83, 6.20),
    'Alde Feanen': (53.08, 5.85, 53.17, 5.98),
    'Oosterschelde': (51.45, 3.65, 51.70, 4.20),
    'Nieuw Land': (52.35, 5.10, 52.60, 5.60),
    'Drentse Aa': (52.95, 6.55, 53.20, 6.75),
    'Dinkel (Twente)': (52.25, 6.90, 52.45, 7.05),
}
WATERSOORTEN = {'river', 'canal', 'stream', 'ditch', 'drain', 'fairway', 'tidal_channel', 'brook'}
RECHT_SLEUTELS = ['canoe', 'boat', 'access', 'motorboat', 'canoe:conditional', 'boat:conditional',
                  'access:conditional', 'seasonal', 'intermittent', 'tidal', 'CEMT', 'oneway', 'oneway:boat',
                  'oneway:canoe']
PUNT_SOORTEN = [
    ('canoe', None), ('leisure', 'slipway'), ('leisure', 'marina'), ('waterway', 'weir'),
    ('waterway', 'dam'), ('waterway', 'lock_gate'), ('lock', 'yes'), ('man_made', 'pier'),
    ('mooring', None), ('portage', None), ('whitewater', None), ('amenity', 'boat_rental'),
    ('shop', 'boat_rental'),
]


def park_van(lat, lon):
    for naam, (z, w, n, o) in PARKEN.items():
        if z <= lat <= n and w <= lon <= o:
            return naam
    return None


def punt_soort(tags):
    """'canoe=put_in' en dergelijke voor de punten die ons iets zeggen, anders None."""
    for k, v in PUNT_SOORTEN:
        if k in tags and (v is None or tags[k] == v):
            if k == 'man_made' and 'canoe' not in tags and 'boat' not in tags and 'mooring' not in tags:
                continue  # gewone steigers tellen we apart, zonder per-stuk-uitsplitsing
            return f'{k}={tags[k]}'
    return None


class Teller(osmium.SimpleHandler):
    def __init__(self):
        super().__init__()
        self.lengte = Counter()  # waterway-soort → meter
        self.aantal = Counter()
        self.recht = defaultdict(Counter)  # sleutel → waarde → meter (alleen op waterlijnen)
        self.recht_aantal = defaultdict(Counter)
        self.park_lengte = defaultdict(Counter)
        self.park_recht = defaultdict(Counter)
        self.punten = Counter()
        self.park_punten = defaultdict(Counter)
        self.steigers = Counter()
        self.routes = []
        self.portage_wegen = Counter()

    def _punt(self, tags, lat, lon):
        s = punt_soort(tags)
        if s:
            self.punten[s] += 1
            p = park_van(lat, lon)
            if p:
                self.park_punten[p][s] += 1
        if tags.get('man_made') == 'pier':
            self.steigers['man_made=pier'] += 1

    def node(self, n):
        if not n.location.valid():
            return
        self._punt(n.tags, n.location.lat, n.location.lon)

    def way(self, w):
        tags = w.tags
        try:
            lengte = osmium.geom.haversine_distance(w.nodes)
            eerste = w.nodes[0].location
            lat, lon = (eerste.lat, eerste.lon) if eerste.valid() else (None, None)
        except Exception:
            lengte, lat, lon = 0, None, None
        p = park_van(lat, lon) if lat is not None else None
        soort = tags.get('waterway')
        if soort in WATERSOORTEN:
            self.lengte[soort] += lengte
            self.aantal[soort] += 1
            if p:
                self.park_lengte[p][soort] += lengte
            for k in RECHT_SLEUTELS:
                if k in tags:
                    self.recht[k][f'{tags[k]} ({soort})'] += lengte
                    self.recht_aantal[k][tags[k]] += 1
                    if p and k in ('canoe', 'boat', 'canoe:conditional', 'boat:conditional', 'motorboat'):
                        self.park_recht[p][f'{k}={tags[k]}'] += 1
        elif 'canoe' in tags or 'portage' in tags:
            # canoe=portage op een weg: een draagstuk
            self.portage_wegen[f"{tags.get('highway', tags.get('waterway', '?'))} canoe={tags.get('canoe', '-')}"] += 1
        if lat is not None and soort not in WATERSOORTEN:
            self._punt(tags, lat, lon)

    def relation(self, r):
        if r.tags.get('route') in ('canoe', 'portage') or r.tags.get('type') == 'waterway' and 'canoe' in r.tags:
            self.routes.append({'id': r.id, 'route': r.tags.get('route'), 'naam': r.tags.get('name', ''),
                                'network': r.tags.get('network', ''), 'operator': r.tags.get('operator', ''),
                                'leden': len(r.members)})


def main():
    bron, uit = sys.argv[1], sys.argv[2]
    t = Teller()
    t.apply_file(bron, locations=True, idx='flex_mem')
    km = lambda c: {k: round(v / 1000, 1) for k, v in c.most_common()}  # noqa: E731
    res = {
        'bron': bron,
        'waterlijnen_km': km(t.lengte),
        'waterlijnen_aantal': dict(t.aantal.most_common()),
        'vaarrecht_km': {k: km(v) for k, v in t.recht.items()},
        'vaarrecht_aantal': {k: dict(v.most_common()) for k, v in t.recht_aantal.items()},
        'punten': dict(t.punten.most_common()),
        'steigers': dict(t.steigers),
        'draagstukken_op_wegen': dict(t.portage_wegen.most_common(20)),
        'kanoroutes': sorted(t.routes, key=lambda r: r['naam']),
        'parken': {p: {'waterlijnen_km': km(t.park_lengte[p]), 'vaarrecht': dict(t.park_recht[p]),
                       'punten': dict(t.park_punten[p])} for p in PARKEN},
    }
    with open(uit, 'w') as f:
        json.dump(res, f, ensure_ascii=False, indent=1)
    print(json.dumps({k: v for k, v in res.items() if k != 'kanoroutes'}, ensure_ascii=False, indent=1))
    print(f"kanoroutes: {len(res['kanoroutes'])}")
    for r in res['kanoroutes'][:80]:
        print(' ', r)


if __name__ == '__main__':
    main()
