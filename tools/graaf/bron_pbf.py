#!/usr/bin/env python3
"""Bron "pbf" voor de graaf-proef: wegen, paden, stranden, waterpunten en stations uit een
OpenStreetMap-extract (Geofabrik, .osm.pbf), bijgesneden tot een bbox, als ndjson voor bouw.mjs.

    pip install osmium
    python3 tools/graaf/bron_pbf.py zuid-holland-latest.osm.pbf uit.ndjson 4.1309 51.8358 4.6582 52.2682

Schrijft uit.ndjson (één element per regel) en uit.json (bron, datum van het extract). De tags gaan
ruw mee; bouw.mjs brengt ze terug tot wat de app uit de kaarttegels kent (osmtags.mjs).

Veerponten (route=ferry-ways) gaan mee als weg met de synthetische tag highway=ferry, als voetgangers mee
mogen (zelfde regel als kern.js alleenMetKaartje: niet foot=no/private, en niet access=no/private zonder
foot=yes/designated/permissive). Zo komen ze in de graaf (kosten: kern.js VEER_FACTOR).

Met KENMERKEN=1 (omgevingsvariabele) gaan per weg ook bicycle, mtb en mtb:scale mee, en of hij in een wandelroute
(route=hiking/foot/walking, per netwerk lwn/rwn/nwn/iwn) of een MTB-route (route=mtb) ligt: route_hiking_<netwerk>=yes
en route_mtb=yes. De kosten kijken er niet naar, maar de routes veranderen toch een beetje: de analyse in de app deelt
een route op in stukken met dezelfde tags, en meer verschillende tags geven andere stukken (gemeten bij de grensstrook,
docs/GRENSSTROOK.md). Daarom staat het standaard uit.
"""
import json
import os
import sys

import osmium

TAGS = ('highway', 'surface', 'access', 'foot', 'service', 'bridge', 'tunnel', 'layer', 'area', 'natural')
KENMERK_TAGS = ('bicycle', 'mtb', 'mtb:scale')  # alleen met KENMERKEN=1
WANDEL = ('hiking', 'foot', 'walking')  # route=... van een wandelroute
NETWERK = ('lwn', 'rwn', 'nwn', 'iwn')
VEER_TAGS = ('route', 'foot', 'access', 'bicycle', 'duration', 'seasonal', 'opening_hours')
POI = {
    ('amenity', 'drinking_water'): 'water', ('amenity', 'cafe'): 'horeca', ('amenity', 'restaurant'): 'horeca',
    ('amenity', 'fast_food'): 'horeca', ('amenity', 'pub'): 'horeca', ('amenity', 'bar'): 'horeca',
    ('amenity', 'ice_cream'): 'horeca', ('shop', 'supermarket'): 'winkel', ('shop', 'convenience'): 'winkel',
    ('shop', 'bakery'): 'winkel', ('amenity', 'toilets'): 'toilet', ('amenity', 'fuel'): 'tank',
}


def is_museum(t):
    """Een museum- of toeristenlijn (toeristisch of bewaard spoor, of een museum- of stoomtramstichting)."""
    return (t.get('usage') in ('tourism', 'heritage') or t.get('railway:preserved') == 'yes' or 'tourism' in t
            or any(w in (t.get('operator', '') + ' ' + t.get('network', '')).lower() for w in ('museum', 'smalspoor', 'stoomtrein', 'stichting')))


def is_trein(t):
    """Waarschijnlijk een treinstation (NS of een andere spoorvervoerder), geen museumlijn.

    train=yes of een NS-operator wint altijd, ook als er een metro- of RandstadRail-perron bij hoort
    (Rotterdam Blaak, Schiedam Centrum, Den Haag Laan van NOI). Metro- en RandstadRail-haltes zonder
    train=yes zijn geen trein; museumlijnen (toeristisch of bewaard) ook niet. Ook gebruikt door poi_pbf.py.
    """
    return not is_museum(t) and (t.get('train') == 'yes' or t.get('operator', '').startswith('NS') or t.get('network', '').startswith('NS'))


def veer_voor_voet(t):
    """Een veerpont waar je te voet mee mag (zelfde regel als kern.js alleenMetKaartje, omgekeerd)."""
    footok = t.get('foot') in ('yes', 'designated', 'permissive')
    return t.get('foot') not in ('no', 'private') and (footok or t.get('access') not in ('no', 'private'))


class Routes(osmium.SimpleHandler):
    """Eerste ronde: welke ways in een wandelroute (per netwerk) of een MTB-route liggen (route-relaties).

    Alleen als kenmerk in de graaf (route_hiking_<netwerk>=yes, route_mtb=yes, zoals de namen in het BRouter-profiel);
    kern.js isLaw leest route_hiking_nwn/iwn al. Een relatie in een relatie (superroute) telt via haar eigen leden.
    """

    def __init__(self):
        super().__init__()
        self.wandel = {n: set() for n in NETWERK}
        self.mtb = set()

    def relation(self, r):
        t = r.tags
        route = t.get('route')
        if route in WANDEL:
            doel = self.wandel.get(t.get('network'))
        elif route == 'mtb':
            doel = self.mtb
        else:
            return
        if doel is None:
            return
        for m in r.members:
            if m.type == 'w':
                doel.add(m.ref)

    def kenmerken(self, way_id):
        uit = {'route_hiking_' + n: 'yes' for n in NETWERK if way_id in self.wandel[n]}
        if way_id in self.mtb:
            uit['route_mtb'] = 'yes'
        return uit


class Lezer(osmium.SimpleHandler):
    def __init__(self, uit, bbox, routes=None):
        super().__init__()
        self.routes = routes
        self.uit = uit
        self.w, self.s, self.e, self.n = bbox
        self.aantal = {'way': 0, 'poi': 0, 'station': 0, 'veer': 0}

    def binnen(self, lat, lon):
        return self.s <= lat <= self.n and self.w <= lon <= self.e

    def schrijf(self, d):
        self.uit.write(json.dumps(d, ensure_ascii=False, separators=(',', ':')) + '\n')
        self.aantal[d['soort']] += 1

    def node(self, n):
        if not n.location.valid() or not self.binnen(n.location.lat, n.location.lon):
            return
        t = n.tags
        naam = t.get('name:nl') or t.get('name') or ''
        spoor = t.get('railway') in ('station', 'halt') or (t.get('public_transport') == 'station' and t.get('train') == 'yes')
        if spoor and naam:
            # Zoals de app in de kaarttegels (laag poi, railway/station en railway/halt): ook metro- en
            # RandstadRail-haltes, maar dan als 'geen trein' (de app geeft ze een straf en noemt ze
            # "misschien een tram- of metrohalte").
            self.schrijf({'soort': 'station', 'naam': naam, 'trein': bool(is_trein(t)), 'rank': 0, 'lat': n.location.lat, 'lon': n.location.lon})
            return
        for (k, v), s in POI.items():
            if t.get(k) == v:
                self.schrijf({'soort': 'poi', 'poi': s, 'naam': naam, 'lat': n.location.lat, 'lon': n.location.lon})
                return

    def way(self, w):
        t = w.tags
        veer = t.get('route') == 'ferry'  # wint van een (foutieve) highway-tag op dezelfde way
        if veer and not veer_voor_voet(t):
            return
        if not veer and 'highway' not in t and t.get('natural') != 'beach':
            return
        try:
            geom = [[round(nd.location.lat, 7), round(nd.location.lon, 7)] for nd in w.nodes]
        except osmium.InvalidLocationError:
            return
        if len(geom) < 2 or not any(self.binnen(la, lo) for la, lo in geom):
            return
        if veer:
            tags = {'highway': 'ferry', **{k: t[k] for k in VEER_TAGS if k in t}}
            self.aantal['veer'] += 1
        else:
            tags = {k: t[k] for k in TAGS if k in t}
            if self.routes:
                tags.update({k: t[k] for k in KENMERK_TAGS if k in t})
                tags.update(self.routes.kenmerken(w.id))
        self.schrijf({'soort': 'way', 'osm': w.id, 'tags': tags, 'geometry': geom})


def main():
    pbf, uitpad, *bb = sys.argv[1:]
    bbox = [float(x) for x in bb]
    kop = osmium.io.Reader(pbf, osmium.osm.osm_entity_bits.NOTHING).header()
    datum = kop.get('osmosis_replication_timestamp') or kop.get('timestamp') or ''
    with open(uitpad, 'w', encoding='utf-8') as uit:
        routes = None
        if os.environ.get('KENMERKEN') == '1':
            routes = Routes()
            routes.apply_file(pbf)  # eerst de relaties (snel: zonder knooppuntposities)
        lezer = Lezer(uit, bbox, routes)
        lezer.apply_file(pbf, locations=True, idx='flex_mem')
    with open(uitpad.rsplit('.', 1)[0] + '.json', 'w') as f:
        kop = {'bestand': pbf.split('/')[-1], 'datum': datum, 'bbox': bbox, 'aantal': lezer.aantal}
        if routes:
            kop['routeWays'] = {**{'wandel_' + n: len(v) for n, v in routes.wandel.items()}, 'mtb': len(routes.mtb)}
        json.dump(kop, f)
    print(lezer.aantal, datum)


if __name__ == '__main__':
    main()
