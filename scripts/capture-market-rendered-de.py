#!/usr/bin/env python3
"""Public German catalogue DOM review. Never publishes offers."""
import json, pathlib, re, datetime, sys
from decimal import Decimal
from urllib.parse import urlsplit
from zoneinfo import ZoneInfo
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parents[1]
def candidates(text):
    return [{"rawPrice":m.group(),"context":text[max(0,m.start()-90):m.end()+90],"localAvailabilityConfirmed":False,"status":"unverified"} for m in list(re.finditer(r"(?<![\d.,])\d{1,4}[,.]\s*\d{2}\s*(?:€|EUR)(?!\w)",text))[:50]]
def normalize_norma(cards):
    result=[]
    seen=set()
    for card in cards:
        price=re.fullmatch(r"(\d{1,4}),(\d{2})\*?",card.get("price",""))
        if not price: continue
        for ancestor in reversed(card.get("ancestors",[])):
            context=ancestor.get("text","")
            pack=re.search(r"(?m)^je\s+(\d+(?:,\d+)?)\s*(kg|g|l|ml)\s*$",context)
            if not pack: continue
            packs=re.findall(r"(?m)^je\s+(\d+(?:,\d+)?)\s*(kg|g|l|ml)\s*$",context)
            if len(set(packs))!=1: continue
            quantity=Decimal(pack[1].replace(",","."))
            if quantity<=0: continue
            if len(context.splitlines())<4: continue
            amount=int(price[1])*100+int(price[2])
            if amount<=0: continue
            unit="kg" if pack[2] in ("kg","g") else "l"
            base=quantity/1000 if pack[2] in ("g","ml") else quantity
            unit_price=re.search(r"(?m)^1\s+(kg|l)\s*=\s*(\d+),(\d{2})\s*$",context)
            if unit_price and (unit_price[1]!=unit or abs(Decimal(amount)/base-Decimal(int(unit_price[2])*100+int(unit_price[3])))>Decimal("1")): continue
            identity=(amount,context.replace("\n"," ").strip())
            if identity not in seen:
                seen.add(identity)
                result.append({"priceCents":amount,"currency":"EUR","packQuantity":float(pack[1].replace(",",".")),"packUnit":pack[2],"baseQuantity":float(base),"baseUnit":unit,"context":context,"status":"unverified","localAvailabilityConfirmed":False})
            break
    return result

def current_seeds(source,report,today):
    if source["chain"]!="Lidl": return source.get("reviewSeeds",[])[:3]
    rows=[r for r in report.get("sources",[]) if r.get("chain")=="Lidl"]
    urls=[]
    for row in rows:
        for entry in row.get("currentCatalogueCandidates",[]):
            url=entry.get("url","")
            u=urlsplit(url)
            if u.scheme=="https" and u.hostname=="www.lidl.de" and not u.username and not u.password and entry.get("validFrom","")<=today<=entry.get("validTo","") and url not in urls:
                urls.append(url)
    return urls[:3]

def main():
    registry=json.loads((ROOT/"data/market-sources-de.json").read_text())
    report_path=ROOT/"market-de-review.json"
    report=json.loads(report_path.read_text()) if report_path.exists() else {}
    today=datetime.datetime.now(ZoneInfo("Europe/Berlin")).date().isoformat()
    rows=[]
    with sync_playwright() as p:
        browser=p.chromium.launch()
        for source in registry["sources"]:
            if source["chain"] not in ("Lidl","Norma","PENNY"): continue
            for url in current_seeds(source,report,today):
                row={"chain":source["chain"],"url":url,"localAvailabilityConfirmed":False}
                context=browser.new_context(locale="de-DE")
                try:
                    page=context.new_page()
                    response=page.goto(url,wait_until="domcontentloaded",timeout=20000)
                    row["httpStatus"]=response.status if response else None
                    if not response or response.status>=400:
                        row["status"]="unavailable"
                    else:
                        page.wait_for_timeout(1500)
                        body=page.locator("body").inner_text(timeout=5000)[:200000]
                        if re.search(r"access denied|captcha|zugriff verweigert",body,re.I):
                            row["status"]="access_restricted"
                        else:
                            row.update(status="review_required",finalUrl=page.url,reviewCandidates=candidates(body))
                            row["diagnostics"]=page.evaluate("""() => ({
                                title: document.title,
                                bodyLength: document.body.innerText.length,
                                images: document.images.length,
                                canvases: document.querySelectorAll('canvas').length,
                                frames: document.querySelectorAll('iframe').length,
                                structuredScripts: document.querySelectorAll('script[type="application/ld+json"]').length,
                                priceElements: document.querySelectorAll('[itemprop="price"], [class*="price"], [class*="preis"]').length
                            })""")
                            row["structuredPriceCandidates"]=page.locator('[itemprop="price"]').evaluate_all("""els => els.slice(0,30).map(e => ({rawPrice:e.getAttribute('content') || e.innerText || '',status:'unverified',localAvailabilityConfirmed:false}))""")
                            row["priceElementEvidence"]=page.locator('[class*="price"], [class*="preis"]').evaluate_all("""els => els.slice(0,30).map(e => ({tag:e.tagName,className:String(e.className).slice(0,160),text:(e.innerText || e.textContent || '').trim().slice(0,250),visible:!!e.getClientRects().length,alt:e.getAttribute('alt'),title:e.getAttribute('title'),status:'unverified'}))""")
                            if source["chain"]=="Norma":
                                row["normaCardEvidence"]=page.locator(".produktBox-cont-wrapper-price").evaluate_all("""els => els.filter(e=>e.getClientRects().length).slice(0,20).map(e=>({price:e.textContent.trim(),ancestors:(()=>{let p=e.parentElement,rows=[];for(let i=0;p&&i<7;i++,p=p.parentElement){if(p.querySelectorAll('.produktBox-cont-wrapper-price').length>1)break;rows.push({className:String(p.className).slice(0,160),text:p.innerText.slice(0,1200)});}return rows;})(),status:'unverified',localAvailabilityConfirmed:false}))""")
                            if source["chain"]=="Norma": row["normalizedReviewCandidates"]=normalize_norma(row.get("normaCardEvidence",[]))
                            row["frameEvidence"]=page.evaluate("""() => Array.from(document.querySelectorAll('iframe')).slice(0,10).map(e => ({title:e.title,origin:e.src ? new URL(e.src,location.href).origin : null}))""")
                except Exception as exc:
                    row.update(status="unavailable",error=type(exc).__name__)
                finally: context.close()
                rows.append(row)
        browser.close()
    out={"country":"DE","checkedAt":datetime.datetime.now(datetime.timezone.utc).isoformat(),"publicationEnabled":False,"offers":[],"sources":rows}
    (ROOT/"market-de-rendered-review.json").write_text(json.dumps(out,ensure_ascii=False,indent=2))
    print(json.dumps(out,ensure_ascii=False))
def self_test():
    def card(price,context):
        return {"price":price,"ancestors":[{"text":context}]}
    good=card("7,49*","GUT LANGENHOF\nHähnchen\nje 800 g\n1 kg = 9,36\n7,49*")
    rows=normalize_norma([good,good])
    assert len(rows)==1 and rows[0]["priceCents"]==749 and rows[0]["baseQuantity"]==0.8
    for bad in [card("0,00*","A\nB\nje 1 kg\n0,00*"),card("7,49*","A\nB\nje 0 g\n7,49*"),card("7,49*","A\nB\nje 800 g\n1 kg = 3,00\n7,49*"),card("7,49*","A\nB\nje 800 g\nje 1 kg\n7,49*")]:
        assert normalize_norma([bad])==[], bad
    source={"chain":"Lidl","reviewSeeds":["old"]}
    entry={"url":"https://www.lidl.de/l/prospekte/test","validFrom":"2026-12-14","validTo":"2026-12-19"}
    report={"sources":[{"chain":"Lidl","currentCatalogueCandidates":[entry,dict(entry,url="https://other.example/test")]}]}
    assert current_seeds(source,report,"2026-12-19")==[entry["url"]]
    assert current_seeds(source,report,"2026-12-20")==[]
    print("Norma normalization and current catalogue tests PASS")
if __name__=="__main__":
    if "--self-test" in sys.argv: self_test()
    else: main()
