#!/usr/bin/env python3
"""Welke blokken (zoom 12) hebben in het OpenStreetMap-extract van heel Nederland minstens één weg?

    pip install osmium
    python3 tools/graaf/wegtegels.py netherlands-latest.osm.pbf wegtegels.json

Voor de zeeblokken in samenvoeg.mjs: een blok buiten alle provinciegrenzen maar binnen de polygoon van het
extract (Geofabrik, netherlands.poly: territoriale wateren en een kleine marge over de landsgrens) is "zee"
(gedekt en leeg) als er in het hele NL-extract geen weg in ligt. Ligt er wel een weg in, dan is het land in
België of Duitsland, en daar moet de app terugvallen op de kaarttegels.

Een weg is elke way met een highway-tag; een veerpont (route=ferry) niet, die ligt op het water. Telt elk
knooppunt van zo'n way (een lang recht stuk zonder knooppunt in een blok van ~6 km telt niet; aanname: komt in
de praktijk niet voor zonder dat er een andere weg in dat blok ligt).
Schrijft {"zoom": 12, "osmDatum", "aantal", "tegels": [[x, y], ...]}.
"""
import json
import math
import sys

import osmium

ZOOM = 12


def main():
    pbf, uitpad = sys.argv[1:]
    n = 2 ** ZOOM
    kop = osmium.io.Reader(pbf, osmium.osm.NOTHING)
    h = kop.header()
    datum = h.get('osmosis_replication_timestamp') or h.get('timestamp') or ''
    kop.close()
    tegels = set()
    # het laatste blok als grenzen in lat/lon: de meeste knooppunten liggen in hetzelfde blok als hun voorganger
    w = e = s = no = None
    fp = (osmium.FileProcessor(pbf).with_locations()
          .with_filter(osmium.filter.EntityFilter(osmium.osm.WAY))
          .with_filter(osmium.filter.KeyFilter('highway')))
    for way in fp:
        for nd in way.nodes:
            plek = nd.location
            if not plek.valid():
                continue
            lat, lon = plek.lat, plek.lon
            if w is not None and w <= lon < e and s < lat <= no:
                continue
            x = int((lon + 180) / 360 * n)
            r = math.radians(lat)
            y = int((1 - math.log(math.tan(r) + 1 / math.cos(r)) / math.pi) / 2 * n)
            tegels.add((x, y))
            w, e = x / n * 360 - 180, (x + 1) / n * 360 - 180
            no = math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * y / n))))
            s = math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * (y + 1) / n))))
    with open(uitpad, 'w') as f:
        json.dump({'zoom': ZOOM, 'osmDatum': datum, 'aantal': len(tegels), 'tegels': sorted([x, y] for x, y in tegels)}, f, separators=(',', ':'))
    print(len(tegels), 'blokken met een weg', datum)


if __name__ == '__main__':
    main()
