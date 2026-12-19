#!/usr/bin/env python3
"""Review-only German source availability; no price extraction or publication."""
import json, urllib.request, urllib.error, datetime, pathlib, hashlib, re
from html.parser import HTMLParser

class VisibleText(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.parts=[]
        self.hidden=0
    def handle_starttag(self,tag,attrs):
        if tag in ('script','style','template'): self.hidden+=1
    def handle_endtag(self,tag):
        if tag in ('script','style','template'): self.hidden=max(0,self.hidden-1)
    def handle_data(self,data):
        if not self.hidden: self.parts.append(data.strip())

def review_candidates(data):
    parser=VisibleText()
    parser.feed(data.decode('utf-8',errors='replace'))
    text=' '.join(parser.parts)
    pattern=r'(?<![\d.,])(?:\d{1,4},\d{2})\s*(?:€|EUR)(?!\w)'
    return [{'rawPrice':m.group(), 'context':text[max(0,m.start()-90):m.end()+90], 'status':'unverified', 'localAvailabilityConfirmed':False} for m in list(re.finditer(pattern,text))[:50]]

import sys
if "--self-test" in sys.argv:
    sample="<p>Milch 0,99 &euro;</p><script>99,99 EUR</script><style>88,88 EUR</style><p>Pfand 0,25 EUR</p><p>12345,67 EUR</p>"
    rows=review_candidates(sample.encode("utf-8"))
    assert [r["rawPrice"] for r in rows]==["0,99 €","0,25 EUR"],rows
    assert all(r["status"]=="unverified" and not r["localAvailabilityConfirmed"] for r in rows)
    assert len(review_candidates(("1,99 EUR "*80).encode()))==50
    print("German extraction self-test passed")
    sys.exit(0)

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
            row.update(status="reachable_review_required",httpStatus=response.status,finalUrl=response.geturl(),sampleSha256=hashlib.sha256(data).hexdigest(),reviewCandidates=review_candidates(data))
    except urllib.error.HTTPError as exc:
        status="access_restricted" if exc.code in (401,403) else "rate_limited" if exc.code==429 else "temporary_failure" if exc.code>=500 else "unavailable"
        row.update(status=status,httpStatus=exc.code,error=type(exc).__name__)
        if exc.headers and exc.headers.get("Retry-After"):
            row["retryAfter"]=exc.headers["Retry-After"]
        exc.close()
    except (OSError,ValueError) as exc:
        row.update(status="unavailable",error=type(exc).__name__)
    rows.append(row)
out={"country":"DE","checkedAt":datetime.datetime.now(datetime.timezone.utc).isoformat(),"publicationEnabled":False,"sources":rows,"offers":[]}
path=root/"market-de-review.json"
path.write_text(json.dumps(out,ensure_ascii=False,indent=2)+"\n")
print(json.dumps(out,ensure_ascii=False))
