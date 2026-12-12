# Aandeel van de proefroutes binnen een of meer parken: python3 -I tools/tochten/inpark.py <np.json> "Park A,Park B" <map met tocht-JSON>
import json, sys, glob
from shapely.geometry import shape, LineString
from shapely import transform as tf
import pyproj
rd = pyproj.Transformer.from_crs(4326, 28992, always_xy=True)
def r(g):
    import numpy as np
    return tf(g, lambda xy: np.column_stack(rd.transform(xy[:, 0], xy[:, 1])))
park = [f for f in json.load(open(sys.argv[1]))['features'] if f['properties']['naam'] in sys.argv[2].split(',')]
g = r(shape(park[0]['geometry']))
for p in park[1:]: g = g.union(r(shape(p['geometry'])))
for fn in sorted(glob.glob(sys.argv[3] + '/*.json')):
    t = json.load(open(fn)); tot = 0; ins = 0
    for d in t['dagen']:
        if not d['coords']: continue
        l = r(LineString([(c[1], c[0]) for c in d['coords']]))
        tot += l.length; ins += l.intersection(g).length
    print(t['id'], f"{tot/1000:.1f} km, in park {100*ins/tot:.0f}%")
