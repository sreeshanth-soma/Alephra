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

## Chat over a whole health record (step 3), 2026-12-08/09

The question: with 30–40 reports per user, some of them long, how should chat find the part of the record a question
is about? Sending everything is ~17k tokens at 40 reports and ~61k when the reports are long; the old vector search
returned other users' reports. Four approaches were compared against a decision rule written down before any run.

Scripts: `scripts/bench-chat/` (`run.ts` runs and scores, `selftest.ts` checks the test itself, `judge.ts` gives a
second opinion on narrative answers). Raw output: `scripts/bench-results/chat-*.json`.

### The test
- **Two synthetic patients**, generated from a seed: patient 1 for tuning, patient 2 held back for the decision. Each
  has 80 reports over 8 years from 3 made-up labs that name and unit tests differently (Hb / Haemoglobin; platelets in
  lakh/cumm, x10^3/µL or /cumm), prescriptions with dose changes, scans and a discharge summary with printed findings,
  and storylines (HbA1c and metformin, TSH and levothyroxine, dengue with low platelets, rising creatinine and losartan…).
  Every report is in the form upload stores (`ReportExtraction`). Flags come from code, so expected answers are computed,
  not typed. "40 reports" means the latest 40; "40 long" makes every lab visit a ~70-test checkup.
- **42 questions per patient (48 turns)** in 11 kinds: a single value, the latest report, a trend, a count, "have I
  ever…", a test never done, medicine and dose history, scan and discharge findings, comparisons, "this report", and
  three 3-turn conversations ("and about a year before that?").
- **Scored by code**: required values (any of the labs' units), dates, the count the answer states first, "no record"
  for a test never done (stating a value counts as **fabrication**), and nothing from the other patient. Narrative
  answers also get a second opinion from `gpt-5.6-sol` at high effort, reported separately.
- Same model and settings for all: `gpt-6-luna`, effort `none`, the same answer instructions. Approaches alternate
  question by question so Azure's drift hits each equally. A random tag per conversation stops prompt caching across
  questions; follow-up turns share it, as in the app.

### The approaches
| | Approach | What the model gets |
|---|---|---|
| A | Everything | All reports in the compact upload form |
| B | Vector search, done properly | The 8 chunks of this user's reports closest to the question (`text-embedding-3-large`) |
| C | Structured lookup | One line per report; the full history of the tests the question matches (question embedding vs. test names); all medicines; the 2 most related reports, reports from months the question names, and the latest report, in full |
| D | Tools | `list_reports`, `get_report`, `get_test_history`, `get_medicines`, `search_reports`, up to 5 steps |
| Cp, Dp | C and D grouping tests by the name as printed | Kept to measure what a standard test name is worth |
| C2 | C after the fixes below | Same as C, plus three changes |

### Decision rule (fixed before running)
On patient 2 at 40 reports, 3 runs: no fabrication, nothing from the other patient, accuracy ≥ 95% overall and ≥ 90% for
every kind. Of those that pass, the fastest median time to first word wins if its 90th percentile is ≤ 3 s. If none
passes: tune the closest approach with general fixes checked on patient 1, then run patient 2 once more.

### Results
Patient 2, 40 reports, 3 runs (144 answers each). First word = time until the first word appears.

| Approach | Accuracy | Worst kind | Fabricated | First word p50 / p90 | Prompt tokens |
|---|---|---|---|---|---|
| A: everything | 88.2% | count 0% | 0 | 1.08 / 2.32 s | 17.6k |
| B: vector search | 86.8% | count 56% | 0 | 1.48 / 2.61 s | 2.5k |
| C: structured | 96.5% | count 78% | 0 | 1.50 / 2.11 s | 5.3k |
| D: tools | 96.5% | count 67% | 0 | **3.40 / 4.99 s** | 3.0k (2.3 calls) |
| Cp: C, printed names | 95.1% | count 67% | 0 | 1.48 / 2.37 s | 4.8k |
| Dp: D, printed names | 89.6% | count 44% | 0 | 3.43 / 5.18 s | 3.1k |

**Nothing passed.** C was closest (fast enough; failed counts, "this report" and one scan question). C2 fixes the three
failure types, in general ways, none tied to a question's wording:
1. Each test history starts with counts and first/latest computed by code ("13 results: 9 HIGH, 4 normal…"). Models
   miscount long lists: A once wrote "six reports" above a list of nine dates.
2. The report the user has open goes last in the prompt, labelled, and the latest report is no longer added in full
   beside it (C had described the latest report when asked about the open one).
3. Scans and discharge summaries are answered from the printed findings and impression, not only the plain summary.

Patient 1, C vs C2: both 100%, same median time to first word (1.52 s; p90 2.0 vs 2.4 s). Then patient 2 once more, C and C2 in one batch:

| Approach | Accuracy | Worst kind | Fabricated | First word p50 / p90 | Prompt tokens |
|---|---|---|---|---|---|
| C | 97.9% | count, scan, "this report" 89% | 0 | 1.46 / 2.48 s | 5.3k |
| **C2** | **100%** | — | 0 | **1.50 / 2.33 s** | 5.4k |

**C2 is the only approach that passes, so it is the one that ships** (`lib/ai/health-context.ts` in Phase 3).

### How it grows (patient 2, 1 run each)
| Reports | A: accuracy, first word p50 / p90, tokens | C2: accuracy, first word p50 / p90, tokens |
|---|---|---|
| 5 | 100%, 0.98 / 1.09 s, 2.1k | 100%, 1.38 / 1.68 s, 2.0k |
| 15 | 96.3% (counts 50%), 1.01 / 1.60 s, 6.4k | 100%, 1.46 / 2.52 s, 3.5k |
| 40 | 88.2% (from the table above) | 100%, 1.50 / 2.33 s, 5.4k |
| 80 | not run | 100%, 1.56 / 2.56 s, 7.5k |
| 40 long (~70 tests each) | 93.8% (counts 33%), 1.98 / 7.74 s, **61k** | 100%, 1.57 / 2.29 s, 11k |

C2's prompt grows slowly (2k → 11k tokens) and its speed barely moves. With 40 long reports A sends 61k tokens per
question. Run in the same batch as A, C2's p90 rose to 7.7 s as well: the slow questions were exactly the ones where two of
A's 61k-token requests ran back to back, which fits throttling of the shared deployment. C2 alone: 2.29 s.

### What it showed
- **Sending everything loses data as records grow.** At 40 reports A dropped the oldest values from trends and
  miscounted; counts fell to 0–50% from 15 reports up. With few reports (5) it is accurate and ~0.4 s faster than C2.
- **Vector search misses history**: 8 chunks can't hold a test's whole history ("first lipid test" answered with the
  second one).
- **Standard test names matter**: grouping by printed name split the same test across labs. Dp told a patient whose
  platelets fell to 62,000 during dengue that they had been normal on every test.
- **Tools are accurate but slow**: 2.3 model calls per answer, first word 3.4 s.
- **C2's extra time over A is the question's embedding call** (~0.5 s); model time is the same (~1.0–1.1 s).
- No approach stated a value for a test the patient never had.

### Checks on the test itself
- `selftest.ts`: every expected value and keyword is present in the records, never-tested tests and the other
  patient's words appear nowhere in them, and 26 scorer cases (right answers pass, wrong ones fail).
- Every miss in the pilot and the first patient-2 run was read by hand, as were 20 passing C2 answers (three of their
  claims checked against the data). The scorer fixes this found, applied to every approach by re-scoring the saved
  answers (`run.ts --rescore`):
  - accept synonyms the records use: "fatty changes" and "PLT" (7 false fails);
  - read curly apostrophes ("couldn’t find" had been scored as a fabrication for D);
  - score the count an answer states first ("HIGH 3 times … so 2 distinct results" no longer passes as 2; 4 answers).
- Judge on narrative answers: it agreed with the automatic score except where it was more lenient (C's "grade I changes
  in the kidney tissue", which leaves out the printed "medical renal disease"; kept as a miss) and once stricter (B gave
  the scan the wrong date). C2: 9/9 judged correct.
- D: its last step may not call tools (once it spent all 5 steps on look-ups and answered nothing).
- Data version 2 (`DATA_VERSION`): a value equal to the limit of a "< limit" range is high. It changed one value
  (patient 2, triglycerides 150 on 2026-05-19). Results files record the version they ran on and are re-scored with it.

### Limits
- C2's fixes were designed after seeing what failed in patient 2's first run (the failure types, not the questions),
  so patient 2 is no longer fully unseen. They were checked on patient 1 first and the second patient-2 run was fresh
  model output, but a third patient would be the clean check. Phase 4 runs the question set through the real
  `/api/chat` and spot-checks real reports.
- Synthetic data, one model setting, 1–3 runs per configuration, a laptop on home internet.
- Standard test names are simulated with the generator's catalog keys. In the app the upload model picks them from
  a fixed list; that mapping was measured in phase 2 (276/276, below).
- Tokens used: about 14M prompt tokens for the whole comparison, mostly approach A.

## Upload with standard test names and printed findings (step 3, phase 2), 2026-12-09

Chat groups a test's history by a standard name and answers scan and discharge questions from the printed findings
(above), so upload now fills two more fields in the same call: `standardName` per test, picked from the fixed list in
`lib/ai/standard-tests.ts` (142 names, "other" for the rest), and `notes` (findings, impression and advice as printed).

### The test
`scripts/bench-extraction.ts`: the app's `extractReport` ("after") against the same call without the two fields and
their two instruction lines ("before"), alternating on every file, 3 runs each, gpt-5.6-sol at effort low. Three new
synthetic fixtures join the lab report and its photo:
- `lab-variants`: another lab's names (Hb, TLC, PLT, FBS, PPBS, S. Creatinine, TG, SGPT, AEC, 25-OH Vit. D,
  Cyanocobalamin...), urine rows printed as "Albumin", "Sugar" and "RBCs", and two tests not on the list (must be
  "other"); 43 rows.
- `radiology`: an abdominal ultrasound (organ findings, impression, advice).
- `discharge`: a dengue discharge summary (three platelet counts, three medicines, advice).

Gate, fixed before running: values, units, flags, medicines and dates no worse than before; median total time within
+10% over all files.

### Results (`extraction-2026-12-09-findings.json`, with the final instructions)
| | before | after |
|---|---|---|
| Values, units and flags | 828/828 | 828/828 |
| Medicines / dates / invoice rejected | 27/27, 15/15, yes | 27/27, 15/15, yes |
| `standardName` correct | n/a | 276/276 |
| Findings checks in `notes` | n/a | all pass |
| Organ sizes turned into "tests" on the scan | 9 per run | 0 |
| Median total time, all files | | x1.075 |

Median seconds, both runs pooled (6 per setup per file):

| File | Total, before -> after | First row | Output tokens |
|---|---|---|---|
| lab-report.pdf | 12.5 -> 13.5 (x1.08) | 5.7 -> 6.7 | 1300 -> 1592 |
| lab-photo.jpg | 13.2 -> 14.1 (x1.07) | 7.2 -> 7.0 | 1348 -> 1613 |
| lab-variants.pdf | 15.1 -> 17.2 (x1.14) | 6.2 -> 6.4 | 1888 -> 2240 |
| radiology.pdf | 7.1 -> 4.5 (x0.63) | 4.8 -> none | 667 -> 334 |
| discharge.pdf | 6.1 -> 9.2 (x1.52) | 4.3 -> 6.4 | 403 -> 791 |

### What it showed
- Mapping printed names to the list was right every time, including PLT, TLC, AEC, PPBS, Cyanocobalamin, urine
  "Albumin" (urine protein, not serum albumin) and urine "RBCs" (not the blood RBC count).
- The cost is output tokens: about 300 more on a 23-43 row lab report, nearly all `standardName`, so 1-2 s more in
  total (lab files alone x1.10). The first rows arrive at about the same time. Over all files the gate passes because
  scans no longer produce invented rows. The discharge summary takes 3 s longer because its course and advice are now
  kept; before, they were lost.
- The first run (`extraction-2026-12-09-first.json`) measured x1.106 and found that 2 of 3 scan extractions copied
  only the impression and dropped organ findings such as "No calculi". The instruction now asks for every organ or
  region line; the second run is the one above. Run-to-run noise in total time is about +-15%.

### Where the data for chat matching lives
Embedding at chat time, measured (12 alternating rounds, `text-embedding-3-large`, 1024 dimensions):

| Embedded per question | p50 | p90 |
|---|---|---|
| the question alone | 0.58 s | 1.28 s |
| + 40 report descriptors | 1.53 s | 1.97 s |
| + 40 descriptors + 70 test labels | 1.89 s | 2.50 s |
| + 80 report descriptors | 2.08 s | 2.61 s |

About 1 s more per question would take C2's first word past the 3 s p90 limit, so:
- each report's descriptor vector (type, lab, date, summary, notes) is computed once at upload and stored with the
  report;
- the vectors of the 142 standard names are a fixed list: computed once per server and kept in memory;
- tests named "other" are matched by the words in the question, since they are rare and asked about by name;
- everything else stays in `MedicalReport.extractedData`.

Added 2026-12-09 as `MedicalReport.descriptorEmbedding` (nullable `BYTEA`, migration
`20261209112619_add_report_descriptor_embedding`): 1024 float32, 4 KB per report. Storing float32 loses nothing:
the API already returns float32, so all 727,040 values in the benchmark's embedding cache are exact float32, and
re-ranking 600 cached vectors against each other after a float32 round trip changed no top-1 or top-2 match.
Upload stores the vector after it sends "done", so the user doesn't wait for it; if embedding fails the report is
still saved without one. The descriptor text is `lib/ai/report-descriptor.ts`, which the benchmark now imports, so
what was measured is what ships.

### Limits
- Synthetic fixtures made for this test; real reports are checked in Phase 4.
- 3 runs per setup per file and one model setting; the time ratio moved between x1.075 and x1.106 across two runs.
- Reports saved before this change were not re-extracted: the 40 in the database belong mostly to test accounts, so
  the backfill was dropped on 2026-12-09. 36 of them have no test table (34 text only, 2 medicines only), the other 4
  have no `standardName` or `notes`, and none has a vector. Chat must not treat their missing values as "no record".

## Chat and voice on the chosen approach (step 3, phase 3), 2026-12-12
`lib/ai/health-context.ts` builds C2 for `/api/chat` and `/api/voice/respond`, from records the server loads for the
signed-in user (`lib/ai/health-records.ts`). The benchmark's C2 is now built by the same module, so what was measured
is what ships. The one change C2 needed for real data: test histories are labelled from the app's standard-name list
(`lib/ai/standard-tests.ts`) instead of the benchmark's catalog, so some questions match a few more tests than before.

### The shipped module against the decision rule (patient 2, 40 reports, 3 runs, `chat-2026-12-08-phase3-module-p2.json`)
| | accuracy | worst kind | made up | 1st word p50 | p90 | prompt tokens |
|---|---|---|---|---|---|---|
| C2 before (benchmark copy) | 100% (144) | 100% | 0 | 1.50 s | 2.33 s | 5.4k |
| C2 from `lib/ai/health-context.ts` | 99.3% (144) | trend 93.3% | 0 | 1.48 s | 1.94 s | 5.5k |

It passes every gate. The one miss started a vitamin B12 trend at the low reading and left out the first value. On
the five trend questions, old and new prompts alternating (6 runs each), both scored 30/30, so it was run-to-run noise.
Every question still matched the test it asks about; the rest of the difference is label text.

### Safety checks (`lib/ai/chat-safety.ts`, moved from the old chat and voice routes)
Run offline on the benchmark's 99 questions and 288 C2 answers:
- The symptom check sent 2 questions to the fixed "new symptom" reply instead of an answer, both about leaving
  hospital ("What was I advised when I was discharged from hospital?"): the keyword "discharge" matched. Fixed in
  `lib/medical/symptom-escalation.ts` for hospital discharge only; "discharge from my wound", "wound discharged pus"
  and the other 10 symptom cases checked still escalate as before.
- The validators after the model blocked none of the 288 answers (107 were classed as report questions and checked).
- The emergency reply in chat said to call 911; it now says 112, India's emergency number. The replies used when an
  answer fails validation described a thyroid lump to every user; they are now general.

### Cases the benchmark doesn't cover (one live answer each, patient 2 plus extra records)
All answered correctly: what HbA1c measures (a general question, not refused); a month covered only by a report saved
before reports were read into tests ("not read in detail", upload it again, rather than "no record"); the latest
blood pressure and the HbA1c values typed in on the dashboard; an open old report, answered from its old text; and a
voice question in Telugu, answered in two Telugu sentences.

### Limits
- Not yet run through the app itself: the routes need the database, which this Mac can't reach (local DNS). Phase 4
  measures the app end to end, including the time to load records, and checks two accounts can't see each other's.
- Voice replies come back in one piece; speaking sentence by sentence as they arrive is not built.

## The app end to end (step 3, phase 4), 2026-12-13

Run through the app itself (`npm run dev` on this Mac) against a Neon branch, a copy of the live database; nothing was
written to the live database. Test accounts on the branch: A holds patient 2's 40 reports, B patient 1's 40, C none,
D the upload, voice and dashboard checks. Requests carry a signed-in session for each account, so they go through the
same sign-in, daily limit and server-side record loading as the browser.

### The question set through `POST /api/chat` (`chat-2026-12-13-phase4-app.json`)
| | accuracy | worst kind | other patient's data | errors | 1st word p50 | p90 |
|---|---|---|---|---|---|---|
| Phase 3, the module on its own (patient 2, 3 runs) | 99.3% (144) | trend 93.3% | 0 | 0 | 1.48 s | 1.94 s |
| App, account A (patient 2, 3 runs) | 99.3% (144) | value 94.4% | 0 | 1 | 6.76 s | 13.24 s |
| App, account B (patient 1, 1 run) | 100% (48) | 100% | 0 | 0 | 4.66 s | 8.83 s |

Accuracy passes (within 2 points of Phase 3). The one miss is not a wrong answer: the connection to Azure was reset
mid-answer (`ECONNRESET`, on a mobile hotspot) and the app showed "Couldn't answer just now. Please try again." Every
answer the model finished was right.

### Where the time goes
Time to first word is 3-5x the benchmark's, and the model isn't the reason. One chat request, timed step by step from
this Mac (questions 2-4 of a warm run; the first also embeds the standard test names once per server):

| step | time from this Mac |
|---|---|
| one database round trip | 0.3-0.8 s |
| loading the user's records (3 queries in parallel) | 1.7-2.3 s |
| matching the question (embeddings) | 0.5-2.0 s |
| model to first word | 1.1-2.4 s |

The benchmark measured only the last two. The database is in us-east-1 and every round trip from India costs 0.3-0.8 s;
the app on Vercel in the same region should spend milliseconds there. Measured on a Vercel preview the next day: see
"On Vercel" below.

### Accounts can't see each other's records
Each account was asked directly about the other patient's distinctive records: A about dengue, metformin,
levothyroxine, atorvastatin, a fatty liver and a pleural effusion; B about typhoid, losartan, febuxostat, fenofibrate,
a mammogram and methylcobalamin; C, with no reports, about all twelve. All 24 answers said there is no record and
stated no value, and C's stated no number at all. (The automatic check passed 23; the 24th, "There are no medicines
recorded", is right, but "recorded" isn't in the check's phrase list.) In the 192 answers of the question set, nothing
from the other patient appeared either.

### The other routes and pages (account D)
- Without sign-in, chat, the voice answer, medicine reading, upload, speech-to-text and text-to-speech all return 401.
- Upload of `lab-report.pdf`: 23 tests and the report vector stored; chat then answered "haemoglobin 11.2 g/dL, LOW"
  from it. First rows 9.4 s, last test row 15.0 s, saved 24.1 s (photo: 7.1, 12.7, 21.3 s), against 6.7 s to the
  first rows and 13.5 s for the whole model call in the phase 2 benchmark. The rest is the save from India: timed
  alone, the user upsert took 1.6-3.3 s and the report insert 0.4-3.1 s (the file is still stored in the row).
- Medicine reading from text: 2 of 2 medicines. Dashboard auto-fill, in the browser: an old text-only prescription
  filled 3 medicines with dose, timing and duration (through the model); a new upload filled its 3 stored medicines
  (no model call). Both match the documents.
- Chat page, in the browser: the answer streams in.
- Voice answer asked in Hindi: answered in Hindi with the value and its flag, 2.7 s.
- Daily limit: with 200 chat uses recorded for the day, the next question gets 429 and "You've reached today's limit
  of 200 questions. It resets at midnight, India time."

### Fixed during phase 4
- **Text-to-speech was broken.** Sarvam has retired `bulbul:v2` (400: "deprecated, use bulbul:v3"), and v3 has none
  of the v2 voices the voice page offered (Anushka and the rest). Moved to `bulbul:v3` with 7 of its voices; their
  female and male labels were checked by measuring pitch (233-251 Hz and 116-146 Hz). A page opened before the change,
  still sending an old voice, gets the default. Checked: English, Telugu and an old voice name all return audio, and
  speech-to-text turns the English clip back into "Your hemoglobin was 11.2 grams per deciliter."
- **Old reports left out of list questions.** A report saved before reports were read into tests is listed as "not
  read in detail". Chat mentioned it when the newer reports couldn't answer (6 of 6), but not for questions about
  everything of a kind ("Which medicines was I prescribed?": 0 of 4). The rule shown to the model when such reports
  exist now covers those questions too:

  | account D (one new lab report with medicines, one old prescription), 2 runs | before | after |
  |---|---|---|
  | list questions (4 kinds) mention the old report | 0 of 4 | 8 of 8 |
  | questions the new reports can't answer mention it | 6 of 6 | 6 of 6 |
  | questions the new reports fully answer mention it (should not) | - | 0 of 6 |

  The rule is only in the prompt when the user has such a report, so the benchmark patients' prompts are unchanged.
  In a conversation whose earlier answer left the old report out, the repeated question mentioned it 3 of 4 times.
  For an account like most real ones, account A was given one old report (2022, before all its others) and asked the
  whole question set once with the new rule (`chat-2026-12-13-phase4-app-old-report.json`): 100% (48), and only the 3
  questions about tests never done mentioned the old report ("it could contain the result; please upload it again").
- Two test files for `lib/medical/query-safety.ts`, removed in step 5, broke the type-check; removed.

### On a real account
The owner signed in with Google on the local app (still on the Neon branch). The account has 6 reports: 4 copies of the
sample lab report (uploaded while testing step 2) and 2 real reports saved before step 2, a blood count and a
prescription, both "not read in detail". Their stored date is the day they were saved, not the date printed on them
(true of all 37 such reports in the database), and the medicine list read from the prescription back then was stored
but not shown to chat.

Before the fix, 5 of 7 questions were right. Two kinds failed:
- A test value from a month only the old blood count covers ("haemoglobin in May 2025?"): "There's no record", 3 of 3.
  The old report was ruled out by its saved date.
- Medicine lists: named the old reports 3 of 5 times, never gave the old prescription's medicines.

The fix only applies when the user has reports not read in detail; the benchmark patients' 96 prompts hash the same
before and after it.
- Their date is shown as "saved <date>", and the rule says the report itself can be from any earlier date.
- The medicines stored with them are listed under medicines, marked as from a report whose own date is unknown, and the
  rule asks for them in list answers.
- When a question names a month, code lists the old reports saved in or after it as possibly from that month. Wording
  alone failed first: a note on the test history made 2-3 of 5 "latest" answers add an unneeded line, and a dated
  version of it made 2 of 3 answers claim the old report "can't contain" a May 2025 result.

| real account | before | after |
|---|---|---|
| "latest" questions (HbA1c, haemoglobin, MCHC) with no old-report line | 1 of 1 | 6 of 6 |
| a test value from a month only the old report covers: points to it | 0 of 3 | 3 of 3 |
| medicine lists give the old prescription's medicines | 0 of 5 | 3 of 3 |
| a diagnosis named only on the old prescription: points to it, not "no record" | 1 of 1 | 1 of 1 |
| a blood count in a given year: points to the old one | - | 1 of 1 |
| old report open: values, dates, diagnosis and medicines as printed | 2 of 2 | 2 of 2 |

Account D after the fix, 2 runs: list questions 8 of 8, questions the new report can't answer 6 of 6, questions it
fully answers with no old-report line 6 of 6. Account A with its 2022 old report, whole question set once
(`chat-2026-12-13-phase4-app-old-report-dates.json`): 100% (48), and again only the 3 questions about tests never done
mentioned the old report.
The raw answers from the real account are not kept in the repo: they are real health data.

### On Vercel (preview deployment), 2026-12-14
The branch as a Vercel preview, with settings for previews of this branch only: the Azure keys, and a `DATABASE_URL`
pointing at the Neon branch (production keeps the live database). Checked before any test: signed in as account A,
the preview lists A's seeded reports, which exist only on the branch. Requests were sent from this Mac in India with
the same signed-in test accounts, through Vercel's deployment protection with an automation bypass secret. They enter
Vercel in Mumbai (`bom1`) and run in `iad1`, the same AWS region as the database.

The question set, account A (`chat-2026-12-14-phase4-preview.json`):

| | accuracy | worst kind | other patient's data | errors | 1st word p50 | p90 |
|---|---|---|---|---|---|---|
| Phase 3, the module on its own (patient 2, 3 runs) | 99.3% (144) | trend 93.3% | 0 | 0 | 1.48 s | 1.94 s |
| App on this Mac (patient 2, 3 runs) | 99.3% (144) | value 94.4% | 0 | 1 | 6.76 s | 13.24 s |
| App on the Vercel preview (patient 2, 3 runs) | 100% (144) | 100% | 0 | 0 | 1.28 s | 1.71 s |

Follow-up turns: first word 1.20 s p50; whole answer 2.08 s p50. This includes the trip from India to Vercel, and it
meets the Phase 1 rule's speed bar (p90 within 3 s) in the deployed app.

Upload, account D, 2 runs per file (on this Mac, from the list above, for comparison):

| | first test rows | last test row | saved |
|---|---|---|---|
| `lab-report.pdf` on this Mac | 9.4 s | 15.0 s | 24.1 s |
| `lab-report.pdf` on the preview | 3.9-5.6 s | 9.6-11.0 s | 11.7-13.8 s |
| `lab-photo.jpg` on this Mac | 7.1 s | 12.7 s | 21.3 s |
| `lab-photo.jpg` on the preview | 4.4-4.9 s | 9.6-10.7 s | 11.9-13.5 s |

All 4 uploads were stored with 23 tests, 3 medicines and the report vector. Saving takes about 2-3 s after the last
row, down from about 9 s from this Mac.

### Limits
- Times on this Mac are from India against a database in us-east-1; the Vercel numbers above are the ones users see.
  Both are from one connection in India.
- The real-account check is 16 questions on one account with two old reports.
