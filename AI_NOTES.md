# AI_NOTES

Only real events from this project go here. Each entry is confirmed by the user.

## 1. Places where the AI got something wrong or sub-optimal (need 3)
<!-- Format: What the AI did | How I caught it | How I fixed it -->

**1. The AI stored the knowledge base as separate text files.**
- **What the AI did:** it set the knowledge base up as 23 separate `.txt` files, one per fact.
- **How I caught it:** when I thought about how retrieval would work, the design felt wrong. Plain text files have no place for tags, a country, or a Hinglish keyword, and every search would have to re-read and re-parse all of them.
- **How I fixed it:** I asked the AI to merge everything into one `kb.json` (D-005). Each entry now has an id, topic, text, tags and country. The tags and country fields are what the Hinglish matching and the Dubai plan rely on, and the retrieval index can be built from one file.

**2. The AI's strict scoring judged answers more harshly than they were in the real app.**
- **What the AI did:** it hand-scored the batch eval run against `expected.md` with a strict rule (every "must" point present, borderline counts as not good). That marked Brew Buddy down on several questions.
- **How I caught it:** I did not trust one batch run, so I asked those questions again in the real chat app and read the answers myself. I re-checked 5 questions (Q2, Q11, Q13, Q14, Q15 in the 15-question numbering). Three of them (Q2, Q13, Q14) were actually good: they included the 2-6°C refrigeration, the 7-day return for unopened jars, and the "1 heaped teaspoon (about 2 g)". Two (Q11, Q15) were still not good.
- **How I fixed it:** I gave the AI those answers and it revised the scoring (D-023). The README now shows two columns: the eval run only (Brew Buddy 17/25, baseline 20/25) and the version that includes my live re-checks (20/25). We also agreed that the better of two runs for Brew Buddy is not a fair comparison with a baseline run once. The honest conclusion is that the two versions are within run-to-run noise of each other, not that Brew Buddy is better.

**3. The AI built skip-LLM, and it over-engineered it.**
- **What the AI did:** to save money on "where is my order" messages, it built a regex gate that replied with a canned message and skipped the LLM. When the regex failed on edge cases it added a second stage, an embedding classifier, on top.
- **How I caught it:** I tested it instead of trusting it. The regex failed on hypothetical questions, restock questions and angry messages. On a clean test set the cascade still sent 3 false skips out of 10 (for example a shouting complaint with no anger keyword, and two Hinglish policy questions that looked like "order status" to the embedding model). A false skip gives a customer a canned reply when they needed a real answer. And the saving was tiny: only 1 of 15 eval questions took that path, and answer quality did not improve.
- **How I fixed it:** I removed skip-LLM completely (D-015), including code, tests and settings. Order-status questions now go through the normal LLM path, where the knowledge base entry kb-004 already tells the model to ask for the order number and hand over to support.

## 2. A decision I made against the AI (need 1)
<!-- Format: AI suggested | I chose | Why -->

**AI suggested:** after the eval showed Brew Buddy slightly behind the baseline on quality, the AI proposed prompt changes to make the model keep the details it was dropping. It A/B-tested several and recommended keeping one rule: "include any conditions, limits or time frames stated in the knowledge base" (D-020).

**I chose:** to drop the suggestion and revert the prompt to the original baseline wording (D-021).

**Why:** the rule felt like patching the prompt for the exact questions I had already seen, which is tuning to the test, not a real improvement. I did not take it on trust. I re-ran the full eval with and without it. The rule fixed one question (Q2), but the total number of good answers did not go up (the changes were within run-to-run noise), cost per 1,000 questions rose about 11% (Rs 20.34 to Rs 22.61, because answers got longer), and latency did not change. So the saving over the baseline fell from 65.1% to 61.3% for no measured quality gain. The measurement agreed with my instinct, so the rule was dropped and the final results use the original prompt.
