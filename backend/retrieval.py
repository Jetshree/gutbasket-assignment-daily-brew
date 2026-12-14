"""Lightweight hybrid retrieval over kb/kb.json: BM25 + dense (numpy cosine) -> RRF, with rule-based multi-intent splitting.
No vector DB / cross-encoder: with ~23 entries a brute-force numpy dot product is instant and exact."""
import hashlib, json, os, re
import numpy as np
from rank_bm25 import BM25Okapi
os.environ.setdefault("HF_HUB_DISABLE_SYMLINKS_WARNING", "1")
KB_PATH, CACHE_DIR = "kb/kb.json", ".cache"
DENSE_MODEL = os.getenv("EMBED_MODEL", "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2")
_model = None

def doc_text(e):  # indexed text: topic + text + tags (tags carry Hinglish terms)
    return f"{e['topic']}. {e['text']} ({', '.join(e['tags'])})"

def tok(s):
    return re.findall(r"\w+", s.lower())

def embed(texts):
    global _model
    if _model is None:
        from sentence_transformers import SentenceTransformer
        _model = SentenceTransformer(DENSE_MODEL)
    return _model.encode(texts, normalize_embeddings=True)

# Split on sentence ends, "also", or "and" + a new question ("price of 6-pack and is delivery free?"). Not on plain "and" (heart and pregnancy).
SPLIT = re.compile(r"(?<=[?.!])\s+|\s+(?:and also|also|plus|aur)\s+|\s+and\s+(?=(?:is|are|do|does|can|how|what|when|where|why|will|should)\b)", re.I)

def split_intents(q):
    parts = [p.strip(" ?.!") for p in SPLIT.split(q) if p and len(tok(p)) >= 3]
    return parts if len(parts) > 1 else []

# Roman-script Hinglish isn't handled well by BM25 or the multilingual MiniLM, so append English equivalents to the query.
HINGLISH = {"kitne din": "how many days", "chalega": "last shelf life", "kitne ka": "price cost", "kitna": "how much", "kab": "when", "aayega": "arrive delivery",
            "nahi aaya": "not arrived late", "kaise": "how", "wapas": "return refund", "paise": "money refund", "kitni der": "how long", "bhigo": "steep",
            "pi sakte": "can drink", "garbh": "pregnancy", "kaun sa": "which"}

def expand(q):
    ql = q.lower()
    extra = " ".join(v for k, v in HINGLISH.items() if k in ql)
    return f"{q} {extra}" if extra else q

class Retriever:
    def __init__(self, country=None):
        es = json.load(open(KB_PATH, encoding="utf-8"))
        self.entries = [e for e in es if country is None or e.get("country") in ("ALL", country)]
        self.by_id = {e["id"]: e for e in self.entries}
        self.ids = [e["id"] for e in self.entries]
        docs = [doc_text(e) for e in self.entries]
        self.bm25 = BM25Okapi([tok(d) for d in docs])
        key = hashlib.sha1((DENSE_MODEL + "\n".join(docs)).encode("utf-8")).hexdigest()[:12]  # cache invalidates when KB or model changes
        path = f"{CACHE_DIR}/emb_{key}.npy"
        if os.path.exists(path):
            self.emb = np.load(path)
        else:
            os.makedirs(CACHE_DIR, exist_ok=True)
            self.emb = embed(docs); np.save(path, self.emb)

    def _bm25(self, q, n):
        s = self.bm25.get_scores(tok(q))
        return [self.ids[i] for i in np.argsort(-s)[:n] if s[i] > 0]

    def _dense(self, q, n):
        s = self.emb @ embed([q])[0]
        return [self.ids[i] for i in np.argsort(-s)[:n]]

    def _fuse(self, q, mode, pool, rrf_k):
        sc = {}
        for r in ([self._bm25(q, pool)] if mode != "dense" else []) + ([self._dense(q, pool)] if mode != "bm25" else []):
            for pos, i in enumerate(r): sc[i] = sc.get(i, 0) + 1 / (rrf_k + pos + 1)
        return [i for i, _ in sorted(sc.items(), key=lambda x: -x[1])]

    def retrieve(self, q, k=3, mode="hybrid", multi=True, hinglish=True, pool=8, rrf_k=60):
        """Returns list of KB ids. mode: bm25 | dense | hybrid (BM25+dense via RRF).
        multi: split multi-intent questions, fuse each intent separately, then take results round-robin so every intent gets coverage."""
        parts = split_intents(q) if multi else []
        subs = parts or [q]
        rankings = [self._fuse(expand(x) if hinglish else x, mode, pool, rrf_k) for x in subs]
        k_eff = min(k + len(parts) - 1, k + 2) if parts else k
        out = []
        for pos in range(pool):
            for r in rankings:
                if pos < len(r) and r[pos] not in out and len(out) < k_eff: out.append(r[pos])
        return out
