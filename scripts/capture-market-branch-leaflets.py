#!/usr/bin/env python3
"""Read-only pilot for the store-linked Eroski leaflet. Never imports prices."""
import argparse
import hashlib
import json
import re
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlsplit, parse_qs

STORE = "https://www.eroski.es/localizador-de-tiendas/supermercado/baleares/palma/eroskicenter-son-moix/"
BRANCH = "eroski-son-moix"
CENTER = {"province": "baleares", "city": "Palma", "ceco": "6801", "postcode": "07009"}
TITLE = "Folleto EROSKI Center quincenal"
FIELDS = ["url", "name", *CENTER]
OUTPUT = Path("data/market-branch-leaflet-review.json")

def valid_leaflet(url):
    try:
        p = urlsplit(url)
        return (p.scheme == "https" and p.netloc == "folletos.eroski.es"
                and p.path.startswith("/baleares1/") and not p.query
                and not p.fragment and ".." not in p.path and "%" not in p.path
                and re.fullmatch(r"/[A-Za-z0-9/_-]+/?", p.path) is not None)
    except (ValueError, TypeError):
        return False

def accept_cards(cards):
    accepted = []
    for c in cards:
        if (all(c.get(k) == v for k, v in CENTER.items())
                and isinstance(c.get("name"), str) and c["name"]
                and isinstance(c.get("url"), str) and valid_leaflet(c["url"])):
            accepted.append({k: c[k] for k in FIELDS})
    return accepted

def valid_viewer(url, leaflet):
    if not valid_leaflet(leaflet):
        return False
    try:
        p = urlsplit(url)
        base = urlsplit(leaflet)
        q = parse_qs(p.query, keep_blank_values=True)
        return (p.scheme == base.scheme and p.netloc == base.netloc
                and p.path == base.path and not p.fragment
                and all(q.get(k) == [v] for k, v in {
                    "pro": CENTER["province"], "cty": CENTER["city"],
                    "cec": CENTER["ceco"], "pcd": CENTER["postcode"],
                }.items()))
    except (ValueError, TypeError):
        return False

def summarize_page(label, content):
    normalized = " ".join(content.split())
    return {"spread": label, "text_sha256": hashlib.sha256(normalized.encode()).hexdigest(),
            "price_mentions": len(re.findall(r"\d+\s*[, .]\s*\d{2}\s*€", normalized)),
            "requires_visual_review": True}

def read_cards(page):
    return page.locator("#folletoslist .card[data-url]").evaluate_all(
        "(nodes, fields) => nodes.map(n => Object.fromEntries(fields.map(k => [k,n.getAttribute('data-'+k)])))",
        FIELDS)

def capture():
    from playwright.sync_api import sync_playwright
    report = {"schema": 1, "checked_at": datetime.now(timezone.utc).isoformat(),
              "branch_id": BRANCH, "store_url": STORE, "center": CENTER,
              "status": "unavailable", "publication_authorized": False,
              "stock_confirmed": False, "branch_price_confirmed": False,
              "scope": "branch_linked_advertising_only", "cards": [], "spreads": []}
    stage = "browser"
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(headless=True)
            page = browser.new_page(locale="es-ES", viewport={"width": 1366, "height": 900})
            page.set_default_timeout(12000)
            stage = "store"
            response = page.goto(STORE, wait_until="domcontentloaded", timeout=35000)
            report["store_http_status"] = response.status if response else None
            if not response or response.status >= 400 or page.url.rstrip("/") != STORE.rstrip("/"):
                raise ValueError("Store not available at expected official URL")
            stage = "store_identity"
            page.get_by_role("heading", name="EROSKI/center SON MOIX", exact=True).wait_for()
            stage = "cards"
            page.locator("#folletoslist .card[data-url]").first.wait_for(state="attached")
            report["cards"] = accept_cards(read_cards(page))
            selected = [c for c in report["cards"] if c["name"] == TITLE]
            if len(selected) != 1:
                raise ValueError("No unique store-linked fortnightly catalogue")
            card = selected[0]
            report["status"] = "cards_found"
            stage = "viewer"
            # Open only the official card with the verified center attributes.
            selector = '#folletoslist .card[data-name="Folleto EROSKI Center quincenal"][data-ceco="6801"][data-postcode="07009"]'
            link = page.locator(selector)
            if link.count() != 1 or link.get_attribute("data-url") != card["url"]:
                raise ValueError("Card changed before viewing")
            # Dismiss a routine cookie dialog if present; never bypass access controls.
            reject = page.get_by_role("button", name=re.compile("rechazar|solo necesarias", re.I))
            if reject.count() == 1 and reject.is_visible():
                reject.click(timeout=3000)
            link.click()
            iframe = page.locator('iframe[src*="folletos.eroski.es"]')
            iframe.wait_for(state="attached")
            viewer = iframe.get_attribute("src")
            if not valid_viewer(viewer, card["url"]):
                raise ValueError("Viewer does not match the store and catalogue")
            report["viewer_url"] = viewer
            stage = "first_spread"
            frame = page.frame_locator('iframe[src*="folletos.eroski.es"]')
            frame.get_by_role("heading", name="Página 1", exact=True).wait_for(state="attached")
            # The rendered text can be in an accessibility-only layer.
            content = frame.locator("main").text_content() or ""
            if not content.strip():
                raise ValueError("No readable leaflet text")
            report["spreads"].append(summarize_page("1", content))
            report["status"] = "viewer_readable"
            browser.close()
    except Exception as exc:
        # Distinguish partial capture from live success and never promote prices.
        report["failure_stage"] = stage
        report["error_type"] = type(exc).__name__
        report["error"] = str(exc).splitlines()[0][:200] if str(exc) else "capture failed"
    return report

def self_test():
    leaflet = "https://folletos.eroski.es/baleares1/center-mercat/web-test/"
    card = dict(CENTER, url=leaflet, name=TITLE)
    assert accept_cards([card]) == [card]
    for wrong in [dict(card, ceco="6802"), dict(card, postcode="07001"),
                  dict(card, province="peninsula"), dict(card, url="https://evil.example/baleares1/"),
                  dict(card, url="https://folletos.eroski.es.evil.example/baleares1/test/"),
                  dict(card, url=leaflet+"?x=1"), dict(card, url="https://folletos.eroski.es/baleares1/../test/")]:
        assert accept_cards([wrong]) == []
    viewer = leaflet + "?app=0&pro=baleares&cty=Palma&cec=6801&pcd=07009"
    assert valid_viewer(viewer, leaflet)
    assert not valid_viewer(viewer.replace("6801", "6802"), leaflet)
    assert not valid_viewer(viewer + "&cec=6801", leaflet)
    assert not valid_viewer(viewer.replace("web-test", "other"), leaflet)
    summary = summarize_page("1", "Example 1,95 €")
    assert summary["price_mentions"] == 1 and summary["requires_visual_review"]
    assert "Example" not in json.dumps(summary)
    print("Branch leaflet boundary checks passed")

def browser_self_test():
    from playwright.sync_api import sync_playwright
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        page = browser.new_page()
        page.set_content("""<div id="folletoslist">
        <div class="card" data-url="https://folletos.eroski.es/baleares1/test/" data-name="Folleto EROSKI Center quincenal" data-province="baleares" data-city="Palma" data-ceco="6801" data-postcode="07009"></div>
        <div class="card" data-url="https://folletos.eroski.es/baleares1/test/" data-name="Wrong branch" data-province="baleares" data-city="Palma" data-ceco="6802" data-postcode="07009"></div>
        </div>""")
        assert len(read_cards(page)) == 2
        assert len(accept_cards(read_cards(page))) == 1
        browser.close()
    print("Chromium card fixture passed")

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--self-test", action="store_true")
    parser.add_argument("--browser-self-test", action="store_true")
    args = parser.parse_args()
    if args.self_test:
        self_test()
    elif args.browser_self_test:
        browser_self_test()
    else:
        report = capture()
        OUTPUT.parent.mkdir(parents=True, exist_ok=True)
        OUTPUT.write_text(json.dumps(report, ensure_ascii=False, indent=2)+"\n", encoding="utf-8")
        print(f"Branch leaflet: {report['status']}; {len(report['cards'])} cards; {len(report['spreads'])} spreads. Publication disabled.")
