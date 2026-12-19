#!/usr/bin/env python3
"""Review-only German source availability; no price extraction or publication."""
import json, urllib.request, urllib.error, datetime, pathlib, hashlib
root=pathlib.Path(__file__).resolve().parents[1]
registry=json.loads((root/"data/market-sources-de.json").read_text())
assert registry["country"]=="DE" and registry["publicationEnabled"] is False
rows=[]
for source in registry["sources"]:
    row={"chain":source["chain"],"url":source["url"],"country":"DE","localAvailabilityConfirmed":False}
    try:
        req=urllib.request.Request(source["url"],headers={"User-Agent":"MiCocinaSourceReview/1.0"})
        with urllib.request.urlopen(req,timeout=12) as response:
            data=response.read(262144)
            row.update(status="reachable_review_required",httpStatus=response.status,finalUrl=response.geturl(),sampleSha256=hashlib.sha256(data).hexdigest())
    except (OSError,ValueError) as exc:
        row.update(status="unavailable",error=type(exc).__name__)
    rows.append(row)
out={"country":"DE","checkedAt":datetime.datetime.now(datetime.timezone.utc).isoformat(),"publicationEnabled":False,"sources":rows,"offers":[]}
path=root/"market-de-review.json"
path.write_text(json.dumps(out,ensure_ascii=False,indent=2)+"\n")
print(json.dumps(out,ensure_ascii=False))
