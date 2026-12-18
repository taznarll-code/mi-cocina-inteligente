"""Extract review-only price evidence from public HTML; never update the price catalogue."""
import json
import unicodedata
from decimal import Decimal
import re
from datetime import date, datetime, timezone
from zoneinfo import ZoneInfo
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlparse, urldefrag, urljoin
from collections import deque, Counter
import hashlib
import subprocess
import tempfile
from urllib.request import Request, urlopen, HTTPRedirectHandler, build_opener

ROOT = Path(__file__).resolve().parents[1]
DOMAINS = ("aldi.es", "lidl.es", "eroski.es", "carrefour.es", "alcampo.es", "mercadona.es")
PRICE = re.compile(r"(?<![\d.,])(?:\d{1,4}[,.]\d{2})\s*€|€\s*\d{1,4}[,.]\d{2}(?![\d.,])")
AMOUNT = re.compile(r"\b\d+(?:[,.]\d+)?\s*(?:kg|g|ml|cl|l|ud|unidades?)\b", re.I)

def allowed(url):
    try:
        p = urlparse(url)
        return p.scheme == "https" and not p.username and not p.password and p.port in (None, 443) and any(p.hostname == d or (p.hostname or "").endswith("." + d) for d in DOMAINS)
    except (ValueError, TypeError):
        return False

class SafeRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        if not allowed(newurl):
            raise ValueError("redirect outside allowed domains")
        return super().redirect_request(req, fp, code, msg, headers, newurl)

class Evidence(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.hidden = 0
        self.chunks = []
    def handle_starttag(self, tag, attrs):
        if tag in ("script", "style", "noscript", "template"):
            self.hidden += 1
        if tag in ("p", "div", "li", "article", "section", "tr", "h2", "h3", "br"):
            self.chunks.append("\n")
    def handle_endtag(self, tag):
        if tag in ("script", "style", "noscript", "template"):
            self.hidden = max(0, self.hidden - 1)
        if tag in ("p", "div", "li", "article", "section", "tr"):
            self.chunks.append("\n")
    def handle_data(self, data):
        if not self.hidden:
            self.chunks.append(data + " ")

MONTHS = {name: i for i, name in enumerate(
    "enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre".split(), 1)}
MONTH_PATTERN = "|".join(MONTHS)
START_HEADING = re.compile(r"Desde el (\d{1,2}) de (" + MONTH_PATTERN + r") de (\d{4})", re.I)
RANGE_HEADING = re.compile(r"Del (\d{1,2})(?: de (" + MONTH_PATTERN + r"))? al (\d{1,2}) de (" + MONTH_PATTERN + r")(?: de (\d{4}))?", re.I)


def dated_section(group, section):
    """Review-only dates, anchored to explicit parent campaign and own section headings."""
    if not group or not section or len(group["headings"]) != 1 or len(section["headings"]) != 1:
        return None
    original_start, original_range = group["headings"][0], section["headings"][0]
    start = START_HEADING.fullmatch(original_start)
    period = RANGE_HEADING.fullmatch(original_range)
    if not start or not period:
        return None
    try:
        day, month, year = int(start[1]), MONTHS[start[2].lower()], int(start[3])
        begin = date(year, month, day)
        if not re.fullmatch(r"Desde-el-\d{1,2}-\d{1,2}", group["heading_id"]):
            return None
        id_day, id_month = map(int, group["heading_id"].split("-")[-2:])
        if (id_day, id_month) != (day, month) or not section["id"].startswith(group["heading_id"] + "-"):
            return None
        end_month = MONTHS[period[4].lower()]
        begin_month = MONTHS[period[2].lower()] if period[2] else end_month
        if (int(period[1]), begin_month) != (day, month):
            return None
        end_year = year + (1 if month == 12 and end_month == 1 else 0)
        if period[5] and int(period[5]) != end_year:
            return None
        finish = date(end_year, end_month, int(period[3]))
        if not 0 <= (finish - begin).days <= 31:
            return None
    except (ValueError, KeyError):
        return None
    return {"start": begin.isoformat(), "end": finish.isoformat(),
            "start_heading": original_start, "range_heading": original_range,
            "section_id": section["id"], "publication_authorized": False}


def temporal_status(preview, today):
    if not preview:
        return "unknown"
    if today.isoformat() < preview["start"]:
        return "future"
    if today.isoformat() > preview["end"]:
        return "expired"
    return "within_advertised_period"



ALDI_PRICE_FIELDS = {
    "tag__label--price": "displayed",
    "strike-price": "crossed_out",
    "tag__marker--salesunit": "sales_unit",
    "tag__marker--base-price": "base_price",
    "tag__promo": "promotion",
    "tag__marker--additional-info": "additional_info",
}

def aldi_offer_url(url):
    return bool(url and allowed(url) and urlparse(url).hostname in ("aldi.es", "www.aldi.es")
                and urlparse(url).path in ("/ofertas.html", "/bal/ofertas.html"))

def semantic_cents(raw):
    match = re.fullmatch(r"(\d{1,4})[.,](\d{2})\s*(\*)?", raw)
    if not match:
        return None
    value = int(match[1]) * 100 + int(match[2])
    return value if value > 0 else None

def structured_price(fields):
    """Preserve labelled amounts, not inferred checkout prices."""
    if len(fields.get("displayed", [])) != 1 or any(len(v) != 1 for v in fields.values()):
        return None
    f = {k: v[0] for k, v in fields.items()}
    displayed = semantic_cents(f["displayed"])
    if displayed is None:
        return None
    crossed = semantic_cents(f.get("crossed_out", ""))
    if "crossed_out" in f and crossed is None:
        return None
    unit_raw = f.get("sales_unit", "")
    base_raw = f.get("base_price", "")
    base = re.fullmatch(r"([a-z0-9áéíóúñ-]+)\s*=\s*(\d{1,4}[.,]\d{2})", base_raw, re.I)
    base_cents = semantic_cents(base[2]) if base else None
    promo = f.get("promotion", "")
    conditional = bool(f.get("additional_info") or "*" in f["displayed"] or
                       ("promotion" in f and not re.fullmatch(r"-\d{1,2}%", promo)))
    if re.fullmatch(r"precio kg \(a granel\)", unit_raw, re.I):
        basis = "kg_bulk"
    elif re.search(r"\b(?:unidad(?:es)?|pack|par(?:es)?|set)\b", unit_raw, re.I):
        basis = "selling_unit"
    else:
        basis = "unknown"
    ordinary = not conditional and basis != "unknown" and (crossed is None or crossed > displayed)
    return {"currency": "EUR", "displayed_cents": displayed, "crossed_out_cents": crossed,
            "offer_price_cents": displayed if ordinary else None,
            "price_basis": basis, "sales_unit": unit_raw or None,
            "approximate_quantity": bool(re.search(r"\baprox\b", unit_raw, re.I)),
            "base_price_cents": base_cents, "base_price_unit": base[1] if base_cents is not None else None,
            "conditional_or_footnoted": conditional, "raw_fields": f,
            "publication_authorized": False}


IDENTITY_FIELDS = {
    "product-tile__content__upper__product-name": "name",
    "product-tile__content__upper__brand-name": "brand",
}
MEASURE = r"(\d{1,5}(?:[.,]\d{1,3})?)\s*(kg|g|ml|cl|l)"
UNIT_SCALE = {"kg": ("g", 1000), "g": ("g", 1), "l": ("ml", 1000),
              "cl": ("ml", 10), "ml": ("ml", 1)}

def normalized_text(value):
    return " ".join(unicodedata.normalize("NFC", value).casefold().split())

def package_preview(raw):
    """Parse explicit sales-unit text only. Never infer pack size from a promotion."""
    text = normalized_text(raw or "")
    out = {"raw": raw, "kind": "unknown", "dimension": None, "total": None,
           "count": None, "each": None, "quantity_basis": None}
    if text == "precio kg (a granel)":
        out.update(kind="bulk", dimension="g", quantity_basis="per_kg")
        return out
    def measure(number, unit):
        # A three-digit separator in grams/ml may be a thousands separator or decimal.
        if unit in ("g", "ml") and re.search(r"[.,]\d{3}$", number):
            return None
        dimension, factor = UNIT_SCALE[unit]
        value = Decimal(number.replace(",", ".")) * factor
        if not 0 < value <= 10000000 or value != value.to_integral_value():
            return None
        return dimension, int(value)
    pack = re.fullmatch(r"pack de (\d{1,4})\s*[x×]\s*" + MEASURE, text)
    if pack:
        count = int(pack[1])
        size = measure(pack[2], pack[3])
        if size and count > 0 and count * size[1] <= 10000000:
            out.update(kind="multipack", dimension=size[0], total=count * size[1],
                       count=count, each=size[1], quantity_basis="exact")
        return out
    single = re.fullmatch(MEASURE + r"\s*(?:(aprox\.|peso esc\.)\s*(?:/\s*)?)?unidad", text)
    if single:
        size = measure(single[1], single[2])
        if size:
            basis = {"aprox.": "approximate", "peso esc.": "drained"}.get(single[3], "exact")
            out.update(kind="single", dimension=size[0], total=size[1], count=1,
                       each=size[1], quantity_basis=basis)
        return out
    counted = re.fullmatch(r"pack de (\d{1,4}) (unidades?|cápsulas?|pares?)", text)
    if counted and int(counted[1]) > 0:
        dimension = {"unidad": "item", "unidades": "item", "cápsula": "capsule",
                     "cápsulas": "capsule", "par": "pair", "pares": "pair"}[counted[2]]
        out.update(kind="count_pack", dimension=dimension, count=int(counted[1]),
                   total=int(counted[1]), each=1, quantity_basis="exact")
        return out
    if re.fullmatch(r"(?:1\s+)?unidad(?:es)?|par", text):
        out.update(kind="unit_only", dimension="pair" if text == "par" else "item", count=1)
    return out

def identity_preview(fields, price, resolved_url):
    """Source identity and comparison hint, never a verified GTIN or product match."""
    if len(fields.get("name", [])) != 1 or any(len(v) != 1 for v in fields.values()):
        return None
    f = {k: v[0] for k, v in fields.items()}
    name = f["name"]
    if not name or len(name) > 250:
        return None
    brand = f.get("brand", "").strip()
    brand_key = normalized_text(re.sub(r"[®™]", "", brand))
    name_key = normalized_text(name)
    try:
        link = urljoin(resolved_url, f.get("url", "")) if f.get("url") else None
    except ValueError:
        link = None
    code = None
    if link and allowed(link):
        p = urlparse(link)
        if p.hostname in ("aldi.es", "www.aldi.es") and not p.query and not p.fragment:
            match = re.fullmatch(r"/(?:bal/)?producto/[^/]+-(\d{4,15})\.html", p.path)
            if match:
                code = match[1]
    if not code:
        link = None
    package = package_preview(price.get("sales_unit"))
    # A key only for exact measured or counted branded formats; variants remain in name.
    signature = None
    if brand_key and package["quantity_basis"] in ("exact", "drained"):
        signature = [brand_key, name_key, package["kind"], package["dimension"],
                     package["total"], package["count"], package["each"], package["quantity_basis"]]
    return {"name": name, "brand": brand or None, "name_key": name_key,
            "brand_key": brand_key or None, "retailer": "aldi",
            "retailer_product_id": code, "product_url": link, "gtin": None,
            "package": package, "comparison_hint": signature, "equivalence_verified": False,
            "publication_authorized": False}

def product_identity_index(pages):
    """Index retailer references separately from cross-retailer comparison hints."""
    index = {}
    for page in pages:
        for c in page["candidates"]:
            identity = c.get("identity_preview")
            if not identity or not identity["retailer_product_id"]:
                continue
            key = identity["retailer"] + ":" + identity["retailer_product_id"]
            entry = index.setdefault(key, {"retailer": identity["retailer"],
                "retailer_product_id": identity["retailer_product_id"], "observations": [],
                "equivalence_verified": False, "publication_authorized": False})
            entry["observations"].append({"identity": identity, "resolved_url": page.get("resolved_url", page["url"]),
                "sha256": page.get("sha256"), "date_preview": c.get("date_preview")})
    for entry in index.values():
        descriptors = {json.dumps([o["identity"]["brand_key"], o["identity"]["name_key"],
            {k:v for k,v in o["identity"]["package"].items() if k != "raw"},
            normalized_text(o["identity"]["package"]["raw"] or "") if o["identity"]["package"]["kind"] == "unknown" else None],
            sort_keys=True) for o in entry["observations"]}
        entry["descriptor_conflict"] = len(descriptors) > 1
    return list(index.values())

class ProductCards(HTMLParser):
    """Explicit product cards and Aldi's observed campaign/section boundary."""
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.stack = []
        self.cards = []
        self.hidden = 0

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag in ("script", "style", "template", "noscript"):
            self.hidden += 1
        if tag in ("area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"):
            return
        classes = set((attrs.get("class") or "").lower().split())
        frame = {"tag": tag, "parts": None}
        group = next((f["group"] for f in reversed(self.stack) if "group" in f), None)
        section = next((f["section"] for f in reversed(self.stack) if "section" in f), None)
        if not self.hidden:
            if "offers-tabs-filter-grid-heading" in classes:
                frame["group"] = {"headings": [], "heading_id": ""}
            if {"product-tile-grid", "section"} <= classes:
                frame["section"] = {"headings": [], "id": attrs.get("id") or ""}
            explicit = bool(classes & {"product-card", "product-tile", "product-item", "offer-card"}) or (attrs.get("itemtype") or "").rstrip("/").endswith("/Product")
            if explicit:
                frame.update(parts=[], card=True, card_group=group, card_section=section, price_fields={}, identity_fields={}, aldi_tile="product-tile" in classes)
            elif tag == "h2" and group is not None and section is None and (attrs.get("id") or "").startswith("Desde-el-"):
                frame.update(parts=[], heading=group, heading_id=attrs["id"])
            elif tag == "h5" and section is not None:
                frame.update(parts=[], heading=section)
        if not self.hidden and not explicit:
            card = next((f for f in reversed(self.stack) if f.get("card")), None)
            in_price = card is not None and any(f.get("price_section") for f in self.stack[self.stack.index(card)+1:])
            if card and card.get("aldi_tile"):
                if "product-tile__content__lower__wrapper__price-section" in classes:
                    frame["price_section"] = True
                matches = classes & ALDI_PRICE_FIELDS.keys()
                if in_price and len(matches) == 1:
                    frame.update(parts=[], field=ALDI_PRICE_FIELDS[next(iter(matches))], field_target=card["price_fields"])
                identities = classes & IDENTITY_FIELDS.keys()
                if not in_price and len(identities) == 1:
                    frame.update(parts=[], field=IDENTITY_FIELDS[next(iter(identities))], field_target=card["identity_fields"])
                if not in_price and tag == "a" and "product-tile__action" in classes and attrs.get("href"):
                    card["identity_fields"].setdefault("url", []).append(attrs["href"])
        self.stack.append(frame)

    def handle_endtag(self, tag):
        if tag in ("script", "style", "template", "noscript"):
            self.hidden = max(0, self.hidden - 1)
        for i in range(len(self.stack)-1, -1, -1):
            if self.stack[i]["tag"] == tag:
                closed = self.stack[i:]
                del self.stack[i:]
                for frame in closed:
                    if frame["parts"] is None:
                        continue
                    value = " ".join(" ".join(frame["parts"]).split())
                    if frame.get("card"):
                        self.cards.append((value, frame.get("card_group"), frame.get("card_section"), frame["price_fields"], frame["identity_fields"]))
                    elif "field" in frame:
                        frame["field_target"].setdefault(frame["field"], []).append(value)
                    elif "heading" in frame:
                        frame["heading"]["headings"].append(value)
                        if "heading_id" in frame:
                            frame["heading"]["heading_id"] = frame["heading_id"]
                break

    def handle_data(self, data):
        if not self.hidden:
            for frame in reversed(self.stack):
                if frame["parts"] is not None:
                    frame["parts"].append(data)
                    if "field" not in frame:
                        break



def additional_retailer(url):
    if not url or not allowed(url):
        return None
    p=urlparse(url)
    if p.hostname in ("lidl.es","www.lidl.es") and p.path in (
        "/c/store/ofertas-semanales/a10089449","/c/store/super-finde/a10089450"):
        return "lidl"
    if p.hostname=="supermercado.eroski.es" and p.path.rstrip("/")=="/en/supermarket/filter/offers":
        return "eroski"
    return None

RETAIL_FIELDS={
    "lidl":{"product-grid-box__title":"name","product-grid-box__brand":"brand",
        "ods-price__value":"displayed","ods-price__stroke-price":"crossed_out",
        "ods-price__footer":"size","ods-price__box-content-text-el":"promotion",
        "ods-price__lidl-plus-hint":"membership","ods-badge__label":"channel"},
    "eroski":{"product-title-link":"name","price-offer-now":"displayed",
        "price-offer-now-euro":"currency","price-before":"crossed_out",
        "quantity-price":"base_price","product-offer":"promotion","promooffer":"extra_promo",
        "free-delivery":"delivery","combine":"combine"}
}

class RetailCards(HTMLParser):
    """Bound fields to one observed product tile, not advertisements or scripts."""
    VOID={"area","base","br","col","embed","hr","img","input","link","meta","param","source","track","wbr"}
    HIDDEN={"script","style","template","noscript"}
    def __init__(self, retailer):
        super().__init__(convert_charrefs=True)
        self.retailer=retailer
        self.stack=[]
        self.cards=[]
        self.centres=[]
    def handle_starttag(self,tag,attrs):
        if tag in self.VOID:
            return
        attrs=dict(attrs)
        cls=set((attrs.get("class") or "").lower().split())
        frame={"tag":tag,"hidden":tag in self.HIDDEN,"parts":None}
        if not frame["hidden"] and not any(f["hidden"] for f in self.stack):
            root=({"odsc-tile","product-grid-box"} <= cls if self.retailer=="lidl"
                  else {"product-item","big-item"} <= cls)
            card=next((f["card"] for f in reversed(self.stack) if "card" in f),None)
            if root:
                frame["card"]={}
            elif card is not None:
                matches=cls & RETAIL_FIELDS[self.retailer].keys()
                if len(matches)==1:
                    frame.update(parts=[],key=RETAIL_FIELDS[self.retailer][next(iter(matches))],target=card)
                if self.retailer=="lidl" and "ods-price--lidl-plus" in cls:
                    card.setdefault("membership_marker",[]).append("Lidl Plus")
                link_class="odsc-tile__link" if self.retailer=="lidl" else "product-title-link"
                if tag=="a" and link_class in cls and attrs.get("href"):
                    card.setdefault("url",[]).append(attrs["href"])
            elif self.retailer=="eroski" and "offer-shop-name" in cls:
                frame.update(parts=[],key="centre")
        self.stack.append(frame)
    def handle_startendtag(self,tag,attrs):
        if tag not in self.VOID:
            self.handle_starttag(tag,attrs)
            self.handle_endtag(tag)
    def handle_data(self,data):
        if not any(f["hidden"] for f in self.stack):
            for f in self.stack:
                if f["parts"] is not None:
                    f["parts"].append(data)
    def handle_endtag(self,tag):
        for i in range(len(self.stack)-1,-1,-1):
            if self.stack[i]["tag"]==tag:
                closed=self.stack[i:]
                del self.stack[i:]
                for f in reversed(closed):
                    if f["parts"] is not None:
                        value=" ".join(" ".join(f["parts"]).split())
                        if value:
                            if f["key"]=="centre":
                                self.centres.append(value)
                            else:
                                f["target"].setdefault(f["key"],[]).append(value)
                    if "card" in f and f is closed[0]:
                        self.cards.append(f["card"])
                break

def foreign_package(retailer, raw):
    t=normalized_text(raw or "")
    if retailer=="lidl":
        if re.fullmatch(MEASURE,t):
            return package_preview(t+" unidad")
        units=re.fullmatch(r"(\d{1,4})\s*uds\.?",t)
        if units:
            return package_preview("pack de "+units[1]+" unidades")
    elif retailer=="eroski":
        t=re.sub(r"\blitros?\b","l",t)
        single=re.fullmatch(r"(?:frasco|lata|botella|paquete|tableta|caja|bote|bolsa|tarrina)\s+"+MEASURE,t)
        if single:
            return package_preview(single[1]+" "+single[2]+" unidad")
        pack=re.fullmatch(r"pack(?: lata| botellín)?\s+(\d{1,4})\s*[x×]\s*"+MEASURE,t)
        if pack:
            return package_preview("pack de "+pack[1]+" x "+pack[2]+" "+pack[3])
        count=re.fullmatch(r"caja\s+(\d{1,4})\s+cápsulas",t)
        if count:
            return package_preview("pack de "+count[1]+" cápsulas")
    return package_preview(raw)

def retailer_identity(retailer,f,url,package):
    try:
        link=urljoin(url,f["url"])
    except (ValueError, KeyError):
        return None
    if not allowed(link):
        return None
    p=urlparse(link)
    if p.query or p.fragment:
        return None
    if retailer=="lidl" and p.hostname in ("lidl.es","www.lidl.es"):
        match=re.fullmatch(r"/p/[^/]+/p(\d{5,15})",p.path)
    elif retailer=="eroski" and p.hostname=="supermercado.eroski.es":
        match=re.fullmatch(r"/en/productdetail/(\d{3,15})-[^/]+/",p.path)
    else:
        return None
    if not match:
        return None
    name=f["name"]
    brand=f.get("brand")
    brand_key=normalized_text(re.sub(r"[®™]","",brand or "")) or None
    name_key=normalized_text(name)
    hint=None
    if brand_key and package["quantity_basis"]=="exact":
        hint=[brand_key,name_key,package["kind"],package["dimension"],package["total"],
              package["count"],package["each"],package["quantity_basis"]]
    return {"name":name,"brand":brand,"name_key":name_key,"brand_key":brand_key,
            "retailer":retailer,"retailer_product_id":match[1],"product_url":link,"gtin":None,
            "package":package,"comparison_hint":hint,"equivalence_verified":False,"publication_authorized":False}

def explicit_euro(value):
    m=re.fullmatch(r"(\d{1,4}[,.]\d{2})\s*€",value)
    return semantic_cents(m[1]) if m else None

def extract_retail_cards(html,url):
    retailer=additional_retailer(url)
    if not retailer:
        return []
    parser=RetailCards(retailer)
    parser.feed(html)
    rows=[]
    for fields in parser.cards:
        if any(len(fields.get(k,[]))!=1 for k in ("name","url","displayed")):
            continue
        if any(len(v)!=1 for k,v in fields.items() if k not in ("promotion","extra_promo","delivery","combine","channel","membership_marker")):
            continue
        f={k:" | ".join(v) for k,v in fields.items()}
        if not f["name"] or len(f["name"])>250:
            continue
        if retailer=="lidl":
            displayed=explicit_euro(f["displayed"])
            crossed=explicit_euro(f.get("crossed_out",""))
            if "crossed_out" in f and crossed is None:
                continue
            if f.get("channel")!="En tienda":
                continue
            size=f.get("size","")
            badge=f.get("promotion","")
            conditional=bool(f.get("membership") or f.get("membership_marker") or
                (badge and not (re.fullmatch(r"-\d{1,2}%",badge) or badge=="SUPERPRECIO")))
        else:
            displayed=semantic_cents(f["displayed"]) if f.get("currency")=="€" else None
            crossed=explicit_euro(f.get("crossed_out",""))
            # Preserve the title; only parse the last comma-delimited format, including decimal commas.
            size=re.split(r",\s+", f["name"])[-1] if re.search(r",\s+", f["name"]) else ""
            conditional=any(f.get(k) for k in ("promotion","extra_promo","delivery","combine"))
        if displayed is None:
            continue
        package=foreign_package(retailer,size)
        identity=retailer_identity(retailer,f,url,package)
        if not identity:
            continue
        base=re.fullmatch(r"1 (KILO|LITRO|UNIDAD) A (\d{1,4}[,.]\d{2})\s*€",f.get("base_price",""),re.I)
        base_unit={"kilo":"kg","litro":"l","unidad":"unidad"}.get(base[1].lower()) if base else None
        base_cents=semantic_cents(base[2]) if base else None
        raw=dict(f)
        if base:
            raw["base_price"]=base_unit+" = "+base[2]
        price={"currency":"EUR","displayed_cents":displayed,"crossed_out_cents":crossed,
               "offer_price_cents":displayed if not conditional and (crossed is None or crossed>displayed) else None,
               "price_basis":"selling_unit","sales_unit":size or None,"approximate_quantity":False,
               "base_price_cents":base_cents,"base_price_unit":base_unit,"conditional_or_footnoted":conditional,
               "raw_fields":raw,"publication_authorized":False}
        centre=parser.centres[0] if retailer=="eroski" and len(parser.centres)==1 else None
        evidence=" | ".join(f[k] for k in ("brand","name","size","displayed","currency","crossed_out","base_price","promotion","membership","extra_promo","delivery","combine","channel") if f.get(k))
        row={"kind":"html_product_card","status":"needs_review","scope":"unknown","valid_from":None,"valid_until":None,
             "evidence":evidence,"price_tokens":PRICE.findall(evidence),"amount_tokens":AMOUNT.findall(evidence),
             "structured_price_preview":price,"identity_preview":identity,
             "source_context_preview":{"retailer":retailer,"channel":"in_store" if retailer=="lidl" else "online",
                 "centre_heading":centre,"local_scope_verified":False,"publication_authorized":False}}
        rows.append(row)
    return list({(x["identity_preview"]["retailer_product_id"],x["evidence"]):x for x in rows}.values())[:300]

def extract(html, resolved_url=None):
    if additional_retailer(resolved_url):
        return extract_retail_cards(html,resolved_url)
    parser = Evidence()
    parser.feed(html)
    lines = [" ".join(x.split()) for x in "".join(parser.chunks).splitlines()]
    result = []
    for line in lines:
        if not (8 <= len(line) <= 500):
            continue
        prices = PRICE.findall(line)
        if not prices:
            continue
        result.append({"evidence": line, "price_tokens": prices, "amount_tokens": AMOUNT.findall(line), "status": "needs_review", "scope": "unknown", "valid_from": None, "valid_until": None})
    cards = ProductCards()
    cards.feed(html)
    card_rows = {}
    for line, group, section, fields, identities in cards.cards:
        prices = PRICE.findall(line)
        structured = structured_price(fields) if aldi_offer_url(resolved_url) else None
        if (prices or structured) and 8 <= len(line) <= 500:
            row = {"evidence": line, "price_tokens": prices, "amount_tokens": AMOUNT.findall(line), "status": "needs_review", "scope": "unknown", "valid_from": None, "valid_until": None, "kind": "html_product_card"}
            if structured:
                row["structured_price_preview"] = structured
                identity = identity_preview(identities, structured, resolved_url)
                if identity:
                    row["identity_preview"] = identity
            preview = dated_section(group, section)
            if preview:
                row["date_preview"] = preview
            key = (line, preview["start"] if preview else None, preview["end"] if preview else None, preview["section_id"] if preview else None, json.dumps(structured, sort_keys=True) if structured else None, json.dumps(row.get("identity_preview"), sort_keys=True))
            card_rows[key] = row
    card_texts = {key[0] for key in card_rows}
    plain = {x["evidence"]: x for x in result if x["evidence"] not in card_texts}
    # Prioritize complete cards so loose price fragments cannot exhaust the cap.
    return (list(card_rows.values()) + list(plain.values()))[:300 if aldi_offer_url(resolved_url) else 100]

def promotion_preview(candidate):
    """Recognize explicit first/second-unit prices, without inferring validity."""
    if candidate.get("kind") != "html_product_card":
        return None
    text = candidate["evidence"]
    a = re.findall(r"1ª\s+unidad\s+a\s+(\d{1,4}[,.]\d{2})\s*€", text, re.I)
    b = re.findall(r"2ª\s+unidad\s+a\s+(\d{1,4}[,.]\d{2})\s*€", text, re.I)
    if len(a) != 1 or len(b) != 1:
        return None
    def cents(v):
        whole, fraction = v.replace(",", ".").split(".")
        return int(whole)*100+int(fraction)
    first, second = cents(a[0]), cents(b[0])
    if not 0 < second < first:
        return None
    return {"kind": "explicit_second_unit", "first_cents": first,
            "second_cents": second, "pair_total_cents": first+second,
            "pair_savings_cents": first-second, "required_units": 2,
            "currency": "EUR", "publication_authorized": False,
            "scope": "unknown", "valid_from": None, "valid_until": None}


RATE_UNITS = {"g": ("kg", 1000), "ml": ("l", 1000), "item": ("unit", 1),
              "capsule": ("capsule", 1), "pair": ("pair", 1)}

def money_ratio(numerator, denominator):
    """Preserve exact rational cents; round only the display amount, half up."""
    return {"numerator_cents": numerator, "denominator": denominator,
            "rounded_cents": (2*numerator + denominator)//(2*denominator)}

def purchase_scenario(kind, cents, packages, package):
    """A minimum purchase, not a quoted actual checkout or a cross-store match."""
    bulk = package["kind"] == "bulk"
    dimension, total = package["dimension"], package["total"]
    if package["kind"] == "unit_only":
        total = 1
    if bulk:
        total = 1000
    rate = None
    if dimension in RATE_UNITS and total and total > 0:
        unit, factor = RATE_UNITS[dimension]
        rate = {"unit": unit, **money_ratio(cents*factor, total*packages)}
    return {"kind": kind, "minimum_packages": None if bulk else packages,
            "reference_cost_cents": cents, "reference_purchase_grams": 1000 if bulk else None,
            "average_package_price": None if bulk else money_ratio(cents, packages),
            "normalized_rate": rate, "quantity_basis": package["quantity_basis"],
            "estimated_or_variable": package["quantity_basis"] == "approximate"}

def check_advertised_rate(price, package):
    """Check against the displayed amount, NOT the mean of a two-item offer."""
    raw = price["raw_fields"].get("base_price")
    value = price.get("base_price_cents")
    if not raw:
        return {"status": "not_advertised"}
    unit = normalized_text(price.get("base_price_unit") or "")
    dim, total = package["dimension"], package["total"]
    if package["kind"] == "bulk":
        total = 1000
    elif package["kind"] == "unit_only":
        total = 1
    unit_map = {"kg": ("g",1000), "g": ("g",1), "l": ("ml",1000),
                "ml": ("ml",1), "100-ml": ("ml",100), "100-g": ("g",100),
                "capsula": ("capsule",1), "cápsula": ("capsule",1), "par": ("pair",1),
                "unidad": ("item",1)}
    if not value:
        return {"status": "unparsed_advertised_rate", "raw": raw}
    if unit == "unidad" and dim in ("g","ml") and package["kind"] == "single":
        expected = price["displayed_cents"]
    elif unit in unit_map and total and unit_map[unit][0] == dim:
        expected = money_ratio(price["displayed_cents"]*unit_map[unit][1],total)["rounded_cents"]
    else:
        return {"status": "incompatible_or_unknown_basis", "raw": raw}
    status = ("approximate_quantity" if package["quantity_basis"] == "approximate" else
              "matches" if expected == value else "mismatch")
    return {"status": status, "raw": raw, "advertised_cents": value,
            "calculated_cents": expected, "difference_cents": value-expected,
            "basis": unit, "uses_displayed_price_not_promotion_average": True}

def economic_preview(candidate):
    """Review-only normalized unit cost and explicit minimum-purchase scenarios."""
    price = candidate.get("structured_price_preview")
    identity = candidate.get("identity_preview")
    if not price or not identity:
        return None
    package = identity["package"]
    raw = price["raw_fields"]
    scenarios = []
    reasons = []
    savings = None
    condition = "ordinary"
    if not price["conditional_or_footnoted"] and price["offer_price_cents"] is not None:
        scenarios.append(purchase_scenario("ordinary", price["offer_price_cents"], 1, package))
    else:
        condition = "unsupported_or_footnoted"
        # Exact explicit terms only; the "2x1 €" badge is not a free-unit claim.
        extra = normalized_text(raw.get("additional_info",""))
        promo = normalized_text(raw.get("promotion",""))
        second = promotion_preview({"kind":"html_product_card","evidence":extra})
        second_shape = re.fullmatch(r"1ª unidad a \d{1,4}[,.]\d{2}\s*€ 2ª unidad a \d{1,4}[,.]\d{2}\s*€(?: pvp/medio \d{1,4}[,.]\d{2}\s*€)?(?: pvp medio calculado \d{1,4}[,.]\d{2}\s*€\.?)?", extra)
        percent = re.fullmatch(r"2ª ud al -(\d{1,2})%", promo)
        footnote = any("*" in str(v) for v in raw.values())
        if (not footnote and percent and second_shape and second
            and 0 < int(percent[1]) < 100 and price["price_basis"] == "selling_unit"
            and second["first_cents"] == price["crossed_out_cents"]
            and second["second_cents"] == price["displayed_cents"]
            and abs(second["second_cents"]*100 - second["first_cents"]*(100-int(percent[1]))) <= 100):
            condition = "explicit_second_unit"
            scenarios.append(purchase_scenario("one_package", second["first_cents"], 1, package))
            scenarios.append(purchase_scenario("two_packages", second["pair_total_cents"], 2, package))
            savings = second["pair_savings_cents"]
        elif not footnote and re.fullmatch(r"2x1\s*€", promo) and price["price_basis"] == "selling_unit":
            pair = re.fullmatch(r"unidad a (\d{1,4}[,.]\d{2})\s*€ comprando 2 s[oó]lo a (\d{1,4}[,.]\d{2})\s*€",extra)
            if pair and semantic_cents(pair[1]) == price["displayed_cents"] and semantic_cents(pair[2]) == 2*price["displayed_cents"]:
                condition = "explicit_pair_total"
                scenarios.append(purchase_scenario("two_packages", semantic_cents(pair[2]), 2, package))
        if not scenarios:
            reasons.append("conditional_price_not_safely_resolved")
    displayed_reference_rate = purchase_scenario("displayed_reference_only", price["displayed_cents"], 1, package)["normalized_rate"]
    check = check_advertised_rate(price, package)
    if check["status"] in ("mismatch","incompatible_or_unknown_basis","unparsed_advertised_rate"):
        reasons.append("advertised_rate_requires_review")
    if not any(s["normalized_rate"] for s in scenarios):
        reasons.append("no_normalizable_rate")
    if package["quantity_basis"] == "approximate":
        reasons.append("approximate_quantity")
    if package["quantity_basis"] == "drained":
        reasons.append("drained_weight_not_net_weight")
    if candidate.get("temporal_status","unknown") != "within_advertised_period":
        reasons.append("not_current_or_unknown_period")
    if not identity.get("retailer_product_id"):
        reasons.append("missing_retailer_reference")
    return {"currency":"EUR", "condition":condition, "scenarios":scenarios,
            "pair_savings_vs_two_single_packages_cents":savings, "advertised_rate_check":check,
            "displayed_reference_rate":displayed_reference_rate,
            "review_reasons":reasons, "publication_authorized":False, "equivalence_verified":False,
            "checkout_verified":False, "scope":"unknown",
            "rate_comparable_for_review": bool(scenarios and not reasons)}

def review_priority(candidate):
    """Triage only, not a price parser or publication decision."""
    evidence = candidate["evidence"]
    prices = candidate["price_tokens"]
    amounts = candidate["amount_tokens"]
    reasons = []
    if re.search(r"\b(?:carrito|cesta de la compra|subtotal|total a pagar)\b", evidence, re.I):
        reasons.append("basket_or_checkout_text")
    structured = candidate.get("structured_price_preview")
    if structured:
        if structured["conditional_or_footnoted"]:
            reasons.append("structured_conditional_price")
        if structured["offer_price_cents"] is None:
            reasons.append("structured_price_basis_or_conditions_require_review")
        if structured["price_basis"] == "kg_bulk":
            reasons.append("bulk_price_per_kg")
        if structured["approximate_quantity"]:
            reasons.append("approximate_quantity")
    elif len(prices) != 1:
        reasons.append("multiple_prices")
    if len(amounts) != 1:
        reasons.append("missing_or_multiple_amounts")
    if re.search(r"\b(?:desde|hasta|ahorra|descuento|cup[oó]n|club|tarjeta|segunda|gratis|env[ií]o|pedido m[ií]nimo)\b|\d\s*%|\b\d\s*[x×]\s*\d\b", evidence, re.I):
        reasons.append("conditions_or_promotion")
    if re.search(r"€\s*/\s*(?:kg|g|l|ml|ud)|(?:kg|g|l|ml|ud)\s*/\s*€", evidence, re.I):
        reasons.append("unit_price")
    if not re.search(r"[a-záéíóúñ]{3,}", PRICE.sub("", AMOUNT.sub("", evidence)), re.I):
        reasons.append("missing_product_text")
    return {"priority": "manual_first" if not reasons else "ambiguous", "reasons": reasons, "publication_authorized": False}

def extract_pdf(raw):
    """Page-local text only; scanned or ambiguous pages require human review."""
    if not raw.startswith(b"%PDF-"):
        raise ValueError("invalid PDF header")
    with tempfile.TemporaryDirectory() as tmp:
        path = Path(tmp) / "leaflet.pdf"
        path.write_bytes(raw)
        output = subprocess.run(["pdftotext", "-f", "1", "-l", "30", "-layout", str(path), "-"],
                                check=True, capture_output=True, timeout=30).stdout
        if len(output) > 2000000:
            raise ValueError("PDF text too large")
    result = []
    for page, text in enumerate(output.decode("utf-8", errors="replace").split("\f"), 1):
        for line in text.splitlines():
            # Never join across columns or pages; preserve raw line as evidence.
            for fragment in re.split(r"\s{3,}", line.strip()):
                fragment = " ".join(fragment.split())
                prices = PRICE.findall(fragment)
                if prices and 8 <= len(fragment) <= 500:
                    result.append({"evidence": fragment, "price_tokens": prices, "amount_tokens": AMOUNT.findall(fragment), "status": "needs_review", "scope": "unknown", "valid_from": None, "valid_until": None, "page": page, "kind": "pdf_text"})
    return result[:300]

def deduplicate(pages):
    """Group review evidence; source labels never prove store applicability."""
    groups = {}
    for p in pages:
        brand = p["store_source"].split()[0].casefold()
        for candidate in p["candidates"]:
            identity = candidate.get("identity_preview") or {}
            key = (brand, " ".join(candidate["evidence"].casefold().split()), identity.get("retailer_product_id"))
            g = groups.setdefault(key, {"chain": brand, "evidence": candidate["evidence"], "occurrences": [], "publication_authorized": False, "scope": "unknown", "valid_from": None, "valid_until": None})
            g["occurrences"].append({"store_source": p["store_source"], "url": p["url"], "resolved_url": p.get("resolved_url", p["url"]), "sha256": p.get("sha256"), "page": candidate.get("page"), "date_preview": candidate.get("date_preview"), "structured_price_preview": candidate.get("structured_price_preview"), "identity_preview": candidate.get("identity_preview"), "economic_preview": candidate.get("economic_preview"), "source_context_preview": candidate.get("source_context_preview"), "temporal_status": candidate.get("temporal_status", "unknown")})
            if candidate.get("promotion_preview"):
                g["promotion_preview"] = candidate["promotion_preview"]
    for g in groups.values():
        occurrences = g["occurrences"]
        urls = {x["resolved_url"] for x in occurrences}
        hashes = {x["sha256"] for x in occurrences if x["sha256"]}
        labels = {x["store_source"] for x in occurrences}
        g["provenance"] = {
            "distinct_resolved_urls": len(urls),
            "distinct_document_hashes": len(hashes),
            "source_labels": sorted(labels),
            "shared_document": len(occurrences) > len(urls) or (all(x["sha256"] for x in occurrences) and len(occurrences) > len(hashes)),
            "local_scope_verified": False,
            "note": "Source labels describe discovery, not geographic applicability. Document counts are not independent confirmations."
        }
    return list(groups.values())

def select_pages(sources, limit=45, per_source=3):
    """Round-robin by source; never treat stale links as fresh evidence."""
    queues = []
    for source in sources:
        urls = [source["url"]]
        if source.get("status") in ("baseline", "unchanged", "possible_change"):
            urls += source.get("links", [])
        unique = list(dict.fromkeys(urldefrag(u)[0] for u in urls if allowed(u)))
        queues.append((source["store"], deque(unique[:per_source])))
    selected = []
    while queues and len(selected) < limit:
        remaining = []
        for store, q in queues:
            if q and len(selected) < limit:
                selected.append((store, q.popleft()))
            if q:
                remaining.append((store, q))
        queues = remaining
    return selected

def main():
    report = json.loads((ROOT / "data/market-source-status.json").read_text())
    opener = build_opener(SafeRedirect())
    pages = []
    today = datetime.now(ZoneInfo("Europe/Madrid")).date()
    for store, url in select_pages(report["sources"]):
        row = {"store_source": store, "url": url, "candidates": []}
        try:
            with opener.open(Request(url, headers={"User-Agent": "MiCocinaCatalogMonitor/1.0"}), timeout=8) as response:
                if not allowed(response.geturl()):
                    raise ValueError("invalid destination")
                row["resolved_url"] = urldefrag(response.geturl())[0]
                content_type = response.headers.get("Content-Type", "").lower()
                if "application/pdf" in content_type:
                    raw = response.read(15000001)
                    if len(raw) > 15000000:
                        raise ValueError("PDF too large")
                    row["sha256"] = hashlib.sha256(raw).hexdigest()
                    row["candidates"] = extract_pdf(raw)
                    for candidate in row["candidates"]:
                        candidate["review"] = {"priority": "ambiguous", "reasons": ["pdf_layout_requires_visual_review"], "publication_authorized": False}
                    row["status"] = "review_candidates" if row["candidates"] else "pdf_requires_visual_review"
                elif "html" not in content_type:
                    row["status"] = "unsupported_content"
                else:
                    raw = response.read(2000001)
                    if len(raw) > 2000000:
                        raise ValueError("page too large")
                    row["sha256"] = hashlib.sha256(raw).hexdigest()
                    if additional_retailer(url) and not additional_retailer(row["resolved_url"]):
                        row["candidates"] = []
                        row["adapter_status"] = "redirected_outside_supported_catalogue"
                    else:
                        row["candidates"] = extract(raw.decode(response.headers.get_content_charset() or "utf-8", errors="replace"), row["resolved_url"])
                    for candidate in row["candidates"]:
                        candidate["review"] = review_priority(candidate)
                        candidate["temporal_status"] = temporal_status(candidate.get("date_preview"), today)
                        preview = promotion_preview(candidate)
                        if preview is not None:
                            candidate["promotion_preview"] = preview
                        economics = economic_preview(candidate)
                        if economics is not None:
                            candidate["economic_preview"] = economics
                    row["status"] = "review_candidates" if row["candidates"] else "no_text_prices"
                    if additional_retailer(row["resolved_url"]):
                        row["adapter_status"] = "cards_extracted" if row["candidates"] else "no_cards_in_http_response"
        except Exception as exc:
            row.update(status="unavailable", error=type(exc).__name__)
            if additional_retailer(url):
                row["adapter_status"] = "http_access_unavailable"
        pages.append(row)
    result = {"schema": 2, "coverage": dict(Counter(p["store_source"] for p in pages)), "review_counts": dict(Counter(c["review"]["priority"] for p in pages for c in p["candidates"])), "checked_at": datetime.now(timezone.utc).isoformat(), "note": "Unverified text evidence only. No prices or geographic claims are published.", "pages": pages, "review_groups": deduplicate(pages), "product_identity_index": product_identity_index(pages), "economic_review_counts": dict(Counter(c["economic_preview"]["condition"] for p in pages for c in p["candidates"] if c.get("economic_preview")))}
    (ROOT / "data/market-publication-candidates.json").write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n")
    print(json.dumps({"pages": len(pages), "unique_review_groups": len(result["review_groups"]), "candidates": sum(len(p["candidates"]) for p in pages), "statuses": {s: sum(p["status"] == s for p in pages) for s in sorted({p["status"] for p in pages})}}))


if __name__ == "__main__":
    import argparse
    cli=argparse.ArgumentParser()
    cli.add_argument("--rendered-html", type=Path)
    cli.add_argument("--source-url")
    args=cli.parse_args()
    if args.rendered_html:
        if not (aldi_offer_url(args.source_url) or additional_retailer(args.source_url)):
            cli.error("A supported official source URL is required")
        if args.rendered_html.stat().st_size>10000000:
            cli.error("Rendered HTML input is too large")
        rows=extract(args.rendered_html.read_text(encoding="utf-8"),args.source_url)
        for candidate in rows:
            candidate["temporal_status"]=temporal_status(candidate.get("date_preview"),datetime.now(ZoneInfo("Europe/Madrid")).date())
            candidate["review"]=review_priority(candidate)
            promo=promotion_preview(candidate)
            if promo:
                candidate["promotion_preview"]=promo
            economics=economic_preview(candidate)
            if economics:
                candidate["economic_preview"]=economics
        print(json.dumps({"source_url":args.source_url,"review_only":True,"candidates":rows},ensure_ascii=False,indent=2))
    else:
        main()

