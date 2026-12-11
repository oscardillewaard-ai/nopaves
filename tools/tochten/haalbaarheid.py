# Gebruik: python3 -I tools/tochten/haalbaarheid.py <nationale-parken.json van PDOK> public/data/kampeerplekken.geojson public/graaf-nl/actueel.json public/graaf-nl/<versie>/poi/campings.json
# Haalbaarheid per nationaal park: slaapplekken en stations in en rond het park.
# Gebruik: python3 -I haalbaar.py <np.json> <kampeerplekken.geojson> <actueel.json> <campings.json>
import json, sys
from shapely.geometry import shape, Point
from shapely.ops import transform
import pyproj

np_, eigen_, act_, camp_ = sys.argv[1:5]
rd = pyproj.Transformer.from_crs(4326, 28992, always_xy=True).transform
parken = json.load(open(np_))['features']
eigen = json.load(open(eigen_))['features']
act = json.load(open(act_))
osm = json.load(open(camp_))['items']
stations = [s for s in act['stations'] if s.get('trein') is not False]

def p(lon, lat):
    return transform(rd, Point(lon, lat))

eigenpts = [(f['properties']['categorie'], p(*f['geometry']['coordinates'][:2])) for f in eigen]
osmpts = [p(it[1], it[0]) for it in osm]
stpts = [(s['naam'], p(s['lon'], s['lat'])) for s in stations]

uit = []
for f in parken:
    g = transform(rd, shape(f['geometry']))
    b3 = g.buffer(3000)
    b8 = g.buffer(8000)
    minx, miny, maxx, maxy = g.bounds
    # langste as: diagonaal van het kleinste omsluitende rechthoek
    mrr = g.minimum_rotated_rectangle
    xs, ys = mrr.exterior.coords.xy
    zijden = sorted(((xs[i+1]-xs[i])**2 + (ys[i+1]-ys[i])**2) ** 0.5 for i in range(4))
    lang = zijden[-1] / 1000
    gb = sum(1 for c, q in eigenpts if b3.contains(q) and c == 'Groene Boekje')
    tv = sum(1 for c, q in eigenpts if b3.contains(q) and c != 'Groene Boekje')
    oc = sum(1 for q in osmpts if b3.contains(q))
    st = sorted(((n, g.distance(q) / 1000) for n, q in stpts if b8.contains(q)), key=lambda x: x[1])
    uit.append({
        'naam': f['properties']['naam'], 'ha': round(f['properties']['hectares']),
        'lengteKm': round(lang, 1), 'groeneBoekje3km': gb, 'trekkersveldEnz3km': tv, 'osmCampings3km': oc,
        'stations8km': [(n, round(d, 1)) for n, d in st[:4]], 'aantalStations8km': len(st),
    })
uit.sort(key=lambda r: -r['ha'])
json.dump(uit, sys.stdout, ensure_ascii=False, indent=1)
