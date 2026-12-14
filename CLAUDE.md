# CLAUDE.md - Brew Buddy take-home (Part B)

## Goal
Make the Daily Brew assistant "Brew Buddy" cheaper WITHOUT making answers worse, and prove it with measured numbers.

## Rules
- One step at a time; after each step summarize, show how to verify, then STOP until the user says "next".
- `baseline.py` is the reference: only implement `call_llm` there. Build on it in `brew_buddy.py`; never replace it.
- Never commit secrets. Keys live only in `.env` (gitignored). `.env.example` has placeholders.
- Never fabricate numbers, results or AI_NOTES entries. Token counts must be provider-reported.
- AI_NOTES.md entries are appended only for real events and only after the user confirms them.
- Use web search for model names, free-tier limits and prices; do not rely on memory. Cite the date checked.
- Total API spend well under Rs.200 (free tiers preferred).
- Language: Python 3.10+. Keep dependencies minimal.
- Medical questions: never give medical advice; refer to a doctor (kb-003).

## Layout
backend/ (Python; run all commands from here): kb/kb.json, eval/, baseline.py, brew_buddy.py, retrieval.py, llm.py, api.py, results_*.json | frontend/ (Next.js chat UI) | root: .env, .env.example, ARCHITECTURE, TASKS, DECISIONS, AI_NOTES, README
