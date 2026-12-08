# Benchmarks

Inputs: the synthetic fixtures in `scripts/fixtures/`: a 2-page lab report (PDF and a tilted, tinted phone-photo JPEG)
with 23 known values and 3 medicines, and an invoice that must be rejected. Same machine and network for every run.
Raw output: `scripts/bench-results/`.

## Baseline: Gemini (`gemini-flash-lite-latest`), local dev server, 2026-12-08

Script: `scripts/bench-baseline.mjs`. Routes were compiled once before timing.

| Flow | Time | Result |
|---|---|---|
| Upload PDF (extract → summarize → medicines, run one after another by the browser) | 7.2 s (5.0 + 1.1 + 1.2) | 23/23 values transcribed, 3/3 medicines |
| Upload photo (same 3 calls) | 6.8 s (5.1 + 1.0 + 0.8) | 23/23 values transcribed, 3/3 medicines |
| Upload invoice | 2.3 s | Rejected correctly |
| Chat: "What is my HbA1c and what does it mean?" | 2.0 s | Correct |
| Chat: "Which values are outside the normal range?" | 1.6 s | **Missed MCHC 31.0 (range 31.5–34.5)** and said all other values were normal |
| Chat: "What medicines were prescribed?" | 1.1 s | Correct |
| Voice: "Is my cholesterol high?" | 1.0 s | Correct |
| Chat: long question (takes the vector-search path) | **129 s, then failed** | See below |

None of the timed chat questions used vector search: the route's `skipVectorSearch` shortcut skips it for short questions.

### What the long question showed
- `text-embedding-004` returns **404**: Gemini retired that embedding model.
- The Hugging Face fallback returns "Purchase pre-paid credits".
- The local MCP embedding server isn't running.
- The last fallback downloads a 322 MB model into `node_modules` on first use, which took minutes.

**Vector search is broken everywhere.** On Vercel the local fallback is skipped, so every retrieval returns `<nomatches>`,
and `/api/index-report` fails for every new report. Voice retrieval also returned `<nomatches>`.
The cross-user retrieval bug (no user filter on a shared namespace) is therefore **latent**: it isn't happening today,
but it would start the moment embeddings work again. The fix has to ship together with the new embeddings.

### What this meant for the migration
- The current models are **already fast** for chat and voice (1–2 s). The Azure models have to match that.
  So the benchmark must measure latency on every job, and voice should use the fastest tier that answers correctly.
- The real gaps are **correctness and reliability**:
  - a missed abnormal value
  - no structured lab data
  - dead embeddings and indexing
  - AI routes that don't check sign-in

## Azure (Microsoft Foundry), 2026-12-08

Script: `scripts/bench-models.ts` (run with `npx tsx scripts/bench-models.ts`). It calls the app's own `lib/ai` modules
directly, so there's no dev server in the timings. Each deployment is warmed up first. Raw output: `scripts/bench-results/azure-2026-12-08*.json`.
Azure's latency drifts by a second or more between batches, so settings were compared **alternating in the same batch**.

### Chosen setup

| Job | Deployment | Effort | Result | Baseline (Gemini) |
|---|---|---|---|---|
| Upload: read the PDF or photo into a flagged table + medicines + summary (one streamed call) | `gpt-5.6-sol` | `low` | First rows on screen 4.2–9.9 s, all done 10.0–15.5 s. 23/23 values, units and flags (MCHC flagged low), 3/3 medicines, right date, in 24 of 24 runs | 7.2 s (PDF), 6.8 s (photo) for an unstructured transcript, a summary and medicines, nothing flagged |
| Upload: invoice | same | same | Rejected in 1.9–2.5 s | 2.3 s |
| Chat | `gpt-6-luna` | `none` | First words 0.7–2.3 s, full answer 1.3–4.4 s (streamed). 24 of 24 answers correct, **all 13 out-of-range values named** | 1.1–2.0 s full answer (not streamed). Missed MCHC |
| Voice reply | `gpt-6-luna` | `none` | First sentence 0.6–1.3 s (speech can start then), done 1.3–2.0 s. Correct 8 of 8 | 1.0 s, two model calls in a row |
| Question embedding | `text-embedding-3-large`, 1024 dimensions | — | 0.3–0.7 s | Broken (404) |

Chat is accurate with reasoning off because the out-of-range flags are decided once, at upload, and the chat prompt
contains the flagged table (`lib/ai/report-context.ts`). The old chat had to compare numbers with ranges itself and missed one.

**Upload is slower to finish than before** (10–15 s vs about 7 s) but produces much more: every value with unit,
reference range and flag, as data the app can show in a table. The first rows appear after 4–10 s (usually 5–7 s), because the
call streams. `AZURE_EFFORT_REPORT=none` makes it faster (below), at the cost of no reasoning before judging the ranges.

### Report effort: `low` vs `none` (gpt-5.6-sol, alternating in one batch, 4 runs each per file)

| Effort | First rows | All done | Accuracy |
|---|---|---|---|
| `low` | 5.4–9.9 s | 10.8–15.5 s | 23/23 values and flags, 8 of 8 |
| `none` | 4.1–5.9 s | 9.8–11.7 s | 23/23 values and flags, 8 of 8 |

Over all of today's runs, `none` was fully accurate in 20 of 20 and `low` in 24 of 24, **on one synthetic report**.
That isn't enough to rule out mistakes on harder reference ranges. With luna, `none` did mislabel the tiered HbA1c range
(below), so `low` stays the default until real reports have been checked with `none`.

### What else was tried, and why it wasn't kept

| Setup | Result | Why not |
|---|---|---|
| One call, no streaming, PDF/photo read by the model: `gpt-6-astra` | 18.2–20.6 s, fully accurate | Same accuracy as sol, slower |
| Same with `gpt-5.6-sol` | 12.1–16.1 s, fully accurate | Kept, but streamed (rows show early) |
| Azure Content Understanding OCR (`prebuilt-layout`) first, then astra / sol on the OCR text | 21.4–22.3 s / 14.5–15.5 s, fully accurate | OCR alone takes 3.3–6.1 s and gives no accuracy gain over the model reading the file |
| OCR, then the tables split into ~6-row parallel `gpt-6-luna` calls, then a summary call | Table ready 8.3–10.8 s, all done 12.2–15.0 s. With effort `none`, **HbA1c 7.1 flagged normal in 2 of 4 runs** (range "Diabetic ≥ 6.5"); `low` fixed it | Not faster than one streamed sol call, and three moving parts instead of one |
| One `gpt-6-luna` call (effort `none`) on the file | 15.4–16.6 s; misread MCV 78.1 as 78 once | Slower and less accurate than sol |
| Azure priority processing (`serviceTier: "priority"`) on luna | 13.4–18.7 s | No faster; costs more |
| A `keyFindings` list in the output | ~100 extra output tokens, about 1–2 s | Repeated the flagged rows; removed |

### Effort values each deployment accepts (checked against Azure)
- `gpt-6-luna`, `gpt-5.6-sol`: none, low, medium, high, xhigh, max
- `gpt-6-astra`: low, medium, high, xhigh, max
- `minimal` is rejected by all three.

### Limits of these numbers
- One synthetic 2-page report (PDF and a tilted photo) and one invoice. Real reports (longer, other layouts, Indian
  languages) still need checking once uploads go through the new route.
- Run from a laptop on home internet. Vercel's servers will add or remove a little network time.
