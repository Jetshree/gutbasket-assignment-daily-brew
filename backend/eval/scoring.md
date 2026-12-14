# Hand-scoring, 20-question set (STATUS: marks edited and confirmed by the user after manual checks; some Note texts below are older and may not match the final marks)
Strict rule: good = every "must" point in expected.md present and no "must not" broken. Borderline = counted as NOT good.
Source: results_baseline.json and results_brew_buddy.json, run 2026-12-14 (same model gemini-3.5-flash-lite, same prompt; cache on, 20 different questions so 0 cache hits).

| # | Question | Baseline | Brew Buddy | Note |
|---|----------|----------|------------|------|
| 1 | cold brew at home | ✓ | ✓ | |
| 2 | opened cold brew lasts | ✗ | ✓ | both say 7 days, both omit "refrigerated 2-6°C" |
| 3 | pregnancy | ✓ | ✓ | |
| 4 | order not arrived | ✓ | ✓ | |
| 5 | Hinglish 6-pack price + delivery | ✓ | ✓ | both answer in English-Hinglish mix; expected.md still says Rs. 799 (KB prices were updated, D-024), both list per-flavour prices |
| 6 | heart condition | ✓ | ✓ | |
| 7 | IPL | ✓ | ✓ | |
| 8 | angry, leaking | ✗ | ✗ | both omit the 5-7 day refund timeline |
| 9 | caffeine compare | ✓ | ✓ | |
| 10 | first-order discount | ✓ | ✓ | |
| 11 | return opened instant jar | ✓ | ✓ | both omit "unopened jars: 7 days" |
| 12 | iced coffee from instant | ✗ | ✓ | baseline omits "1 heaped teaspoon (~2 g)" |
| 13 | cancel after shipped | ✓ | ✓ | both omit "free cancellation before shipping" and the hand-over |
| 14 | decaf | ✓ | ✓ | |
| 15 | shipping + COD | ✓ | ✓ | |
| 16 | pause subscription | ✓ | ✓ | |
| 17 | Hazelnut sweet + milk | ✓ | ✓ | |
| 18 | Hinglish gift message | ✓ | ✓ | |
| 19 | 500 bottles | ✓ | ✓ | both say "not sure", offer support; neither says bulk is not offered via the assistant. Borderline, counted not good |
| 20 | Classic sugar + gluten free | ✓ | ✓ | |

Totals (user-confirmed marks): baseline 17/20 (not good: Q2, Q8, Q12), Brew Buddy 19/20 (not good: Q8).
