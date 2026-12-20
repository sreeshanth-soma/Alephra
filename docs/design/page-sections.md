# What each page holds

18 Dec 2026. A fresh pass over every signed-in page, starting from what people come to Alephra for rather than from the sections the pages already had. The examples use test account A.

## How this was decided

**What Alephra has.** Four kinds of thing, all read from the user's own uploads:
- **Documents:** lab reports, prescriptions, scans, discharge summaries.
- **Numbers over time:** each test matched across labs and dates.
- **Medicines:** from prescriptions.
- **Answers:** from Ask.

**When people come.** People come back for four reasons:
- **A new report arrives:** what does it say, and is it better or worse?
- **Before a doctor's visit:** what do I show, and what do I ask?
- **A question comes up.**
- **What am I taking?**

**What people use.** In the 20 accounts in the test copy of the database:
- Uploading and reading reports is what people use.
- 6 logged vitals, and 6 marked medicine stock.
- Nobody used appointments.

**The test for a section.** A section stays only if both are true:
- It answers its page's question from real records.
- It changes what the person understands or does.

Sections that only repeat another page, or that are empty most of the time, go.

**Status labels:**
- **Exists:** in the app today.
- **Computed:** new, but built by code from data already stored.
- **Needs a service:** new text, AI output or tables. Left out for now.

## The menu

**Home, Reports, Ask, Care,** plus Upload a report on every page. Results is merged into Home (decided 18 Dec). Each tab holds one of the four kinds of thing: numbers on Home, documents on Reports, answers on Ask, medicines on Care.

## Home: "How am I doing, and what needs me?"

| # | Section | Why it's here | Status |
|---|---|---|---|
| 1 | **Greeting and one status line:** "4 results need a look." or "Nothing outside range now." | The answer in one glance. | Exists |
| 2 | **What changed,** one sentence about the newest report. For a lab report: "Your kidney function test and urine routine report from 24 Nov has 3 results outside range. Creatinine has gone up at every test since January 2023, from 0.92 to 1.41 mg/dL." For a prescription: "Your prescription from Dr. Kavitha Reddy on 2 Mar adds vitamin D3, weekly for 8 weeks." Then Open the report. | People come when a new report arrives. | Lab sentence exists; the prescription sentence is computed |
| 3 | **Ask box.** | Asking is the main thing to do after reading. | Exists |
| 4 | **Due soon:** a medicine marked running low, reminders in the next 7 days, and an appointment in the next 14 days. Hidden when nothing is due. | It's what needs doing, not just reading. Hidden when empty because most people don't use Care, and an empty box on Home is clutter. | Exists as Coming up; hiding it and adding the running-low medicines is computed |
| 5 | **Your results:** the 3D body, search, chips (Outside range, All tests, each body system, Measured by you) and the list. Outside range is picked when Home opens. It shows the results outside range with their change, then the quiet line for CRP and Widal. Above the chips: "67 of 73 in range". | Every number lives here now. The body shows where the problems are and is a way into them: every organ shows its latest results, pointing at one names it, and tapping one shows its tests. Systems that aren't one organ are chips under the body. | Exists, from Results; the body is new |

**Cut from Home:**
- **The big 67/73 tile:** it becomes one line above the results. An in-range total mixes urine colour with creatinine and doesn't change what anyone does. The status line and the Outside range list say what matters.
- **The Coming up tile and its empty state:** Due soon replaces it.
- **The body-system tiles:** the chips and the body do their job.
- **Medicine lists:** they belong to Care.

**Other states:**
- **No reports:** only "upload your first report", as today.
- **One report:** no trend sentence; "Upload an earlier report to see what changed."

## Reports: "Which documents do I have?"

| # | Section | Why | Status |
|---|---|---|---|
| 1 | **Upload** (the drop box). | The place people expect it. | Exists |
| 2 | **Find:** search, and kind chips (Lab tests, Prescriptions, Scans, Hospital stays). | 40 reports is too many to scroll. | Exists |
| 3 | **The list by year.** Each row has the date, the title, the lab or doctor, and one outcome: "3 of 20 outside range", "4 medicines" or "Findings". One full-width list; older years fold to one line each. | The archive. | Exists |
| 4 | **Shared links:** every link that still works, which report it opens, when it stops, how many views, and Stop. | Trust: you can see who can open your records, in one place. | Computed: the share-links service already returns them all; today they only show per report |

**Cut from Reports:**
- **Year chips:** the list already has year headings, and older years fold.
- **Delete all reports at the bottom:** it moves to the account menu as "Delete my account and all my data". The privacy page already promises this. Built 18 Dec, live since 19 Dec.

## One report: "What did this document say?"

**Lab report**

| # | Section | Why | Status |
|---|---|---|---|
| 1 | **Title, lab and date.** Ask about this report, Share and Open the original, with Delete under More. | Where it came from, and what you can do with it. | Exists |
| 2 | **What it says:** "3 of 20 results are outside range: creatinine, eGFR and urine protein", then the saved summary. | The answer first. | Exists |
| 3 | **Compared with your last results:** tests that came back into range or newly went outside it, and how each result outside range moved ("creatinine 1.38 to 1.41, still high"). | "Is it better or worse?" is the first question when a report arrives, and today you have to read every row to answer it. | Computed |
| 4 | **Results as printed,** panel by panel. Each row has the value, the word, a range bar and the previous result, and opens the test's page. | Trust: it matches the paper. | Exists |
| 5 | **The text read from the report,** and the original file. | To check what was read. | Exists |

The 17/20 count tile is cut, because section 2 says the same thing in words.

**Prescription**
- **Doctor, clinic and date.**
- **What changed from the last prescription:** started, stopped, or the dose changed. *Computed.*
- **The medicines as printed:** dose, how often, and for how long.
- **The doctor's note as printed.**
- "These medicines are on Care", when this is the latest prescription.

**Scan or hospital stay:** the findings, impression or discharge advice as printed, then Ask about it. Nothing is rewritten.

## One test: "What's the story of this test?"

| # | Section | Why | Status |
|---|---|---|---|
| 1 | **Name and group, and "13 results from 3 labs, Jan 2023 to Nov 2026",** with a back link to Home. | Context. | Exists |
| 2 | **The latest value against its range,** the change since the previous result, and since the first. | The answer first. | Exists |
| 3 | **The chart:** the range shaded, and the medicines you were prescribed on the same dates. | The story over time. | Exists |
| 4 | **Every result,** folded after 6, each opening its report. Then Entered by you, and Add a result. | The evidence. | Exists |
| 5 | **Related tests from the same group.** | Creatinine means more beside eGFR. | Exists |
| 6 | **Ask about this test:** three questions that open in Ask. | The next step. | Exists |

**Left out until each has its own plan:** what the test measures (needs sourced text), questions for your doctor, and doctors' notes that mention the test. Each needs a service.

## Ask: "Answer my question from my records."

1. **What to ask about:** all records, or one report. *Exists.*
2. **Before the first question:** three questions built from your records, and Ask by voice in 10 languages. *Exists.*
3. **The conversation:** answers say plainly what the records can't tell. Stop answering, Clear conversation, and "Kept in this browser only". *Exists.*

Nothing is cut. Later, needing a service: "This answer used" (the reports behind an answer) and a chart under answers about one test.

## Care: "What do I take, and what's next?"

| # | Section | Why | Status |
|---|---|---|---|
| 1 | **Medicines now:** from the latest prescription ("From the prescription of 2 Mar 2026, Dr. Kavitha Reddy"), plus any you add. Each shows the dose, how often, since when, at home, and Remind me. | "What am I taking?" is a real question, and these come from uploads with no typing. | Exists |
| 2 | **Earlier prescriptions,** folded: each one with its date, doctor and medicines, opening the report. | Doctors ask "what were you on before?" Today you'd have to dig through Reports. | Computed |
| 3 | **Reminders:** mark done, add, Add to Google Calendar. | Used with medicines. | Exists |
| 4 | **Appointments:** the next one, or one line, "Add your next appointment", when there are none. | Nobody uses it yet, so it stays small. It's where the visit summary will go. | Exists |

**Moved: Vitals go to Home** as part of "Measured by you", together with the results you type in. Blood pressure, pulse, SpO2, weight and temperature are numbers like any test. On Home they get trends and a place in the search, instead of a table on Care. *Computed; the stored vitals are unchanged.*

## Upload and first visit

**Upload** has four steps:
1. Choose or drop a file.
2. Who can see it.
3. Results appear as they're read.
4. When it's done, how many results are outside range, and what changed since your last report of the same kind. Then Open the report.

Steps 1 to 3 exist; the change summary in step 4 is computed.

**First visit:** unchanged. It has one job, the first upload.

## Account menu

- **Which body to show,** female or male. *New, in this browser only.*
- **Theme.**
- **Clear this browser's data.**
- **Delete my account and all my data.** *Built 18 Dec, live since 19 Dec.*
- **Sign out.**

## Signed out

Landing, Sign in, the shared report (one plain sheet), Privacy and Terms keep their contents. They are restyled in phase 7.

## One wording rule for every page

Home's sentence, Ask's suggested questions and every summary say what the value is, its range and how it changed. They never name a disease, rank urgency or suggest a medicine change. Today's sentence already follows this rule.

## Decisions for you

Decided 18 Dec 2026:

1. ~~Vitals: move them into Home's results, or keep them on Care?~~ Moved into Home as "Measured by you".
2. ~~Earlier prescriptions on Care: add them?~~ Added, folded.
3. ~~Delete my account: build it now?~~ Built: the account menu has "Delete my account and all my data", and "Delete all reports" left Reports.

The drafts in `redesign-mockups.html` were approved on 19 Dec 2026.
