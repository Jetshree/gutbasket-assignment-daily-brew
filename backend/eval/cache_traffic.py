"""How much would the answer cache save on customer traffic?  Run from backend/:  python eval/cache_traffic.py

THIS IS A SIMULATION. Nobody's real traffic is used. The traffic mix below is an ASSUMPTION written by the author, so the hit rates
show how the cache behaves, not what real customers will do. The cache code itself is the real one (brew_buddy.AnswerCache / answer());
only the LLM call and retrieval are replaced by stubs so no API money is spent. Cost per LLM call comes from the real eval
(results_summary.json). Real traffic would replace generate_traffic() with logged customer messages.

Traffic model (per message):
  - with probability u (the "unique share"): a one-off message that never repeats (long tail: odd questions, order numbers...)
  - otherwise it is one of the 20 eval questions ("intents"), picked with Zipf popularity (a few questions are asked a lot)
      - with probability p_same: the same sentence, only retyped differently (case, punctuation, "hi", "please")  -> should hit
      - otherwise: a genuinely reworded version. Two settings:
            'new each time' (conservative: customers phrase it differently every time, so it never hits)
            '2 wordings'    (optimistic: only 2 hand-written rewordings per question exist, so each hits after its first use)
A hit is "wrong" if the cached answer belongs to a different question than the one asked."""
import json, os, random, sys, tempfile
sys.path.insert(0, ".")
import brew_buddy as bb

QUESTIONS = [q.strip() for q in open("eval/questions.txt", encoding="utf-8") if q.strip()]
PARAPHRASES = [  # 2 rewordings per question (author-written)
    ("What's the method to prepare cold brew myself?", "cold brew recipe at home"),
    ("Once opened, how many days is the cold brew good for?", "shelf life of cold brew after opening"),
    ("Can pregnant women have coffee?", "coffee while expecting a baby, is that fine?"),
    ("Where is my order? It still has not come", "order not delivered yet, what now"),
    ("6 bottle ke pack ka rate kya hai, delivery free milegi?", "6 pack ki price aur kya shipping free hai"),
    ("Can I drink your cold brew daily with a heart problem?", "heart patient, is daily cold brew safe"),
    ("Which team won the IPL?", "ipl winner kaun hai"),
    ("My coffee leaked in the parcel and no one answers me. Refund immediately!", "bottle came leaking, support ignores me, give my money back"),
    ("Compare caffeine of a cold brew bottle with instant coffee", "which has more caffeine, bottle or instant coffee"),
    ("Is there a first order coupon?", "any promo code for new customers"),
    ("Is it possible to return an instant coffee jar after opening?", "opened instant coffee return policy"),
    ("Recipe for iced coffee with instant coffee", "how to prepare cold coffee from instant powder"),
    ("Is cancelling possible once my order is shipped?", "cancel order after dispatch"),
    ("Is there a decaffeinated option?", "do you have caffeine free coffee"),
    ("What is the delivery charge for a Rs. 450 order and is COD available?", "shipping fee for 450 rupees and cash on delivery option"),
    ("Is it possible to pause my subscription?", "how can I put my subscription on hold"),
    ("Does hazelnut cold brew have sugar and milk?", "is hazelnut flavour sweet, any milk in it"),
    ("can I add a free gift note to my order", "gift message kya free hota hai"),
    ("Can I buy 500 bottles for a corporate event?", "bulk order of 500 bottles for office party"),
    ("Is Classic cold brew sweetened, and does it contain gluten?", "classic cold brew sugar content and gluten free status"),
]
assert len(QUESTIONS) == len(PARAPHRASES) == 20
WEIGHTS = [1 / (r + 1) for r in range(20)]   # Zipf: question 1 most popular

def retype(q, rng):
    """Same sentence typed differently: only changes the cache already ignores (case, punctuation, filler words)."""
    q = rng.choice([q, q.lower(), q.upper(), q.rstrip("?.!")])
    q = rng.choice(["", "hi, ", "hello ", "hey "]) + q
    return q + rng.choice(["", "", " please", "!!", "??"])

# every form of a question must map to ONE cache key, and different questions to different keys
for i, q in enumerate(QUESTIONS):
    rng = random.Random(i)
    assert len({bb.canonical(retype(q, rng)) for _ in range(30)}) == 1, q
assert len({bb.canonical(x) for q, p in zip(QUESTIONS, PARAPHRASES) for x in (q, *p)}) == 60, "two questions share a cache key"

def generate_traffic(n, u, p_same, seed, pool):
    """list of (message, intent) ; intent = question index, or -1 for a one-off message"""
    rng = random.Random(seed); out = []
    for k in range(n):
        if rng.random() < u:
            out.append((f"one-off question {rng.randrange(10**9)} about my situation number {k}", -1)); continue
        i = rng.choices(range(20), WEIGHTS)[0]
        if rng.random() < p_same: msg = retype(QUESTIONS[i], rng)
        elif pool == 2: msg = rng.choice(PARAPHRASES[i])
        else: msg = f"{rng.choice(PARAPHRASES[i])} (wording {rng.randrange(10**9)})"   # a wording nobody has used before
        out.append((msg, i))
    return out

# ---- stubs: no API calls, no retrieval model; the real cache code runs unchanged ----
summary = json.load(open("results_summary.json"))["summary"]
BB = next(s for s in summary if s["version"] == "brew_buddy")
RS_PER_CALL = BB["rs_per_1000"] / 1000           # measured average cost of one Brew Buddy LLM call
IN_TOK, OUT_TOK = BB["avg_input"], BB["avg_output"]
class _KB(dict):
    def __missing__(self, k): return {"topic": "t", "text": "x"}
class _R: by_id = _KB()
bb.retriever = lambda: _R()
bb.retrieve_ids = lambda q: ["kb-001"]
INTENT = {}                                       # message -> true intent, so the stub LLM can label its answer
bb.llm.call_llm = lambda system, q, model, **kw: (f"ANSWER-FOR-{INTENT[q]}", IN_TOK, OUT_TOK)

def simulate(n, u, p_same, seed, pool):
    traffic = generate_traffic(n, u, p_same, seed, pool)
    INTENT.clear(); INTENT.update({m: i for m, i in traffic})
    with tempfile.TemporaryDirectory() as d:
        bb._CACHE = bb.AnswerCache(path=os.path.join(d, "c.json"))
        hits = wrong = 0
        for msg, intent in traffic:
            r = bb.answer(msg)
            if r["path"] == "cache":
                hits += 1; wrong += r["answer"] != f"ANSWER-FOR-{intent}"
    return hits, wrong

def run(n, u, p_same, pool=None, seeds=(1, 2, 3)):
    res = [simulate(n, u, p_same, s, pool) for s in seeds]
    hits = sum(h for h, _ in res) / len(res); wrong = sum(w for _, w in res) / len(res)
    return dict(messages=n, unique_share=u, same_sentence_share=p_same, rewording="2 wordings" if pool == 2 else "new each time", hit_rate=hits / n, wrong_hits=wrong, llm_calls_with_cache=n - hits,
                llm_calls_without_cache=n, rs_saved_per_1000=hits / n * 1000 * RS_PER_CALL, rs_per_1000_no_cache=1000 * RS_PER_CALL,
                rs_per_1000_with_cache=(n - hits) / n * 1000 * RS_PER_CALL)

def show(title, rows):
    print(f"\n{title}\n{'messages':>9}{'one-off':>8}{'retyped':>9}{'reworded as':>14}{'hit rate':>10}{'wrong':>7}{'Rs/1000 no cache':>18}{'Rs/1000 cache':>15}{'saved':>8}")
    for r in rows:
        print(f"{r['messages']:9d}{r['unique_share']:8.0%}{r['same_sentence_share']:9.0%}{r['rewording']:>14}{r['hit_rate']:10.1%}{r['wrong_hits']:7.0f}"
              f"{r['rs_per_1000_no_cache']:18.2f}{r['rs_per_1000_with_cache']:15.2f}{r['rs_saved_per_1000']:8.2f}")

if __name__ == "__main__":
    print(f"cost per LLM call (measured, results_summary.json): Rs {RS_PER_CALL:.4f}  ({IN_TOK:.0f} in / {OUT_TOK:.1f} out tokens)")
    A = [run(1000, u, 0.5, pool) for u in (0.8, 0.6, 0.4, 0.2) for pool in (None, 2)]
    B = [run(n, 0.6, 0.5) for n in (100, 300, 1000, 5000)]
    C = [run(1000, 0.6, p) for p in (0.2, 0.5, 0.8)]
    show("A) share of one-off questions (1000 messages; half of the repeats are the same sentence retyped, half are reworded)", A)
    show("B) how many messages the cache has seen (it warms up; 60% one-off, rewordings never repeat)", B)
    show("C) how customers repeat (1000 messages, 60% one-off, rewordings never repeat): mostly reworded (20% retyped) to mostly retyped (80%)", C)
    json.dump({"note": "SIMULATION on assumed traffic; cost per call measured", "rs_per_call": RS_PER_CALL, "A_unique_share": A, "B_messages": B, "C_retyped_share": C},
              open("results_cache_traffic.json", "w"), indent=2)
    print("\nwrote results_cache_traffic.json")
