"""Build regional OSM directory from GDAL points and multipolygons exports.
Use the publicly licensed Geofabrik OSM extract; no price/stock claims.
"""
import json
import sys
from pathlib import Path

def coords(geom):
    if geom["type"] == "Point":
        return [geom["coordinates"]]
    if geom["type"] == "Polygon":
        return geom["coordinates"][0]
    if geom["type"] == "MultiPolygon":
        return [p for poly in geom["coordinates"] for p in poly[0]]
    return []

def records(points, polygons):
    result = {}
    for layer, path in [("node", points), ("polygon", polygons)]:
        for f in json.loads(Path(path).read_text())["features"]:
            p = f["properties"]
            kind = p.get("shop")
            if kind not in {"supermarket", "hypermarket", "convenience"}:
                continue
            name, brand = (str(p.get(k) or "").strip() for k in ("name", "brand"))
            if not (name or brand):
                continue  # no reliable label; live results can still show unsigned stores
            if layer == "node":
                key = "node:" + str(p.get("osm_id", ""))
            elif p.get("osm_way_id"):
                key = "way:" + str(p["osm_way_id"])
            else:
                key = "relation:" + str(p.get("osm_id", ""))
            if not key.split(":")[1].isdigit():
                continue
            xy = coords(f["geometry"])
            if not xy:
                continue
            lon = round((min(x[0] for x in xy)+max(x[0] for x in xy))/2, 7)
            lat = round((min(x[1] for x in xy)+max(x[1] for x in xy))/2, 7)
            result[key] = dict(id=key, brand=brand or name, name=name or brand,
                               shop=kind, address=" ".join(str(p[k]) for k in ("addr_street", "addr_housenumber") if p.get(k)),
                               postal=str(p.get("addr_postcode") or ""), municipality=str(p.get("addr_city") or ""),
                               lat=lat, lon=lon)
    return sorted(result.values(), key=lambda r: (r["id"].split(":")[0], int(r["id"].split(":")[1])))

if __name__ == "__main__":
    points, polygons, source, scope, checked, output = sys.argv[1:]
    rows = records(points, polygons)
    if not rows:
        raise RuntimeError("Empty regional inventory")
    data = dict(schema=1, source=source, license="ODbL-1.0", attribution="© OpenStreetMap contributors",
                licenseUrl="https://www.openstreetmap.org/copyright", checked=checked, scope=scope, records=rows)
    Path(output).write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":"))+"\n")
    print(len(rows), "named mapped establishments")
