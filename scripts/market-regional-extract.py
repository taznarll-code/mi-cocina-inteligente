"""Read public OSM supermarket nodes and ways from the regional extract.
Only store geometry and public address/brand tags; review candidates, not verified prices.
© OpenStreetMap contributors, ODbL.
"""
import json
import sys
import osmium

class Supermarkets(osmium.SimpleHandler):
    def __init__(self):
        super().__init__()
        self.elements = []
    def add(self, obj, kind, lat, lon):
        if not (39.45 <= lat <= 39.75 and 2.50 <= lon <= 2.90):
            return
        tags = {k: obj.tags[k] for k in ("name", "brand", "addr:street", "addr:housenumber", "addr:postcode") if k in obj.tags}
        self.elements.append(dict(type=kind, id=obj.id, lat=lat, lon=lon, tags=tags))
    def node(self, obj):
        if obj.tags.get("shop") == "supermarket" and obj.location.valid():
            self.add(obj, "node", obj.location.lat, obj.location.lon)
    def way(self, obj):
        if obj.tags.get("shop") != "supermarket":
            return
        coords = [(n.lat, n.lon) for n in obj.nodes if n.location.valid()]
        if not coords:
            return
        lat = (min(p[0] for p in coords) + max(p[0] for p in coords))/2
        lon = (min(p[1] for p in coords) + max(p[1] for p in coords))/2
        self.add(obj, "way", lat, lon)

handler = Supermarkets()
handler.apply_file(sys.argv[1], locations=True)
if not handler.elements:
    raise RuntimeError("No supermarket geometries in extract")
with open(sys.argv[2], "w", encoding="utf-8") as out:
    json.dump({"elements": handler.elements}, out, ensure_ascii=False)
print("Regional supermarket geometries:", len(handler.elements))
