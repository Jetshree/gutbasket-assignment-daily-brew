# Brew Buddy: a cheaper support assistant for Daily Brew

Brew Buddy answers customer questions for a coffee brand (shipping, returns, brewing, offers, medical questions). The baseline sends the **whole** knowledge base (23 entries) on every call. This project builds `brew_buddy.py` on top of it to **cut the cost per question without making answers worse**, and measures the result.

**Stack:** Python 3.10+, FastAPI, Gemini `gemini-3.5-flash-lite`, BM25 + local MiniLM embeddings, Next.js (chat UI and product page).

**What it does differently from the baseline**
1. **Retrieval:** sends only the 3 most relevant KB entries (BM25 + embeddings fused with RRF, Hinglish glossary, multi-question splitting, a medical guardrail that always includes the "consult a doctor" entry).
2. **Safe answer cache:** repeated questions with the same wording cost 0 tokens. It matches on exact ordered wording, not embedding similarity, which confused "opened" with "unopened".

Two other ideas (skip-LLM for order-status questions, routing to a stronger model) were built, measured and removed. Details are in `NOTES.md`.

## Run it

```bash
cd backend
python -m venv venv && venv\Scripts\activate          # Mac/Linux: source venv/bin/activate
pip install -r requirements.txt
cp ../.env.example ../.env                            # put your GEMINI_API_KEY in ../.env (free key: Google AI Studio)

uvicorn api:app --port 8000                           # API: POST /api/chat
cd ../frontend && npm install && npm run dev          # UI: http://localhost:3000
```

Reproduce the results below (from `backend/`):
```bash
python eval/run_eval.py                               # baseline + brew_buddy on eval/questions.txt (about 40 calls, 2-4 minutes)
python -m pytest tests/test_cache.py -q               # cache safety tests, no API key needed
python eval/cache_traffic.py                          # cache savings simulation, no API calls
```
The first run downloads a small embedding model. The free tier allows about 15 requests per minute, so the runner waits 6 s between calls.

## Results (20 questions, run on 2026-12-14)

Same model and prompt for both. Token counts are reported by the provider, not estimated.

| Version | Avg input tokens | Avg output tokens | Cost per 1,000 questions | Cost saving | Median latency | Mean latency | Good answers (strict, hand-scored) | Errors / retries |
|---|---|---|---|---|---|---|---|---|
| Baseline (whole KB, `gemini-3.5-flash-lite`) | 1,668 | 42.8 | Rs. 58.61 | n/a | 1.03 s | 1.00 s | **17 / 20** | 0 / 0 |
| Brew Buddy (retrieval + cache, same model) | **303** (-82%) | 48.6 | **Rs. 20.49** | **-65%** | 0.91 s | 4.02 s * | **19 / 20** | 0 / 0 |

\* Two Gemini API stalls (47 s and 17 s) inflate the mean; the other 18 calls took 0.7-1.3 s, which is why the median is shown too.

- **Cost = (input tokens × input price + output tokens × output price) per question**, then ×1,000, at $0.30 / $2.50 per 1M tokens and Rs. 96.5 per USD. These prices come from third-party sources and have **not** been checked against Google's price page.
- **Quality:** each answer was hand-checked against `backend/eval/expected.md` (every required point present, nothing forbidden) and the marks were confirmed by the author. Brew Buddy scored 19/20 and the baseline 17/20; they differ on Q2 and Q12 (details the baseline left out). With 20 questions and temperature 0.2, a 2-question gap is small and could be run-to-run noise, so the safe reading is **quality at least as good, not proven better**. Both missed Q8 (refund timeline). Marks and notes: `backend/eval/scoring.md`.
- **The cache saved nothing in this test**, because all 20 questions are different. Its value depends on how often real customers repeat questions, which was not measured. How it was tested is in the next section.
- Raw outputs: `backend/results_baseline.json`, `results_brew_buddy.json`, `results_summary.json`.

## How the cache was tested

The cache only reuses an answer when the new question is the *same question with the same words*: lowercase, punctuation and filler words (hi, please, the, a...) are ignored, but word order and every other word must match. I did not use "similar meaning" matching, because it confused "opened" with "unopened" (0.97 similarity), and a wrong cached answer is worse than no cache. Two tests check it:

1. **Is it safe? (`backend/tests/test_cache.py`, `python -m pytest tests/test_cache.py -q`).** 40 hand-written question pairs, no API key needed:
   - 18 pairs that *must not* match (opened vs unopened, cancel before vs after shipping, ...): **0 wrong matches**.
   - 9 pairs that *must* match (same sentence, different case, punctuation or "please"): **9 / 9 matched**.
   - 13 pairs that are just reworded: 2 matched, the rest safely missed. Missing is fine; a wrong hit is not.
   - It also checks that the cache is ignored after the KB, prompt or model changes, that corrupt files are survived, and that text with an order number or email is never stored.
2. **Does it save money? (`backend/eval/cache_traffic.py`, `python eval/cache_traffic.py`).** The 20-question eval can't show this because every question is different. So I simulated 1,000 customer messages: some one-off questions that never repeat, the rest repeats of the 20 questions (a few asked far more than others), either retyped identically or reworded. The real cache code runs; only the LLM call is faked, so it costs nothing. Cost per call is the measured Rs 0.0205.

| One-off share of traffic | Cache hit rate | Cost per 1,000 questions | Saved |
|---|---|---|---|
| 80% | 8% | Rs 18.80 (no cache: 20.49) | 8% |
| 60% | 17% | Rs 17.02 | 17% |
| 40% | 28% | Rs 14.75 | 28% |
| 20% | 38% | Rs 12.66 | 38% |

(Half the repeats retyped, half reworded and never matching; 0 wrong hits in every run.)

**Honest limits:** this is a *simulation on traffic I assumed*, not real customer data. The cache helps only when customers repeat questions in nearly the same words, and its saving is much smaller than retrieval's. To get the real number, log each question and whether it hit the cache, then replay that log through the same script.

## Architecture

```
Customer question  (chat UI, optional page context: product + offer)
        |
   POST /api/chat  (FastAPI, api.py)
        |
   brew_buddy.answer()
        |-- 1. cache lookup (same wording?) --hit--> answer, 0 tokens
        |
        |-- 2. retrieval: BM25 + MiniLM embeddings --RRF--> top 3 KB entries
        |        (Hinglish glossary, multi-question split, medical guardrail forces kb-003)
        |
        |-- 3. prompt = short system prompt + only those 3 entries (+ page/offer facts)
        |
        |-- 4. Gemini flash-lite (llm.py) --> answer + provider-reported token counts
        |
        '-- 5. store answer in cache
```

The baseline (`baseline.py`) is the same prompt with all 23 KB entries and no cache. It is kept unchanged as the reference.

## Project structure

```
backend/
  baseline.py       Reference version: whole KB in every prompt. Not modified, only call_llm was implemented.
  brew_buddy.py     The improved pipeline: cache -> retrieval -> LLM. Reuses the baseline's prompt.
  retrieval.py      BM25 + embeddings + RRF, Hinglish glossary, multi-question splitting.
  llm.py            One call_llm() for the Gemini API; returns text and real token usage; retries on 429/5xx.
  api.py            FastAPI wrapper (/api/chat, /api/offer, /api/health) used by the UI.
  content.py        Reads the shared product/offer JSON so answers match the page.
  kb/kb.json        The knowledge base: 23 entries with id, topic, text, tags, country.
  eval/             questions.txt (20), expected.md (what a good answer contains), scoring.md,
                    run_eval.py (runs the comparison), cache_traffic.py (cache savings simulation), benchmarks/ (older runs).
  tests/            Cache safety tests (40 must / must-not match pairs).
  results_*.json    Output of the latest eval run.
content/            Product, offer and assistant JSON, read by both frontend and backend (one source of truth).
frontend/           Next.js app: home, product pages, offer banner, and the Brew Buddy chat drawer.
.env / .env.example API key (the real .env is git-ignored; the example has placeholders).
README.md           This file.
NOTES.md            Detailed notes: experiments, removed techniques, cache validation, release checklist.
DECISIONS.md        Log of design decisions and who made them.
AI_NOTES.md         Where the AI was wrong, and a decision made against its suggestion.
ARCHITECTURE.md     Longer architecture write-up, including the Dubai design.
TASKS.md            Progress checklist.
```

## Limitations and next steps

- Quality is not proven equal: with only 3 KB entries the model answers the literal question and sometimes drops a secondary detail. A larger, independently written eval set run several times would separate real differences from noise.
- Cache savings are unmeasured on real traffic.
- Model prices are unverified against Google's page.
- Chat is single-turn (no conversation history).
- Dubai/multi-country support is a design only (see `ARCHITECTURE.md`), not built.

More detail: `NOTES.md` (experiments), `DECISIONS.md` (why), `AI_NOTES.md` (AI mistakes and decisions).
