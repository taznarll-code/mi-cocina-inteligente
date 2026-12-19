#!/usr/bin/env python3
"""Review-only German source availability; unverified price candidates only; no publication."""
import json, urllib.request, urllib.error, datetime, pathlib, hashlib, re
from html.parser import HTMLParser
from urllib.parse import urljoin, urlsplit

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

class CatalogueLinks(HTMLParser):
    def __init__(self,base):
        super().__init__(convert_charrefs=True)
        self.base=base
        self.links=set()
    def handle_starttag(self,tag,attrs):
        if tag!="a": return
        href=dict(attrs).get("href")
        if not href: return
        try:
            u=urlsplit(urljoin(self.base,href))
            if u.scheme=="https" and u.hostname==urlsplit(self.base).hostname and not u.username and not u.password and re.search(r"prospekt|angebote|marktsuche|\.pdf$",u.path,re.I):
                self.links.add(u._replace(fragment="").geturl())
        except ValueError: pass

def catalogue_links(data,base):
    parser=CatalogueLinks(base)
    parser.feed(data.decode("utf-8",errors="replace"))
    return sorted(parser.links)[:50]

def dated_lidl_links(links,today):
    rows=[]
    for url in links:
        match=re.search(r"aktionsprospekt-(\d{2}-\d{2}-\d{4})-(\d{2}-\d{2}-\d{4})",urlsplit(url).path)
        if not match: continue
        try:
            start,end=(datetime.datetime.strptime(v,"%d-%m-%Y").date() for v in match.groups())
        except ValueError: continue
        if start<=today<=end:
            rows.append({"url":url,"validFrom":start.isoformat(),"validTo":end.isoformat(),"status":"review_required","localAvailabilityConfirmed":False})
    return rows[:5]

def review_candidates(data):
    parser=VisibleText()
    parser.feed(data.decode('utf-8',errors='replace'))
    text=' '.join(parser.parts)
    pattern=r'(?<![\d.,])(?:\d{1,4}[,.]\s*\d{2})\s*(?:€|EUR)(?!\w)'
    rows=[]
    for m in list(re.finditer(pattern,text))[:50]:
        raw=m.group()
        amount=re.match(r'(\d+)[,.]\s*(\d{2})',raw)
        context=text[max(0,m.start()-90):m.end()+90]
        rows.append({'rawPrice':raw,'amountCents':int(amount[1])*100+int(amount[2]),'context':context,'possibleDeposit':bool(re.search(r'\bpfand\b',context,re.I)),'possibleNonProductCharge':bool(re.search(r'\b(?:versand(?:kosten)?|lieferkosten|liefergebühr|servicegebühr)\b',context,re.I)),'status':'unverified','localAvailabilityConfirmed':False})
    return rows

import sys
if "--self-test" in sys.argv:
    sample="<p>Milch 0,99 &euro;</p><script>99,99 EUR</script><style>88,88 EUR</style><p>Pfand 0,25 EUR</p><p>12345,67 EUR</p>"
    rows=review_candidates(sample.encode("utf-8"))
    assert [r["rawPrice"] for r in rows]==["0,99 €","0,25 EUR"],rows
    assert all(r["status"]=="unverified" and not r["localAvailabilityConfirmed"] for r in rows)
    assert [r["amountCents"] for r in rows]==[99,25]
    assert rows[1]["possibleDeposit"] is True
    assert review_candidates(b"<p>Milch 1,29 EUR</p>")[0]["possibleDeposit"] is False
    assert len(review_candidates(("1,99 EUR "*80).encode()))==50
    assert catalogue_links(b'<a href="/angebote/">A</a><a href="https://other.example/prospekt">B</a>',"https://www.penny.de/")==["https://www.penny.de/angebote/"]
    assert [r["amountCents"] for r in review_candidates(b"<p>7.49 EUR</p><p>5, 79 EUR</p>")]==[749,579]
    assert review_candidates(b"Spare 5.95 EUR Versand")[0]["possibleNonProductCharge"] is True
    assert review_candidates(b"Milch 1,29 EUR")[0]["possibleNonProductCharge"] is False
    assert len(dated_lidl_links(["https://www.lidl.de/l/prospekte/aktionsprospekt-14-12-2026-19-12-2026-x","https://www.lidl.de/l/prospekte/aktionsprospekt-21-12-2026-26-12-2026-y"],datetime.date(2026,12,19)))==1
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
            row.update(status="reachable_review_required",httpStatus=response.status,finalUrl=response.geturl(),sampleSha256=hashlib.sha256(data).hexdigest(),reviewCandidates=review_candidates(data),catalogueLinks=catalogue_links(data,response.geturl()))
    except urllib.error.HTTPError as exc:
        status="access_restricted" if exc.code in (401,403) else "rate_limited" if exc.code==429 else "temporary_failure" if exc.code>=500 else "unavailable"
        row.update(status=status,httpStatus=exc.code,error=type(exc).__name__)
        if exc.headers and exc.headers.get("Retry-After"):
            row["retryAfter"]=exc.headers["Retry-After"]
        exc.close()
    except (OSError,ValueError) as exc:
        row.update(status="unavailable",error=type(exc).__name__)
    if source["chain"]=="Lidl":
        from zoneinfo import ZoneInfo
        row["currentCatalogueCandidates"]=dated_lidl_links(row.get("catalogueLinks",[]),datetime.datetime.now(ZoneInfo("Europe/Berlin")).date())
    row["seedReviews"]=[]
    if row["status"]=="reachable_review_required":
        for seed in source.get("reviewSeeds",[])[:3]:
            entry={"url":seed,"localAvailabilityConfirmed":False}
            try:
                u=urlsplit(seed)
                if u.scheme!="https" or u.hostname!=urlsplit(source["url"]).hostname or u.username or u.password:
                    raise ValueError("Invalid seed origin")
                req=urllib.request.Request(seed,headers={"User-Agent":"MiCocinaSourceReview/1.0"})
                with urllib.request.urlopen(req,timeout=12) as response:
                    if urlsplit(response.geturl()).hostname!=u.hostname:
                        raise ValueError("Unexpected final origin")
                    data=response.read(524288)
                    entry.update(status="review_required",httpStatus=response.status,finalUrl=response.geturl(),sampleSha256=hashlib.sha256(data).hexdigest(),reviewCandidates=review_candidates(data))
            except urllib.error.HTTPError as exc:
                entry.update(status="unavailable",httpStatus=exc.code)
                exc.close()
            except (OSError,ValueError) as exc:
                entry.update(status="unavailable",error=type(exc).__name__)
            row["seedReviews"].append(entry)
    rows.append(row)
out={"country":"DE","checkedAt":datetime.datetime.now(datetime.timezone.utc).isoformat(),"publicationEnabled":False,"sources":rows,"offers":[]}
path=root/"market-de-review.json"
path.write_text(json.dumps(out,ensure_ascii=False,indent=2)+"\n")
print(json.dumps(out,ensure_ascii=False))
