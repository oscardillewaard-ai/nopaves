# Parkgrenzen (PDOK Nationale Parken, publiek domein) samenvoegen per tochtgebied en vereenvoudigen (±25 m).
# Gebruik: python3 -I tools/tochten/gebieden.py <np.json van PDOK> tools/tochten/gebieden-def.json > public/tochten/gebieden.json
# np.json: https://api.pdok.nl/rvo/nationale-parken/ogc/v1/collections/nationaleparken/items?f=json&limit=50
import json, sys
import numpy as np
from shapely.geometry import shape, mapping
from shapely import transform as tf
from shapely.ops import unary_union
import pyproj

naar_rd = pyproj.Transformer.from_crs(4326, 28992, always_xy=True)
naar_wgs = pyproj.Transformer.from_crs(28992, 4326, always_xy=True)
rd = lambda g: tf(g, lambda xy: np.column_stack(naar_rd.transform(xy[:, 0], xy[:, 1])))
wgs = lambda g: tf(g, lambda xy: np.column_stack(naar_wgs.transform(xy[:, 0], xy[:, 1])))

parken = {f['properties']['naam']: f for f in json.load(open(sys.argv[1]))['features']}
uit = []
for d in json.load(open(sys.argv[2])):
    g = unary_union([rd(shape(parken[n]['geometry'])) for n in d['parken']])
    g = g.buffer(30).buffer(-30).simplify(25)  # kleine gaatjes dicht, ±25 m
    delen = [p for p in (g.geoms if g.geom_type == 'MultiPolygon' else [g]) if p.area > 200_000]  # snippers < 20 ha weg
    from shapely.geometry import Polygon
    delen = [Polygon(p.exterior, [r for r in p.interiors if Polygon(r).area > 200_000]) for p in delen]  # gaten < 20 ha dicht
    w = [wgs(p) for p in delen]
    ringen = [[[[round(y, 5), round(x, 5)] for x, y in r.coords] for r in [p.exterior, *p.interiors]] for p in w]
    b = unary_union(w).bounds
    for m in d.get('meldingen', []):
        mg = rd(shape(parken[m['park']]['geometry'])).simplify(25)
        mg = [wgs(x) for x in (mg.geoms if mg.geom_type == 'MultiPolygon' else [mg])]
        m['vlakken'] = [[[[round(y, 5), round(x, 5)] for x, y in r.coords] for r in [p.exterior]] for p in mg]
    uit.append({**d, 'ha': round(sum(p.area for p in delen) / 10000), 'bbox': [round(b[1], 4), round(b[0], 4), round(b[3], 4), round(b[2], 4)], 'vlakken': ringen})
json.dump({'bron': 'PDOK Nationale Parken (publiek domein), vereenvoudigd', 'opgehaald': '2026-12-11', 'gebieden': uit}, sys.stdout, ensure_ascii=False, separators=(',', ':'))
