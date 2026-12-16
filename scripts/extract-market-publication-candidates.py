"""Extract review-only price evidence from public HTML; never update the price catalogue."""
import json
import re
from datetime import datetime, timezone
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlparse, urldefrag
from urllib.request import Request, urlopen, HTTPRedirectHandler, build_opener

ROOT = Path(__file__).resolve().parents[1]
DOMAINS = ("aldi.es", "lidl.es", "eroski.es", "carrefour.es", "alcampo.es", "mercadona.es")
PRICE = re.compile(r"(?<![\d.,])(?:\d{1,4}[,.]\d{2})\s*€|€\s*\d{1,4}[,.]\d{2}(?![\d.,])")
AMOUNT = re.compile(r"\b\d+(?:[,.]\d+)?\s*(?:kg|g|ml|cl|l|ud|unidades?)\b", re.I)

def allowed(url):
    p = urlparse(url)
    return p.scheme == "https" and not p.username and not p.password and p.port in (None, 443) and any(p.hostname == d or (p.hostname or "").endswith("." + d) for d in DOMAINS)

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

def extract(html):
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
    return list({x["evidence"]: x for x in result}.values())[:100]

def main():
    report = json.loads((ROOT / "data/market-source-status.json").read_text())
    opener = build_opener(SafeRedirect())
    pages = []
    seen = set()
    for source in report["sources"]:
        if source.get("status") not in ("baseline", "unchanged", "possible_change"):
            continue
        for raw in [source["url"], *source.get("links", [])]:
            url = urldefrag(raw)[0]
            key = (source["store"], url)
            if key in seen or not allowed(url) or len(pages) >= 24:
                continue
            seen.add(key)
            row = {"store_source": source["store"], "url": url, "candidates": []}
            try:
                with opener.open(Request(url, headers={"User-Agent": "MiCocinaCatalogMonitor/1.0"}), timeout=8) as response:
                    if not allowed(response.geturl()):
                        raise ValueError("invalid destination")
                    if "html" not in response.headers.get("Content-Type", "").lower():
                        row["status"] = "unsupported_content"
                    else:
                        raw = response.read(2000001)
                        if len(raw) > 2000000:
                            raise ValueError("page too large")
                        row["candidates"] = extract(raw.decode(response.headers.get_content_charset() or "utf-8", errors="replace"))
                        row["status"] = "review_candidates" if row["candidates"] else "no_text_prices"
            except Exception as exc:
                row.update(status="unavailable", error=type(exc).__name__)
            pages.append(row)
    result = {"schema": 1, "checked_at": datetime.now(timezone.utc).isoformat(), "note": "Unverified text evidence only. No prices or geographic claims are published.", "pages": pages}
    (ROOT / "data/market-publication-candidates.json").write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n")
    print(json.dumps({"pages": len(pages), "candidates": sum(len(p["candidates"]) for p in pages), "statuses": {s: sum(p["status"] == s for p in pages) for s in sorted({p["status"] for p in pages})}}))

if __name__ == "__main__":
    main()
