"""Read-only browser capture for the observed public Lidl and Eroski catalogues."""
import argparse
import hashlib
import importlib.util
import json
import re
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlparse
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("market_extractor", ROOT / "scripts/extract-market-publication-candidates.py")
extractor = importlib.util.module_from_spec(spec)
spec.loader.exec_module(extractor)

LIDL_WEEK = "https://www.lidl.es/c/store/ofertas-semanales/a10089449"
LIDL_WEEKEND = "https://www.lidl.es/c/store/super-finde/a10089450"
EROSKI_HOME = "https://supermercado.eroski.es/"
EROSKI_OFFERS = "https://supermercado.eroski.es/en/supermarket/filter/offers/"
# Public test delivery zone, not the user's home address.
EROSKI_POSTCODE = "07011"
EROSKI_CENTRE = "SON MOIX"
SOURCES = (
    ("Lidl semanal (navegador)", LIDL_WEEK, "lidl"),
    ("Lidl súper finde (navegador)", LIDL_WEEKEND, "lidl"),
    ("Eroski Son Moix online (visitante)", EROSKI_OFFERS, "eroski"),
)
MAX_HTML = 10_000_000

class CaptureIssue(Exception):
    pass

def allowed_navigation(url, retailer):
    try:
        p = urlparse(url)
        hosts = {"lidl.es", "www.lidl.es"} if retailer == "lidl" else {"supermercado.eroski.es"}
        return p.scheme == "https" and p.hostname in hosts and p.port in (None, 443) and not p.username and not p.password
    except (ValueError,TypeError):
        return False

def capture_row(label, source_url, resolved_url, retailer, html, captured_at, observed_centre=None):
    """Parse only supported, bounded documents. Centre is independently checked in UI."""
    row = {"store_source":label,"url":source_url,"resolved_url":resolved_url,
           "capture_method":"rendered_browser","captured_at":captured_at,
           "candidates":[],"publication_authorized":False,"local_scope_verified":False}
    if (not allowed_navigation(source_url, retailer) or not allowed_navigation(resolved_url, retailer)
            or extractor.additional_retailer(resolved_url)!=retailer
            or urlparse(resolved_url).path.rstrip("/") != urlparse(source_url).path.rstrip("/")):
        row["status"]="unexpected_catalogue_url"
        return row
    if retailer=="eroski":
        row["guest_context"]={"delivery_postcode":EROSKI_POSTCODE,"expected_centre":EROSKI_CENTRE,
                              "observed_centre":observed_centre,"channel":"online_home_delivery",
                              "local_scope_verified":False}
        if observed_centre!=EROSKI_CENTRE:
            row["status"]="centre_not_confirmed"
            return row
    raw=html.encode("utf-8")
    if len(raw)>MAX_HTML:
        row["status"]="document_too_large"
        return row
    row["sha256"]=hashlib.sha256(raw).hexdigest()
    rows=extractor.extract(html,resolved_url)
    if retailer=="eroski" and any(c.get("source_context_preview",{}).get("centre_heading")!=EROSKI_CENTRE for c in rows):
        row["status"]="centre_field_conflict"
        return row
    try:
        today=datetime.fromisoformat(captured_at).astimezone(ZoneInfo("Europe/Madrid")).date()
    except ValueError:
        row["status"]="invalid_capture_time"
        return row
    for candidate in rows:
        candidate["temporal_status"]=extractor.temporal_status(candidate.get("date_preview"),today)
        candidate["review"]=extractor.review_priority(candidate)
        promo=extractor.promotion_preview(candidate)
        if promo:
            candidate["promotion_preview"]=promo
        economics=extractor.economic_preview(candidate)
        if economics:
            candidate["economic_preview"]=economics
    row["candidates"]=rows
    row["status"]="review_candidates" if rows else "no_supported_cards"
    return row

def report_for(pages):
    statuses=Counter(p["status"] for p in pages)
    captured=sum(p["status"]=="review_candidates" for p in pages)
    return {"schema":1,"checked_at":datetime.now(timezone.utc).isoformat(),
            "run_status":"all_sources_captured" if captured==len(pages) and pages else "partial" if captured else "no_sources_captured",
            "note":"Browser observations only. Dates, checkout, cross-store equivalence, stock and local applicability remain unverified.",
            "publication_authorized":False,"pages":pages,"status_counts":dict(statuses),
            "review_groups":extractor.deduplicate(pages),"product_identity_index":extractor.product_identity_index(pages)}

def reject_optional(page):
    # No consent to optional cookies; do not dismiss other walls or challenges.
    button=page.get_by_role("button", name=re.compile(r"^RECHAZAR(?: COOKIES)?$",re.I)).first
    try:
        button.wait_for(state="visible",timeout=3500)
    except Exception:
        return
    button.click(timeout=5000)

def wait_click(page, role, name):
    locator=page.get_by_role(role,name=name,exact=True)
    locator.wait_for(state="visible",timeout=15000)
    locator.click(timeout=15000)

def capture_source(browser,label,url,retailer):
    now=lambda:datetime.now(timezone.utc).isoformat()
    row={"store_source":label,"url":url,"capture_method":"rendered_browser",
         "captured_at":now(),"status":"unavailable","candidates":[],
         "publication_authorized":False,"local_scope_verified":False}
    context=None
    stage="create_context"
    observed_centre=None
    try:
        context=browser.new_context(locale="en-GB",timezone_id="Europe/Madrid",
                                    viewport={"width":1280,"height":900},accept_downloads=False)
        page=context.new_page()
        forbidden=[]
        blocked_navigation=[]
        def navigation_guard(route):
            request=route.request
            if request.is_navigation_request() and request.frame==page.main_frame and not allowed_navigation(request.url,retailer):
                blocked_navigation.append(True)
                route.abort()
            else:
                route.continue_()
        page.route("**/*",navigation_guard)
        def record_response(response):
            if response.request.is_navigation_request() and response.request.frame==page.main_frame and response.status in (401,403,429):
                forbidden.append(response.status)
        page.on("response",record_response)
        def check_access():
            if forbidden:
                raise CaptureIssue("access_denied_or_rate_limited")
            if blocked_navigation:
                raise CaptureIssue("navigation_outside_official_host")
            if not allowed_navigation(page.url,retailer):
                raise CaptureIssue("unexpected_navigation")
            # Visible explicit challenges end the attempt; never try to solve them.
            body=page.locator("body").inner_text(timeout=5000)[:1200]
            if re.search(r"verify you are human|access denied|request blocked|captcha|verifica que eres humano",body,re.I):
                raise CaptureIssue("access_challenge")
        stage="navigate"
        response=page.goto(url if retailer=="lidl" else EROSKI_HOME,wait_until="domcontentloaded",timeout=35000)
        if response and response.status>=400:
            raise CaptureIssue("http_access_unavailable")
        check_access()
        stage="reject_optional_cookies"
        reject_optional(page)
        check_access()
        if retailer=="eroski":
            stage="open_offers"
            wait_click(page,"link",re.compile(r"^offers$",re.I))
            check_access()
            reject_optional(page)
            stage="guest_postcode"
            postcode=page.get_by_role("textbox",name="Postcode",exact=True)
            postcode.wait_for(state="visible",timeout=15000)
            postcode.fill(EROSKI_POSTCODE)
            wait_click(page,"link","Check")
            check_access()
            stage="guest_shop"
            wait_click(page,"link","Go to the shop")
            check_access()
            stage="delivery_mode"
            page.get_by_text("Delivery method",exact=True).wait_for(state="visible",timeout=15000)
            wait_click(page,"link","Home delivery")
            wait_click(page,"link","Confirm")
            check_access()
            stage="guest_offers"
            wait_click(page,"link",re.compile(r"^offers$",re.I))
            check_access()
            stage="confirm_centre"
            centre=page.locator(".offer-shop-name")
            centre.wait_for(state="visible",timeout=20000)
            if centre.count()!=1:
                raise CaptureIssue("centre_not_confirmed")
            observed_centre=" ".join(centre.inner_text().split())
            if observed_centre!=EROSKI_CENTRE:
                raise CaptureIssue("centre_not_confirmed")
            cards=page.locator(".product-item.big-item .product-title-link")
        else:
            cards=page.locator(".odsc-tile.product-grid-box .product-grid-box__title")
        stage="wait_for_rendered_cards"
        cards.first.wait_for(state="attached",timeout=25000)
        check_access()
        stage="extract_rendered_dom"
        return capture_row(label,url,page.url,retailer,page.content(),now(),observed_centre)
    except CaptureIssue as exc:
        row["status"]=str(exc)
    except Exception as exc:
        row["status"]="access_denied_or_rate_limited" if locals().get("forbidden") else "capture_unavailable"
        row["error_type"]=type(exc).__name__
    finally:
        if context:
            try:
                context.close()
            except Exception:
                pass
    row["stage"]=stage
    if retailer=="eroski":
        row["guest_context"]={"delivery_postcode":EROSKI_POSTCODE,"expected_centre":EROSKI_CENTRE,
                              "observed_centre":observed_centre,"local_scope_verified":False}
    return row

def self_test(browser=None):
    html_lidl='<div class="odsc-tile product-grid-box"><a class="odsc-tile__link" href="/p/mandarina/p11113446"></a><div class="product-grid-box__title">Mandarina</div><div class="ods-price ods-price--lidl-plus"><div class="ods-price__lidl-plus-hint">Con Lidl Plus</div><span class="ods-price__box-content-text-el">-20%</span><div class="ods-price__value">1.39€</div><div class="ods-price__footer">1kg</div></div><span class="ods-badge__label">En tienda</span></div>'
    html_eroski='<div class="offer-shop-name">SON MOIX</div><div class="product-item big-item"><a class="product-title-link" href="/en/productdetail/350165-cafe/">Café, frasco 200 g</a><p class="quantity-text">1 KILO A 39,75 €</p><span class="price-offer-now">7,95</span><span class="price-offer-now-euro">€</span><div class="promoOffer">Descuento por compra mínima</div></div>'
    if browser:
        page=browser.new_page()
        page.set_content(html_lidl)
        assert page.locator(".odsc-tile.product-grid-box").count()==1
        html_lidl=page.content()
        page.set_content(html_eroski)
        assert page.locator(".offer-shop-name").inner_text()==EROSKI_CENTRE
        html_eroski=page.content()
        page.close()
    now="2026-12-18T15:00:00+00:00"
    a=capture_row("Lidl",LIDL_WEEK,LIDL_WEEK,"lidl",html_lidl,now)
    b=capture_row("Eroski",EROSKI_OFFERS,EROSKI_OFFERS,"eroski",html_eroski,now,EROSKI_CENTRE)
    assert a["status"]==b["status"]=="review_candidates"
    assert a["candidates"][0]["structured_price_preview"]["offer_price_cents"] is None
    assert b["candidates"][0]["economic_preview"]["displayed_reference_rate"]["rounded_cents"]==3975
    assert b["guest_context"]["observed_centre"]==EROSKI_CENTRE
    assert capture_row("Eroski",EROSKI_OFFERS,EROSKI_OFFERS,"eroski",html_eroski,now,"OTHER")["status"]=="centre_not_confirmed"
    assert capture_row("Eroski",EROSKI_OFFERS,EROSKI_OFFERS,"eroski",html_eroski.replace("SON MOIX","OTHER"),now,EROSKI_CENTRE)["status"]=="centre_field_conflict"
    assert capture_row("Lidl",LIDL_WEEK,"https://www.lidl.es/", "lidl",html_lidl,now)["status"]=="unexpected_catalogue_url"
    assert not allowed_navigation("https://www.lidl.es.example.org/","lidl")
    assert not allowed_navigation("https://lidl.es@other.org/","lidl")
    assert not allowed_navigation("https://www.lidl.es/","eroski")
    assert capture_row("Lidl",LIDL_WEEK,LIDL_WEEK,"lidl","<p>nothing</p>",now)["status"]=="no_supported_cards"
    assert report_for([a,b])["run_status"]=="all_sources_captured"
    assert all(not x["publication_authorized"] for x in report_for([a,b])["review_groups"])
    print("PASS: browser input, geographic checks, membership, price rates, host and report boundaries")

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--self-test",action="store_true")
    parser.add_argument("--browser-self-test",action="store_true")
    parser.add_argument("--output",type=Path,default=ROOT/"data/market-rendered-review.json")
    args=parser.parse_args()
    if args.self_test:
        self_test()
        return
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        browser=p.chromium.launch(headless=True)
        try:
            if args.browser_self_test:
                self_test(browser)
                return
            pages=[capture_source(browser,*source) for source in SOURCES]
        finally:
            browser.close()
    report=report_for(pages)
    args.output.parent.mkdir(parents=True,exist_ok=True)
    args.output.write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    print(json.dumps({"run_status":report["run_status"],"status_counts":report["status_counts"],
                      "candidates":sum(len(p["candidates"]) for p in pages)},ensure_ascii=False))

if __name__=="__main__":
    main()
