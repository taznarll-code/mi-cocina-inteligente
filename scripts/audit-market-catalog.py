"""Validate the public supermarket catalog without modifying existing prices."""
import datetime as dt
import json
import pathlib
import math
from urllib.parse import urlparse

ROOT = pathlib.Path(__file__).resolve().parents[1]
data = json.loads((ROOT / "data/supermarket-prices.json").read_text(encoding="utf-8"))
stores = {"Aldi", "Carrefour", "Eroski", "Lidl", "Alcampo", "Mercadona"}
today = dt.datetime.now(dt.timezone.utc).date()
assert data.get("schema") == 1
assert isinstance(data.get("offers"), list) and data["offers"]
seen = set()
expired = []
for i, row in enumerate(data["offers"], 1):
    assert isinstance(row, list) and len(row) == 8, (i, "schema")
    name, store, label, price, quantity, end, source, checked = row
    assert all(isinstance(s, str) and s.strip() for s in (name, label))
    assert store in stores, (i, "store")
    assert all(type(x) in (float, int) and math.isfinite(x) and x > 0 for x in (price, quantity))
    assert urlparse(source).scheme == "https" and urlparse(source).hostname
    end, checked = dt.date.fromisoformat(end), dt.date.fromisoformat(checked)
    assert checked <= end, (i, "dates")
    key = tuple(row)
    assert key not in seen, (i, "duplicate")
    seen.add(key)
    if end < today:
        expired.append({"product": name, "store": store, "valid_until": end.isoformat()})
print(json.dumps({"offers": len(seen), "expired": expired, "region": data.get("region"), "audit_date": today.isoformat()}, ensure_ascii=False, indent=2))
