"""Product + offer facts for page-aware answers. Reads the SAME /content files as the Next.js frontend (no copies).
Mirrors frontend/lib/offers.ts rule for rule; change both together:
  - Offer window is half-open: active when startDate <= now < endDate (endDate EXCLUSIVE). Dates carry an explicit offset.
  - appliesTo "all" or a list of slugs; with no product, only "all" offers apply.
  - Overlaps: highest priority, then soonest end, then id (alphabetical).
  - Money: whole rupees, rounded half up (floor(x + 0.5)); Python's round() is banker's rounding, so it is not used.
Files are tiny and re-read on every call, so editing an offer or product needs no restart."""
import hashlib, json, math, os, re
from datetime import datetime, timedelta, timezone

CONTENT_DIR = os.path.abspath(os.getenv("CONTENT_DIR") or os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "content"))
IST = timezone(timedelta(hours=5, minutes=30), "IST")
SLUG = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")

class ContentError(ValueError):
    """A /content file is missing, unreadable or invalid: a configuration problem, not an LLM failure."""

def parse_dt(s):
    """ISO 8601 with an explicit offset -> aware datetime. Naive strings are rejected (ambiguous time zone)."""
    d = datetime.fromisoformat(s.replace("Z", "+00:00"))   # Python 3.10 fromisoformat does not accept "Z"
    if d.tzinfo is None: raise ContentError(f"date {s!r} has no timezone offset")
    return d

# ---------- loading (light checks; the full zod schema lives in frontend/lib/schema.ts) ----------
def _read(path):
    try:
        with open(path, encoding="utf-8") as f: return json.load(f)
    except (OSError, ValueError) as e:
        raise ContentError(f"{path}: {e}") from e

def get_product(slug):
    if not slug or not SLUG.match(slug): return None   # never let a request walk the file system
    path = os.path.join(CONTENT_DIR, "products", f"{slug}.json")
    if not os.path.exists(path): return None
    p = _read(path)
    for k in ("slug", "name", "shortName", "variant", "price", "mrp"):
        if k not in p: raise ContentError(f"{path}: missing field {k!r}")
    return p

def get_offers():
    path = os.path.join(CONTENT_DIR, "offers.json")
    if not os.path.exists(path): return []
    offers = _read(path).get("offers", [])
    for o in offers:
        try: ok = parse_dt(o["startDate"]) < parse_dt(o["endDate"])
        except (KeyError, TypeError, ValueError) as e: raise ContentError(f"{path}: offer {o.get('id')!r}: {e}") from e
        if not ok: raise ContentError(f"{path}: offer {o['id']}: startDate must be before endDate")
    return offers

# ---------- offer logic (same as lib/offers.ts) ----------
def is_offer_active(offer, now):
    return parse_dt(offer["startDate"]) <= now < parse_dt(offer["endDate"])

def offer_applies_to(offer, product_slug):
    at = offer.get("appliesTo", "all")
    return at == "all" or bool(product_slug and product_slug in at)

def get_active_offer(offers, now, product_slug=None):
    live = [o for o in offers if is_offer_active(o, now) and offer_applies_to(o, product_slug)]
    live.sort(key=lambda o: (-o.get("priority", 0), parse_dt(o["endDate"]), o["id"]))
    return live[0] if live else None

def round_rupees(x):
    return math.floor(x + 0.5)

def price_info(product, offer):
    price, mrp = product["price"], product["mrp"]
    savings = mrp - price
    return {"price": price, "mrp": mrp, "savings": savings,
            "percentOff": round_rupees(savings / mrp * 100) if mrp else 0,
            "offerPrice": round_rupees(price * (1 - offer["percent"] / 100)) if offer and offer["type"] == "percent_off" else None}

def format_offer_end(offer):
    """endDate is exclusive, so show the last valid minute in IST: '31 Dec, 11:59 pm IST'."""
    last = (parse_dt(offer["endDate"]) - timedelta(minutes=1)).astimezone(IST)
    return f"{last.day} {last.strftime('%b')}, {last.hour % 12 or 12}:{last.minute:02d} {'am' if last.hour < 12 else 'pm'} IST"

def now_ist():
    return datetime.now(IST)

# ---------- grounded context for the LLM ----------
def offer_line(offer, pi=None):
    if not offer: return "Active offer: none right now."
    if offer["type"] == "percent_off":
        deal = f"{offer['percent']}% off" + (f" with code {offer['code']}" if offer.get("code") else "")
        if pi and pi["offerPrice"] is not None: deal += f" (this pack becomes Rs. {pi['offerPrice']})"
    else:
        deal = f"buy {offer['buy']} get {offer['get']} free" + (f" with code {offer['code']}" if offer.get("code") else "")
    return f"Active offer: {deal}, valid until {format_offer_end(offer)}."

def page_facts(product, offer):
    """Short, deterministic text block. The same text feeds the prompt and the cache fingerprint."""
    if not product:
        return "The customer is browsing the Daily Brew website (no specific product).\n" + offer_line(offer)
    pi = price_info(product, offer)
    lines = [f"The customer is viewing: {product['name']}, {product['variant']}.",
             f"Price: Rs. {pi['price']} (MRP Rs. {pi['mrp']}, {pi['percentOff']}% off, saves Rs. {pi['savings']}).",
             offer_line(offer, pi)]
    if product.get("description"): lines.append(f"About: {product['description']}")
    if product.get("ingredients"):
        ing = product["ingredients"]
        lines.append(f"Ingredients: {', '.join(ing.get('items', []))}." + (f" {ing['note']}" if ing.get("note") else ""))
    if product.get("nutrition"):
        lines.append(f"Nutrition {product.get('nutritionBasis', '')}: " + ", ".join(f"{n['label']} {n['value']}" for n in product["nutrition"]) + ".")
    if product.get("howToServe"):
        lines.append("How to serve: " + " ".join(f"{s['step']}. {s['title']}: {s['text']}" for s in product["howToServe"]))
    return "\n".join(lines)

def offer_public(offer, product=None):
    """Structured offer for the UI (same fields the banner uses), or None."""
    if not offer: return None
    out = {k: offer[k] for k in ("id", "type", "headline", "code", "percent", "buy", "get", "startDate", "endDate") if k in offer}
    out["endsAt"] = format_offer_end(offer)
    if product: out["offerPrice"] = price_info(product, offer)["offerPrice"]
    return out

def resolve(context, now=None):
    """context: {"page": ..., "product_slug": ...} or None. Returns None (no context: legacy behaviour) or a dict with
    product, offer, facts and a scope string for the answer cache key."""
    if context is None: return None
    now = now or now_ist()
    slug = context.get("product_slug")
    product = get_product(slug) if slug else None
    offer = get_active_offer(get_offers(), now, product["slug"] if product else None)
    facts = page_facts(product, offer)
    fp = hashlib.sha1(facts.encode("utf-8")).hexdigest()[:10]   # any edit to product copy/price/offer -> new key
    scope = f"p={product['slug'] if product else '-'}|o={offer['id'] if offer else 'none'}|f={fp}"
    return {"page": context.get("page") or ("product" if product else "site"), "product": product, "offer": offer, "facts": facts, "scope": scope}
