"""Build a historical comparison report; never change live prices."""
import json
from pathlib import Path
from collections import defaultdict
from statistics import median

root = Path(__file__).resolve().parents[1]
groups = defaultdict(dict)
for path in sorted((root / "data/history").glob("*.json")):
    data = json.loads(path.read_text(encoding="utf-8"))
    if data.get("schema") != 1:
        continue
    for name, store, label, price, qty, end, source, checked in data["offers"]:
        # Compare identical product descriptions, store and pack size only.
        key = (data.get("region", ""), name, store, label, qty)
        groups[key].setdefault(checked, set()).add(price)
report = []
for key, days in sorted(groups.items()):
    # Multiple conflicting prices on one date are not reliable observations.
    points = [{"date": date, "price": next(iter(prices))} for date, prices in sorted(days.items()) if len(prices) == 1]
    if not points:
        continue
    latest = points[-1]["price"]
    prior = [p["price"] for p in points[:-1]]
    baseline = median(prior) if len(prior) >= 3 else None
    report.append({"region": key[0], "product": key[1], "store": key[2], "description": key[3], "quantity": key[4], "observations": points, "latest": latest, "historical_median": baseline, "change_percent": round((latest / baseline - 1) * 100, 2) if baseline else None, "status": "comparison_available" if baseline else "insufficient_history"})
out = root / "data/market-history-report.json"
out.write_text(json.dumps({"schema": 1, "note": "Historical comparison is not proof of a promotion or local availability.", "products": report}, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print("Comparable product series:", len(report))
