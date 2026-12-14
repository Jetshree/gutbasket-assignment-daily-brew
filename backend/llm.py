"""Provider layer. call_llm(system, user, model) -> (text, input_tokens, output_tokens) using provider-reported usage."""
import os, time, requests
from dotenv import load_dotenv
load_dotenv()
RETRIES, TIMEOUT_S = 4, 90   # on 429/5xx: retry with 15 s backoff steps; per-request timeout
GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"

def call_gemini(system, user, model, thinking=None, max_output_tokens=2048):
    """Returns dict: text, input_tokens, output_tokens (= visible + thinking tokens, both billed as output), thinking_tokens."""
    body = {"systemInstruction": {"parts": [{"text": system}]}, "contents": [{"role": "user", "parts": [{"text": user}]}],
            "generationConfig": {"maxOutputTokens": max_output_tokens, "temperature": 0.2}}
    if thinking: body["generationConfig"]["thinkingConfig"] = thinking
    for attempt in range(RETRIES + 1):
        r = requests.post(GEMINI_URL.format(model=model), headers={"x-goog-api-key": os.environ["GEMINI_API_KEY"]}, json=body, timeout=TIMEOUT_S)
        if r.status_code in (429, 500, 503) and attempt < RETRIES:
            time.sleep(15 * (attempt + 1)); continue
        break
    if r.status_code != 200:
        raise RuntimeError(f"{model} HTTP {r.status_code}: {r.text[:300]}")
    j = r.json(); u = j.get("usageMetadata", {})
    parts = j["candidates"][0].get("content", {}).get("parts", [])
    text = "".join(p.get("text", "") for p in parts if not p.get("thought")).strip()
    think = u.get("thoughtsTokenCount", 0)
    return {"text": text, "input_tokens": u.get("promptTokenCount", 0), "output_tokens": u.get("candidatesTokenCount", 0) + think, "thinking_tokens": think}

def call_llm(system, user, model=None, thinking=None, max_output_tokens=2048):
    model = model or os.getenv("ANSWER_MODEL", "gemini-3.5-flash-lite")
    r = call_gemini(system, user, model, thinking=thinking, max_output_tokens=max_output_tokens)
    return r["text"], r["input_tokens"], r["output_tokens"]
