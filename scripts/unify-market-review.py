"""Unify fresh review-only HTTP and browser evidence without publishing prices."""
import argparse
import hashlib
import importlib.util
import json
from collections import Counter, defaultdict
from copy import deepcopy
from datetime import datetime, timezone, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("extractor", ROOT / "scripts/extract-market-publication-candidates.py")
extractor = importlib.util.module_from_spec(spec)
spec.loader.exec_module(extractor)
MAX_BYTES = 60_000_000
MAX_AGE = timedelta(hours=24)
MAX_SKEW = timedelta(hours=6)
FLAGS = {"publication_authorized", "equivalence_verified", "local_scope_verified"}

def encoded(value):
    return json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(",", ":"), allow_nan=False)

def fingerprint(value):
    return hashlib.sha256(encoded(value).encode()).hexdigest()

def validate_flags(value):
    if isinstance(value, dict):
        for k, v in value.items():
            if k in FLAGS and v is not False:
                raise ValueError("Unexpected authorization or verification flag: " + k)
            validate_flags(v)
    elif isinstance(value, list):
        for v in value:
            validate_flags(v)

def timestamp(value):
    t = datetime.fromisoformat(value)
    if t.tzinfo is None:
        raise ValueError("Report timestamp has no timezone")
    return t.astimezone(timezone.utc)

def check_report(report, method, now):
    if report.get("schema") != (2 if method == "http" else 1):
        raise ValueError("Unsupported " + method + " report schema")
    validate_flags(report)
    checked = timestamp(report["checked_at"])
    if not now - MAX_AGE <= checked <= now + timedelta(minutes=5):
        raise ValueError("Report is stale or future-dated: " + method)
    pages = report["pages"]
    if not isinstance(pages, list) or not pages or len(pages)>100:
        raise ValueError("Invalid source page list: " + method)
    for p in pages:
        if not extractor.allowed(p["url"]) or not extractor.allowed(p.get("resolved_url", p["url"])):
            raise ValueError("Unexpected source URL")
        if not isinstance(p["candidates"],list) or len(p["candidates"])>300:
            raise ValueError("Unexpected candidate count")
        if p["candidates"] and (p["status"]!="review_candidates" or not p.get("sha256")):
            raise ValueError("Candidates without successful capture provenance")
        if method=="browser" and timestamp(p["captured_at"]) > checked + timedelta(minutes=5):
            raise ValueError("Unexpected browser capture timestamp")
        for c in p["candidates"]:
            if c["status"]!="needs_review" or c["scope"]!="unknown" or c["valid_from"] is not None or c["valid_until"] is not None:
                raise ValueError("Candidate is not unverified evidence")
    return checked

def descriptor(identity):
    package=identity["package"]
    return [identity.get("brand_key"),identity["name_key"],
            {k:v for k,v in package.items() if k!="raw"},
            extractor.normalized_text(package.get("raw") or "") if package.get("kind")=="unknown" else None]

def identity_ref(candidate):
    i=candidate.get("identity_preview") or {}
    if i.get("retailer") and i.get("retailer_product_id"):
        return i["retailer"]+":"+i["retailer_product_id"]
    return None

def exact_hint(identity):
    """Only explicit, branded, exact identical retail formats, never substitute matches."""
    p=identity["package"]
    if not identity.get("brand_key") or not identity.get("name_key") or p.get("quantity_basis")!="exact":
        return None
    if p.get("kind") not in {"single","multipack","count_pack"} or not all(p.get(k) for k in ("dimension","total","count","each")):
        return None
    return [identity["brand_key"],identity["name_key"],p["kind"],p["dimension"],p["total"],p["count"],p["each"],p["quantity_basis"]]

def offer_key(page,c):
    # Same exact destination, evidence, format, pricing, dates, promo and centre.
    # Separately indexed products do not imply interchangeable offers.
    fields={k:v for k,v in c.items() if k not in {"review","temporal_status","economic_preview"}}
    fields["evidence"]=extractor.normalized_text(c["evidence"])
    return fingerprint([page["resolved_url"],fields])

def unify(http,browser,now=None):
    now=now or datetime.now(timezone.utc)
    times={m:check_report(r,m,now) for m,r in (("http",http),("browser",browser))}
    if abs(times["http"]-times["browser"])>MAX_SKEW:
        raise ValueError("Capture reports are from different observation windows")
    pages=[]
    groups={}
    refs={}
    source_summary={}
    context_refs=defaultdict(set)
    for method,report in (("http",http),("browser",browser)):
        source_summary[method]={"checked_at":times[method].isoformat(),"pages":len(report["pages"]),
            "status_counts":dict(Counter(p["status"] for p in report["pages"])),
            "candidate_count":sum(len(p["candidates"]) for p in report["pages"])}
        for source in report["pages"]:
            page=deepcopy(source)
            page["capture_input"]=method
            page["resolved_url"]=source.get("resolved_url",source["url"])
            page["report_checked_at"]=times[method].isoformat()
            page_id=len(pages)
            pages.append(page)
            for idx,c in enumerate(page["candidates"]):
                ref=identity_ref(c)
                key=offer_key(page,c)
                occurrence={"page_index":page_id,"candidate_index":idx,"capture_input":method,
                            "sha256":page.get("sha256"),"source_label":page["store_source"]}
                g=groups.setdefault(key,{"id":key,"retailer_ref":ref,"resolved_url":page["resolved_url"],
                    "occurrences":[],"publication_authorized":False,"local_scope_verified":False})
                g["occurrences"].append(occurrence)
                if ref:
                    i=c["identity_preview"]
                    entry=refs.setdefault(ref,{"ref":ref,"retailer":i["retailer"],
                        "retailer_product_id":i["retailer_product_id"],"offer_groups":set(),
                        "descriptors":{},"equivalence_verified":False,"publication_authorized":False})
                    entry["offer_groups"].add(key)
                    entry["descriptors"][encoded(descriptor(i))]=i
                    context_refs[(ref,page["resolved_url"],encoded(c.get("source_context_preview")),
                                  encoded(c.get("date_preview")))].add(key)
    for g in groups.values():
        g["capture_inputs"]=sorted({o["capture_input"] for o in g["occurrences"]})
        g["distinct_document_hashes"]=len({o["sha256"] for o in g["occurrences"] if o["sha256"]})
        g["duplicate_observations"]=len(g["occurrences"])-1
    conflicting_groups={g for group_keys in context_refs.values() if len(group_keys)>1 for g in group_keys}
    for key,g in groups.items():
        g["multiple_offer_observations_in_context"]=key in conflicting_groups
    hints=defaultdict(list)
    for ref,entry in refs.items():
        descriptors=list(entry["descriptors"].values())
        entry["descriptor_conflict"]=len(descriptors)>1
        entry["offer_groups"]=sorted(entry["offer_groups"])
        entry["descriptors"]=descriptors
        if not entry["descriptor_conflict"]:
            hint=exact_hint(descriptors[0])
            if hint:
                hints[encoded(hint)].append(ref)
    comparisons=[]
    for hint, members in sorted(hints.items()):
        retailers={refs[ref]["retailer"] for ref in members}
        if len(retailers)<2:
            continue
        comparisons.append({"signature":json.loads(hint),"references":sorted(members),
            "retailers":sorted(retailers),"status":"exact_descriptor_hint_only",
            "require_gtin_or_manual_verification":True,"equivalence_verified":False,"publication_authorized":False})
    result={"schema":1,"checked_at":now.isoformat(),"publication_authorized":False,
        "note":"Review only. Duplicate observations are not independent confirmations; descriptor hints do not prove equivalence, validity, local scope or current prices.",
        "inputs":source_summary,"pages":pages,"offer_groups":list(groups.values()),
        "retailer_references":list(refs.values()),"cross_retailer_hints":comparisons,
        "summary":{"pages":len(pages),"raw_observations":sum(len(p["candidates"]) for p in pages),
            "unique_offer_groups":len(groups),"duplicate_observations":sum(g["duplicate_observations"] for g in groups.values()),
            "groups_seen_by_both_methods":sum(len(g["capture_inputs"])==2 for g in groups.values()),
            "retailer_references":len(refs),"descriptor_conflicts":sum(e["descriptor_conflict"] for e in refs.values()),
            "cross_retailer_hints":len(comparisons)}}
    validate_flags(result)
    return result

def self_test():
    from copy import deepcopy
    now=datetime(2026,12,18,12,tzinfo=timezone.utc)
    url="https://www.lidl.es/c/store/ofertas-semanales/a10089449"
    other="https://supermercado.eroski.es/en/supermarket/filter/offers/"
    html='<div class="odsc-tile product-grid-box"><a class="odsc-tile__link" href="/p/cafe/p11113446"></a><div class="product-grid-box__title">Café</div><div class="product-grid-box__brand">Marca</div><div class="ods-price"><div class="ods-price__value">1.39€</div><div class="ods-price__footer">1kg</div></div><span class="ods-badge__label">En tienda</span></div>'
    c=extractor.extract(html,url)[0]
    def page(candidate, u=url, label="Lidl"):
        return {"store_source":label,"url":u,"resolved_url":u,"status":"review_candidates","sha256":"a"*64,
                "captured_at":now.isoformat(),"candidates":[candidate]}
    def report(method,pages):
        return {"schema":2 if method=="http" else 1,"checked_at":now.isoformat(),"pages":pages}
    b=deepcopy(c)
    b["identity_preview"].update(retailer="eroski",retailer_product_id="54321",product_url="https://supermercado.eroski.es/en/productdetail/54321-cafe/")
    price=deepcopy(c);price["structured_price_preview"]["displayed_cents"]=200
    format_change=deepcopy(c);format_change["identity_preview"]["package"]["total"]=500
    promo=deepcopy(c);promo["structured_price_preview"]["conditional_or_footnoted"]=True
    result=unify(report("http",[page(c),page(b,other,"Eroski")]),report("browser",[page(c),page(price),page(promo)]),now)
    assert result["summary"]["raw_observations"]==5
    assert result["summary"]["duplicate_observations"]==1 and result["summary"]["unique_offer_groups"]==4
    assert result["summary"]["groups_seen_by_both_methods"]==1
    assert result["summary"]["cross_retailer_hints"]==1
    conflict=unify(report("http",[page(c),page(b,other,"Eroski")]),report("browser",[page(format_change)]),now)
    assert conflict["summary"]["descriptor_conflicts"]==1 and not conflict["cross_retailer_hints"]
    unbranded=deepcopy(b);unbranded["identity_preview"]["brand_key"]=None
    assert not unify(report("http",[page(c)]),report("browser",[page(unbranded,other,"Eroski")]),now)["cross_retailer_hints"]
    different_format=deepcopy(b);different_format["identity_preview"]["package"].update(total=500,each=500)
    different_format["identity_preview"]["comparison_hint"]=b["identity_preview"]["comparison_hint"]
    assert not unify(report("http",[page(c)]),report("browser",[page(different_format,other,"Eroski")]),now)["cross_retailer_hints"]
    another_date=deepcopy(c);another_date["date_preview"]={"start":"2026-12-19","end":"2026-12-20"}
    another_centre=deepcopy(b);another_centre["source_context_preview"]={"centre_heading":"OTHER"}
    dates=unify(report("http",[page(c),page(b,other,"Eroski")]),report("browser",[page(another_date),page(another_centre,other,"Eroski")]),now)
    assert dates["summary"]["unique_offer_groups"]==4
    for change in ("stale","unsafe","wrong_schema","different_window","empty"):
        r=report("browser",[page(deepcopy(c))])
        if change=="stale": r["checked_at"]=(now-timedelta(days=2)).isoformat()
        elif change=="unsafe": r["pages"][0]["candidates"][0]["publication_authorized"]=True
        elif change=="wrong_schema": r["schema"]=99
        elif change=="different_window": r["checked_at"]=(now-timedelta(hours=7)).isoformat();r["pages"][0]["captured_at"]=r["checked_at"]
        else: r["pages"]=[]
        try: unify(report("http",[page(c)]),r,now)
        except ValueError: pass
        else: raise AssertionError("Invalid input accepted: "+change)
    print("PASS: cross-method deduplication, separate promotions/prices, exact formats, conflicts and review-only boundaries")

def read(path):
    if path.stat().st_size>MAX_BYTES:
        raise ValueError("Report exceeds input limit")
    return json.loads(path.read_text(encoding="utf-8"))

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--self-test",action="store_true")
    parser.add_argument("--http",type=Path,default=ROOT/"data/market-publication-candidates.json")
    parser.add_argument("--browser",type=Path,default=ROOT/"data/market-rendered-review.json")
    args=parser.parse_args()
    if args.self_test:
        self_test()
        return
    result=unify(read(args.http),read(args.browser))
    output=ROOT/"data/market-unified-review.json"
    if output.resolve() in (args.http.resolve(),args.browser.resolve()) or output.is_symlink():
        raise ValueError("Unsafe output path")
    output.write_text(json.dumps(result,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    print(json.dumps(result["summary"],ensure_ascii=False))

if __name__=="__main__":
    main()
