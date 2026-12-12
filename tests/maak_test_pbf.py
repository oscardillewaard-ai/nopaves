#!/usr/bin/env python3
"""Een klein OpenStreetMap-extract (.osm.pbf) voor tests/test_pbf.mjs: van elke POI-laag een paar gevallen
(ook wat eruit moet), twee veerponten en een paar paden met een tijdelijke afsluiting.

    python3 tests/maak_test_pbf.py <uit.osm.pbf>

Ligging (rond Delft, binnen de bbox van tools/graaf/regio.json):
- twee oevers: pad West (lon 4,300) en pad Oost (lon 4,303), elk van lat 52,000 tot 52,050, met in het noorden
  een fietsbrug (asfalt). Pont 103 (foot=yes) bij lat 52,010, pont 104 (foot=no) bij lat 52,030.
- een track bij lon 4,40 (ander blok op zoom 12): de "weg in het buitenland" voor de zeeblokken.
"""
import sys

import osmium
from osmium.osm.mutable import Node, Relation, Way

knopen = {}
ways = []
relaties = []


def knoop(nid, lat, lon, **tags):
    knopen[nid] = Node(id=nid, location=(lon, lat), tags=tags)


def way(wid, nodes, **tags):
    ways.append(Way(id=wid, nodes=nodes, tags=tags))


def vierkant(eerste, lat, lon, d=0.001):
    """Vier knopen (eerste..eerste+3) om (lat, lon); geeft de gesloten ring."""
    for i, (a, b) in enumerate([(0, 0), (0, d), (d, d), (d, 0)]):
        knoop(eerste + i, lat + a, lon + b)
    return [eerste, eerste + 1, eerste + 2, eerste + 3, eerste]


t = lambda **k: {k2.replace('__', ':'): v for k2, v in k.items()}  # noqa: E731  access__conditional -> access:conditional

# ---------- oevers, brug en ponten ----------
for i, lat in enumerate([52.000, 52.010, 52.020, 52.030, 52.050]):
    knoop(1 + i, lat, 4.300)
    knoop(11 + i, lat, 4.303)
knoop(21, 52.010, 4.3015)
way(100, [1, 2, 3, 4, 5], highway='path', surface='sand')
way(101, [11, 12, 13, 14, 15], highway='path', surface='sand')
way(102, [5, 15], highway='cycleway', surface='asphalt')
way(103, [2, 21, 12], route='ferry', foot='yes', bicycle='yes', name='Pont Test', duration='00:05',
    opening_hours='Mo-Su 07:00-19:00', seasonal='no', operator='Veer BV')
way(104, [4, 14], route='ferry', foot='no', name='Autopont')
# ---------- tijdelijke afsluitingen ----------
for i in range(10):
    knoop(31 + i, 52.040 + 0.001 * i, 4.296)
way(105, [31, 32, 33], highway='path', **t(access__conditional='no @ (Mar 15-Jul 15)'))
way(106, [34, 35], highway='footway', **t(foot__conditional='no @ (sunset-sunrise)'))
way(107, [36, 37], highway='path', seasonal='summer')
way(108, [38, 39], highway='motorway', **t(access__conditional='no @ (Mo-Fr 07:00-09:00)'))
way(110, [39, 40], highway='path', seasonal='no')  # geen afsluiting
# ---------- weg in een ander blok ----------
knoop(41, 52.000, 4.400)
knoop(42, 52.002, 4.401)
way(109, [41, 42], highway='track')

# ---------- stations ----------
knoop(201, 52.0067, 4.3565, railway='station', public_transport='station', train='yes', name='Delft', operator='NS')
knoop(202, 51.9900, 4.3640, railway='halt', train='yes', name='Delft Campus', operator='NS')
knoop(203, 52.0500, 4.3500, railway='station', name='Stoomtrein Halte', train='yes', **t(railway__preserved='yes'))
knoop(204, 52.0600, 4.3500, railway='station', station='subway', name='Metro X')
knoop(205, 52.0400, 4.3200, public_transport='station', train='yes', name='Rijswijk')
knoop(206, 52.0450, 4.3300, railway='halt', usage='tourism', name='Toeristenhalte', train='yes')
ring = vierkant(261, 52.0066, 4.3560, 0.0008)  # stationsvlak naast node 201: dubbel
way(120, ring, railway='station', public_transport='station', train='yes', name='Delft')

# ---------- campings ----------
knoop(210, 52.0200, 4.3300, tourism='camp_site', name='Camping Node', website='https://node.example', phone='+31 15 0000000',
      tents='yes', dog='yes', fee='yes')
ring = vierkant(211, 52.0300, 4.3400, 0.002)
way(96574676, ring, tourism='camp_site', name='De Hondsrug', opening_hours='Apr-Oct', backcountry='yes',
    **t(contact__website='https://hondsrug.example', contact__phone='+31 50 0000000'))
buiten = vierkant(215, 52.0100, 4.3400, 0.004)
binnen = vierkant(271, 52.0110, 4.3410, 0.001)
way(121, buiten)  # buitenring zonder eigen tags
way(122, binnen)
relaties.append(Relation(id=300, members=[('w', 121, 'outer'), ('w', 122, 'inner')],
                         tags={'type': 'multipolygon', 'tourism': 'camp_site', 'name': 'Kampeerrelatie', 'url': 'https://relatie.example', 'group_only': 'yes'}))
knoop(219, 52.0150, 4.3600)
knoop(220, 52.0170, 4.3620)
# MTB-singletrack (zoals bij Wolfheze) in een MTB-route, en pad West in een LAW (wandelroute, nwn) en een streekpad (rwn)
knoop(51, 52.020, 4.3012)
knoop(52, 52.021, 4.3018)
way(111, [51, 52], highway='path', bicycle='designated', mtb='yes', foot='permissive', **t(mtb__scale='1'))
relaties.append(Relation(id=310, members=[('w', 111, '')], tags={'type': 'route', 'route': 'mtb', 'name': 'MTB-route Test'}))
relaties.append(Relation(id=311, members=[('w', 100, '')], tags={'type': 'route', 'route': 'hiking', 'network': 'nwn', 'name': 'LAW Test'}))
relaties.append(Relation(id=312, members=[('w', 100, ''), ('w', 101, '')], tags={'type': 'route', 'route': 'foot', 'network': 'rwn'}))
relaties.append(Relation(id=313, members=[('w', 101, '')], tags={'type': 'route', 'route': 'bicycle', 'network': 'lcn'}))  # geen wandelroute
relaties.append(Relation(id=301, members=[('n', 219, 'entrance'), ('n', 220, '')], tags={'type': 'site', 'tourism': 'camp_site', 'name': 'Siteplek'}))

# ---------- drinkwater ----------
knoop(230, 52.0010, 4.3100, amenity='drinking_water')
knoop(231, 52.0020, 4.3100, amenity='water_point', opening_hours='Mo-Su 08:00-20:00', seasonal='summer')
knoop(232, 52.0030, 4.3100, amenity='fountain', drinking_water='yes', name='Fontein')
knoop(233, 52.0040, 4.3100, amenity='fountain')  # sierfontein: geen drinkwater
knoop(234, 52.0050, 4.3100, man_made='water_tap', drinking_water='yes', access='private')
knoop(235, 52.0060, 4.3100, amenity='drinking_water', drinking_water='no')

# ---------- supermarkten ----------
knoop(240, 52.0100, 4.3550, shop='supermarket', name='Albert Heijn', opening_hours='Mo-Sa 08:00-22:00')
ring = vierkant(241, 52.0120, 4.3580, 0.0005)
way(123, ring, shop='supermarket', brand='Jumbo')

# ---------- parkeren ----------
knoop(250, 52.0400, 4.2950, amenity='parking', parking='surface', fee='no', capacity='20', name='P Duinen')
knoop(251, 52.0410, 4.2950, amenity='parking', access='private')
knoop(252, 52.0420, 4.2950, amenity='parking', access='customers')
knoop(253, 52.0430, 4.2950, amenity='parking', parking='street_side')
ring = vierkant(254, 52.0440, 4.2950, 0.0005)
way(124, ring, amenity='parking', parking='underground', fee='yes')


def main():
    kop = osmium.io.Header()
    kop.set('osmosis_replication_timestamp', '2026-12-07T21:21:02Z')
    w = osmium.SimpleWriter(sys.argv[1], header=kop, overwrite=True)
    for nid in sorted(knopen):
        w.add_node(knopen[nid])
    for x in sorted(ways, key=lambda x: x.id):
        w.add_way(x)
    for x in sorted(relaties, key=lambda x: x.id):
        w.add_relation(x)
    w.close()


if __name__ == '__main__':
    main()
