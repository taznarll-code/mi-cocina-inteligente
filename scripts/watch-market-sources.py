"""Detect source-page changes, not verified new offers. Standard library only."""
import hashlib
import json
import re
from datetime import datetime, timezone
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.parse import urljoin, urlparse
from html.parser import HTMLParser

root = Path(__file__).resolve().parents[1]
target = root / "data/market-source-status.json"
old = json.loads(target.read_text(encoding="utf-8")) if target.exists() else {}
previous = {x["store"]: x for x in old.get("sources", [])}
sources = {
    "Aldi": "https://www.aldi.es/ofertas.html",
    "Aldi Baleares Ofertas": "https://www.aldi.es/bal/ofertas.html",
    "Aldi Baleares Folletos": "https://www.aldi.es/bal/folleto.html",
    "Lidl": "https://www.lidl.es/c/store/ofertas-semanales/a10089449",
    "Lidl Súper finde": "https://www.lidl.es/c/store/super-finde/a10089450",
    "Eroski Ofertas online": "https://supermercado.eroski.es/en/supermarket/filter/offers/",
    "Carrefour": "https://www.carrefour.es/",
    "Eroski": "https://supermercado.eroski.es/",
    "Alcampo": "https://www.compraonline.alcampo.es/",
    "Mercadona": "https://www.mercadona.es/",
    "Eroski Palma Indioteria": "https://www.eroski.es/localizador-de-tiendas/supermercado/baleares/palma/eroskicity-indioteria/",
    "Eroski Palma Son Moix": "https://www.eroski.es/localizador-de-tiendas/supermercado/baleares/palma/eroskicenter-son-moix/",
    "Lidl Palma Aragón": "https://www.lidl.es/s/es-ES/tiendas/palma-de-mallorca/c-aragon-201/",
    "Lidl Palma México": "https://www.lidl.es/s/es-ES/tiendas/palma-de-mallorca/avda-de-mexico-5/",
    "Carrefour Palma": "https://www.carrefour.es/tiendas-carrefour/hipermercados/carrefour/palma.aspx",
    "Eroski Palma Coll II": "https://www.eroski.es/localizador-de-tiendas/supermercado/baleares/palma/eroskicenter-coll-ii/",
    "Eroski Palma Eusebio Estada": "https://www.eroski.es/localizador-de-tiendas/supermercado/baleares/palma/eroskicenter-eusebio-estada/",
    "Aldi Palma Carretera Militar": "https://www.aldi.es/encuentra-tu-supermercado/palma/carretera-militar-199/5865811.html",
    "Carrefour Porto Pi": "https://www.carrefour.es/tiendas-carrefour/hipermercados/carrefour/porto_pi.aspx",
}
class Links(HTMLParser):
    def __init__(self):
        super().__init__()
        self.links = set()
    def handle_starttag(self, tag, attrs):
        if tag == "a":
            href = dict(attrs).get("href") or ""
            if re.search(r"folleto|catalogo|catálogo|oferta|\.pdf(?:\?|$)", href, re.I):
                self.links.add(href)
results = []
now = datetime.now(timezone.utc).isoformat()
for store, url in sources.items():
    prior = previous.get(store, {})
    row = {"store": store, "url": url, "checked_at": now}
    try:
        req = Request(url, headers={"User-Agent": "MiCocinaCatalogMonitor/1.0"})
        with urlopen(req, timeout=15) as response:
            raw = response.read(4000001)
            if len(raw) > 4000000:
                raise ValueError("page too large")
            if "html" not in response.headers.get("Content-Type", "").lower():
                raise ValueError("not HTML")
            parser = Links()
            parser.feed(raw.decode(response.headers.get_content_charset() or "utf-8", errors="replace"))
            links = sorted({urljoin(response.geturl(), x) for x in parser.links if urlparse(urljoin(response.geturl(), x)).scheme == "https"})
        if not links:
            raise ValueError("no catalog links detected")
        digest = hashlib.sha256(json.dumps(links, ensure_ascii=False).encode()).hexdigest()
        row.update({"fingerprint": digest, "links": links, "status": "baseline" if not prior.get("fingerprint") else "unchanged" if digest == prior["fingerprint"] else "possible_change", "last_success": now})
    except Exception as exc:
        row.update({k: prior[k] for k in ("fingerprint", "links", "last_success") if k in prior})
        row.update({"status": "unavailable", "error": type(exc).__name__})
    results.append(row)
target.write_text(json.dumps({"schema": 1, "note": "Link changes are candidates only; prices and local availability require verification.", "sources": results}, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print([(x["store"], x["status"]) for x in results])
