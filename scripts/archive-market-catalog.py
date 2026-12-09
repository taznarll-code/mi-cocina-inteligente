"""Archive verified catalog snapshots; never change the live catalog."""
import datetime
import hashlib
import json
from pathlib import Path
import subprocess
import sys

root = Path(__file__).resolve().parents[1]
subprocess.run([sys.executable, str(root / "scripts/audit-market-catalog.py")], check=True)
data = json.loads((root / "data/supermarket-prices.json").read_text(encoding="utf-8"))
canonical = json.dumps(data, ensure_ascii=False, sort_keys=True, separators=(",", ":"))
digest = hashlib.sha256(canonical.encode()).hexdigest()
folder = root / "data/history"
folder.mkdir(parents=True, exist_ok=True)
def same_snapshot(path):
    try:
        existing = json.loads(path.read_text(encoding="utf-8"))
        return existing == data
    except (OSError, ValueError):
        return False

if any(same_snapshot(p) for p in folder.glob("*.json")):
    print("Catalog already archived")
else:
    day = datetime.datetime.now(datetime.timezone.utc).date().isoformat()
    target = folder / (day + "-" + digest + ".json")
    target.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print("Archived", target.name)
