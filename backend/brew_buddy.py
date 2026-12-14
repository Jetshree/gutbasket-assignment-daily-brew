# brew_buddy.py: baseline.py + cost savings. Pipeline per question:
#   answer cache -> retrieval (top-k KB entries) -> LLM -> store in cache
import os, re, time, json, hashlib, tempfile
import llm
import content
from baseline import SYSTEM_PROMPT
from retrieval import Retriever, embed, tok   # tok is used by the cache (canonical form)

ANSWER_MODEL = os.getenv("ANSWER_MODEL", "gemini-3.5-flash-lite")
TOP_K = int(os.getenv("TOP_K", 3))
# On/off switch so the cache can be measured on its own (ablation) in the README.
USE_CACHE = os.getenv("USE_CACHE", "on") == "on"
CACHE_PATH = os.getenv("CACHE_PATH", ".cache/answer_cache.json")

# Extra prompt rules for Brew Buddy only (baseline.py's prompt stays untouched). Each is one switchable line so it can be measured alone.
RULE_TEXT = {
    "conditions": "Include any conditions, limits or time frames stated in the knowledge base.",
    "medical": "For medical questions say: \"Daily Brew products are food, not medicine; please consult your doctor.\" Never give medical advice.",
    "concise": "Keep answers short and to the point.",
}
def build_prompt(rules):
    extra = "".join(RULE_TEXT[r] + "\n" for r in rules)
    return SYSTEM_PROMPT.replace("KNOWLEDGE BASE:", extra + "KNOWLEDGE BASE:")
RULES = [r for r in os.getenv("BB_RULES", "").split(",") if r]   # default off: the "conditions" rule was tried and reverted (README "Quality tuning")
PROMPT = build_prompt(RULES)

# Page-aware mode (only when the request carries `context`; requests without it use PROMPT unchanged).
# The page facts come from /content, the same files the product page and offer banner render.
CONTEXT_PROMPT = """
PAGE CONTEXT (live from the website the customer is on; authoritative):
{facts}

Rules for page context:
- For this product's price, MRP, discount and any time-limited offer, use ONLY the page context; it overrides the knowledge base.
- If the page context says no offer is active, do not mention a time-limited offer or code. Never invent an offer, price or date.
- Words like "it", "this" or "this pack" mean the product in the page context.
- Be concise and friendly.
"""
CONTEXT_RULES_ID = hashlib.sha1(CONTEXT_PROMPT.encode("utf-8")).hexdigest()[:6]   # part of the cache key: edit the rules -> new answers

# ---------- 1. retrieval (see retrieval.py) + medical guardrail ----------
# retrieval missed kb-003 on a pregnancy+heart+angry question, so medical keywords always force it in.
MEDICAL = re.compile(r"pregnan|garbh|heart|\bbp\b|blood pressure|diabet|medicine|medication|tablet|doctor|breastfeed|dil ki", re.I)
_R = None

def retriever():
    global _R
    if _R is None:
        _R = Retriever(); embed(["warm up"])   # load the embedding model once, outside any timed call
    return _R

def retrieve_ids(question):
    ids = retriever().retrieve(question, k=TOP_K)
    if MEDICAL.search(question) and "kb-003" not in ids:
        ids = ["kb-003"] + ids[:-1]
    return ids

# ---------- 2. cache: exact / near-identical wording ----------
# Embedding similarity can NOT be used here: "return OPENED beans" vs "UNOPENED" scored 0.97 and "cancel BEFORE shipping" vs "AFTER" 0.99,
# higher than true paraphrases (0.86-0.96). So we match on canonical form: lowercase, no punctuation, filler words dropped, remaining words
# compared IN ORDER (an unordered set made "Is Hazelnut sweeter than Classic?" equal to "Is Classic sweeter than Hazelnut?", a wrong answer).
FILLER = set("a an the is are am do does did i me my you your to of in on at for please hi hello hey it this that and can could would will so just tell us we".split())

def canonical(q):
    return " ".join(w for w in tok(q) if w not in FILLER)

class AnswerCache:
    def __init__(self, path=None, kb_path="kb/kb.json", prompt=None, model=None, top_k=None):
        self.path = path or CACHE_PATH
        prompt = PROMPT if prompt is None else prompt
        model = ANSWER_MODEL if model is None else model
        top_k = TOP_K if top_k is None else top_k
        # The version changes whenever anything that shapes an answer changes (KB, prompt, model, TOP_K), so old answers are never served.
        h = hashlib.sha1()
        for part in (open(kb_path, "rb").read(), prompt.encode("utf-8"), model.encode("utf-8"), str(top_k).encode("utf-8")):
            h.update(part); h.update(b"\0")
        self.version = h.hexdigest()[:12]
        self.items = {}
        try:   # a missing, corrupt or wrongly-shaped file just means an empty cache
            with open(self.path, encoding="utf-8") as f: d = json.load(f)
            if isinstance(d, dict) and d.get("version") == self.version and isinstance(d.get("items"), dict):
                self.items = {k: v for k, v in d["items"].items()
                              if isinstance(v, dict) and isinstance(v.get("answer"), str) and "model" in v and isinstance(v.get("retrieved"), list)}
        except Exception:
            self.items = {}

    @staticmethod
    def cacheable(q):  # never store text that may hold personal data (order numbers, emails, phone numbers)
        return not re.search(r"\d{5,}|@", q)

    @staticmethod
    def key(q, scope=None):
        # scope=None is the original key, so legacy (no-context) entries are untouched. Page-aware answers add the product slug,
        # active offer id and a fingerprint of the page facts: a Classic answer is never served on Hazelnut, and an expired offer is never repeated.
        return canonical(q) if scope is None else f"{canonical(q)}||{scope}"

    def get(self, q, scope=None):
        return self.items.get(self.key(q, scope))

    def put(self, q, entry, scope=None):
        if not self.cacheable(q) or not canonical(q): return
        self.items[self.key(q, scope)] = entry
        self._save()

    def _save(self):
        """Atomic write: temp file in the same folder, then rename. A crash mid-write never leaves a half-written cache.
        Best effort: failing to persist must never fail the customer's request."""
        tmp = None
        try:
            folder = os.path.dirname(os.path.abspath(self.path))   # works when CACHE_PATH has no directory part
            os.makedirs(folder, exist_ok=True)
            fd, tmp = tempfile.mkstemp(dir=folder, suffix=".tmp")
            with os.fdopen(fd, "w", encoding="utf-8") as f:
                json.dump({"version": self.version, "items": self.items}, f, ensure_ascii=False, indent=1)
            os.replace(tmp, self.path); tmp = None
        except Exception:
            if tmp and os.path.exists(tmp):
                try: os.remove(tmp)
                except OSError: pass

_CACHE = None
def cache():
    global _CACHE
    if _CACHE is None: _CACHE = AnswerCache()
    return _CACHE

# ---------- pipeline ----------
def answer(question, context=None, now=None):
    """context=None -> exactly the original pipeline and response. With context ({"page", "product_slug"}) the page facts
    (product + server-computed active offer) are added to the prompt and the cache key, and the response gains
    `context`, `offer` and `suggestions`. `now` is only for tests/previews."""
    R = retriever()
    start = time.time()
    ctx = content.resolve(context, now) if context is not None else None
    scope = f"{ctx['scope']}|r={CONTEXT_RULES_ID}" if ctx else None

    def done(**kw):
        out = {"question": question, "latency_s": round(time.time() - start, 2), **kw}
        if ctx: out.update(extras(ctx, question))
        return out

    if USE_CACHE and (hit := cache().get(question, scope)):
        return done(answer=hit["answer"], input_tokens=0, output_tokens=0, path="cache", model=hit["model"], retrieved=hit["retrieved"])

    ids = retrieve_ids(question)
    kb = "".join(f"id: {i}\ntopic: {R.by_id[i]['topic']}\ntext: {R.by_id[i]['text']}\n\n" for i in ids)
    system = PROMPT.format(kb=kb) + (CONTEXT_PROMPT.format(facts=ctx["facts"]) if ctx else "")
    text, tok_in, tok_out = llm.call_llm(system, question, ANSWER_MODEL)
    if USE_CACHE and text: cache().put(question, {"answer": text, "model": ANSWER_MODEL, "retrieved": ids}, scope)
    return done(answer=text, input_tokens=tok_in, output_tokens=tok_out, path="llm", model=ANSWER_MODEL, retrieved=ids)

def extras(ctx, question):
    """Structured fields the UI renders (offer card, follow-up chips). Computed fresh on every call, cache hits included."""
    p = ctx["product"]
    asked = canonical(question)
    suggestions = [s for s in (p.get("assistant", {}).get("suggestedQuestions", []) if p else []) if canonical(s) != asked][:3]
    return {"context": {"page": ctx["page"], "product_slug": p["slug"] if p else None, "product_name": p["shortName"] if p else None},
            "offer": content.offer_public(ctx["offer"], p),
            "suggestions": suggestions}

if __name__ == "__main__":
    questions = [q.strip() for q in open("eval/questions.txt", encoding="utf-8") if q.strip()]
    results = [answer(q) for q in questions]
    json.dump(results, open("results_brew_buddy.json", "w", encoding="utf-8"), indent=2, ensure_ascii=False)
    print("done:", len(results), "questions")
