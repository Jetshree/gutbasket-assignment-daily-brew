"""Run baseline and Brew Buddy configurations on eval/questions.txt; write results_*.json and results_summary.json.
Run from backend/:  python eval/run_eval.py
Cost = (input_tokens * price_in + output_tokens * price_out) / 1e6 USD per question, per the model that answered; x USD_TO_INR x 1000 for Rs. per 1,000 questions."""
import json, os, sys, time
sys.path.insert(0, ".")
os.environ["CACHE_PATH"] = ".cache/eval_cache.json"
if os.path.exists(".cache/eval_cache.json"): os.remove(".cache/eval_cache.json")
import baseline, brew_buddy as bb

USD_TO_INR = float(os.getenv("USD_TO_INR", 96.5))
# USD per 1M tokens (input, output) - third-party aggregators, not verified on Google's page; see README
PRICE = {"gemini-3.5-flash-lite": (0.30, 2.50)}
PACE_S = 6   # free tier is ~15 requests/min
Q = [q.strip() for q in open("eval/questions.txt", encoding="utf-8") if q.strip()]

def run(name, fn, flags=None):
    if flags is not None:      # NB: False is a valid value (cache off), so test for None
        bb.USE_CACHE = flags
    out = []
    for q in Q:
        t0 = time.time(); retried = False
        try:
            try:
                r = fn(q)
            except Exception:           # one retry after a pause; the whole wall time (incl. the failed attempt) counts as latency
                retried = True; time.sleep(20); r = fn(q); r["latency_s"] = round(time.time() - t0, 2)
            if retried: r["retried"] = True
        except Exception as e:
            r = {"question": q, "answer": "", "input_tokens": 0, "output_tokens": 0, "latency_s": round(time.time() - t0, 2), "error": str(e)[:200]}
        r.setdefault("path", "llm"); r.setdefault("model", baseline_model)
        out.append(r)
        print(f"  [{name}] {r['path']:5} in={r['input_tokens']:5} out={r['output_tokens']:4} {r['latency_s']:6.2f}s {q[:55]}", flush=True)
        if r["path"] == "llm": time.sleep(PACE_S)
    json.dump(out, open(f"results_{name}.json", "w", encoding="utf-8"), indent=2, ensure_ascii=False)
    return out

def summarize(name, out):
    n = len(out)
    usd = sum((r["input_tokens"] * PRICE[r["model"]][0] + r["output_tokens"] * PRICE[r["model"]][1]) / 1e6 for r in out if r["input_tokens"])
    paths = {p: sum(r["path"] == p for r in out) for p in ("llm", "cache")}
    return dict(version=name, avg_input=sum(r["input_tokens"] for r in out) / n, avg_output=sum(r["output_tokens"] for r in out) / n,
                rs_per_1000=usd / n * 1000 * USD_TO_INR, avg_latency=sum(r["latency_s"] for r in out) / n, median_latency=sorted(r["latency_s"] for r in out)[n // 2], retried=sum(bool(r.get("retried")) for r in out), paths=paths,
                errors=sum("error" in r for r in out))

baseline_model = os.getenv("ANSWER_MODEL", "gemini-3.5-flash-lite")
bb.retriever()
res = {}
ONLY = set(filter(None, os.getenv('ONLY', '').split(',')))
def want(k):
    if ONLY and k not in ONLY:
        res[k] = json.load(open(f'results_{k}.json', encoding='utf-8')); return False
    return True
if want("baseline"): print("baseline (whole KB, flash-lite)"); res["baseline"] = run("baseline", baseline.answer)
if want("brew_buddy"): print("brew_buddy: cache ON, starting empty"); res["brew_buddy"] = run("brew_buddy", bb.answer, True)
summary = [summarize(k, v) for k, v in res.items()]
json.dump({"usd_to_inr": USD_TO_INR, "price_usd_per_1M": PRICE, "summary": summary}, open("results_summary.json", "w"), indent=2)
print(f"\n{'version':18}{'in':>8}{'out':>7}{'Rs/1000q':>10}{'mean s':>8}{'med s':>7}  paths  errors retried")
for s in summary: print(f"{s['version']:18}{s['avg_input']:8.0f}{s['avg_output']:7.1f}{s['rs_per_1000']:10.2f}{s['avg_latency']:8.2f}{s['median_latency']:7.2f}  {s['paths']} {s['errors']} {s['retried']}")
