# Alephra redesign: is the draft right, and what goes on each page

Draft for review, 16 Dec 2026. It covers the mockups in `redesign-mockups.html`, checked against the sample records (test account A, from `step6-mockups.html`), the app code on `azure-migration`, and published health sources.

## 1. Is the draft correct?

### Checked and right

- **Home counts.** 73 tests: 67 in range, 4 outside range (creatinine, eGFR, urine protein, triglycerides), and 2 outside range but last tested over a year ago (CRP and Widal, 8 Jul 2024). The eight body-system totals add up to 73.
- **Biological age.** Every checkup with 8 of the 9 PhenoAge tests (Jan 2023, Jan 2024, Jan 2025, Jan 2026) is missing CRP. The only CRP was on 8 Jul 2024.
- **Creatinine.** 13 results from 3 labs, 0.92 to 1.41 mg/dL. The 13 eGFR results fall from 75 to 45 on the same 13 dates.
- **Reports.** 40 reports from 7 labs, clinics and hospitals: 31 lab tests, 6 prescriptions, 2 scans and 1 hospital stay. Per year: 10 in 2023, 8 in 2024, 11 in 2025 and 11 in 2026.
- **The 24 Nov 2026 report.** 20 results, 17 in range. The values, ranges, flags and earlier results all match.
- **The urine-protein answer.** Negative at 4 tests up to 14 Jan 2025, then 1+ on 20 Mar 2025, five days before losartan started on 25 Mar 2025. Since then it has been 1+ at 3 more tests.
- **Voice.** 10 languages and 7 voices, the same as the app.
- **The doctor's note.** It now matches the 5 Aug 2025 prescription word for word.

### Wrong or misleading

*Status, 16 Dec 2026:* items 1 to 6 are fixed in the drafts, and every new part is marked "New" (toggle at the top). For item 7, the first visit, Upload, Results and the doctor's view are now drawn.

1. **Home's body systems don't match the report.**
   - The label says "grouped as your labs print them". That isn't true: the groups are Alephra's own.
   - The lab printed sodium, potassium, chloride and calcium inside the kidney function test, but Home counts them under "Vitamins and minerals".
   - So Home says kidneys and urine are 3 of 16 outside range, while the report shows 2 of 9 for kidney function and 1 of 11 for urine. Someone comparing the two sees different numbers.
2. **A sentence on the creatinine page is off by one.** It says "Higher than the time before at each of your 13 tests". The first test has nothing before it, so it rose 12 times.
3. **The creatinine explanation cites sources that don't say all of it.**
   - It cites [MedlinePlus](https://medlineplus.gov/lab-tests/creatinine-test/). That page names meat, muscle mass and some medicines: cimetidine, famotidine, ranitidine, cefoxitin and trimethoprim ([MedlinePlus](https://medlineplus.gov/ency/article/003475.htm)).
   - In the search results I read, I didn't find our claims about creatine supplements, blood-pressure medicines, ibuprofen or dehydration.
   - It also leaves out fenofibrate, which this person takes. Starting fenofibrate raised creatinine by about 8 to 18% in the studies one review pooled ([review](https://pmc.ncbi.nlm.nih.gov/articles/PMC3263870)).
   - Every health sentence needs a source that actually says it.
4. **Features drawn as if they exist, with no label:**
   - **Home:** biological age, the body-system grouping and the 3D body are new.
   - **Care:** the "Finished, 4 medicines" list and the dose history ("raised from 25 mg on 5 Aug 2025") are new. Today Care lists only the latest prescription's medicines, plus any you add.
   - **Test page:** the explanation, questions for your doctor, "From your doctor", the related kidney tests, "Add to visit summary" and the Ask questions are all new. Today the test page has the latest value, the chart with medicines and the table of every result.
   - **Ask:** the "This answer used" chips are new; today answers are text only.
5. **The visit summary is in two places.** "Add to visit summary" is on the test page's questions, and "Make the visit summary" is on Care's appointment. The page map says it belongs to Care.
6. **Ask is missing from the desktop menu.** The draft's top menu has Home, Results, Reports and Care. The app's menu today includes Ask, and Ask is one of the main reasons to use Alephra.
7. **Every page is drawn for someone with 40 reports.** A new user has none. These aren't drawn at all:
   - the empty and first-report states
   - the upload page, where reading happens
   - the Results list
   - the page a doctor sees from a shared link
8. **Made up for the draft:** the reminders, the appointment and the "at home" amounts. The notes say so; any version shown to other people needs that label too.

## 2. Thinking about it as YC would

### What the evidence says

- **The core.** What only Alephra does well is take reports from different labs and read them into one history, test by test. You can ask about that history in your own language and share it with a doctor. The sample patient (reports from 4 labs over 4 years, with slowly falling kidney function) is exactly who needs that.
- **How people use it.** Phase 6 checked the 20 accounts in the test copy of the database:
  - 6 had logged vitals.
  - 6 had marked medicine stock.
  - 2 had typed in prescriptions, and those were copies of uploaded reports.
  - Nobody used care-plan medicines, goals or appointments.

  Uploading and reading reports is the product; the Care tools are barely used.
- **People come back at two moments:**
  - **A new report arrives:** what does it say, and what changed?
  - **Before a doctor's visit:** what do I show, and what do I ask?

  In between, there's little reason to open a health records app. That's fine: we shouldn't invent daily reasons with scores or streaks.
- **The doctor is the way in.** A patient showing a clean one-page summary to a doctor is the cheapest way to reach the next patient. It's also the link to the clinic idea in `pitchStrategy.md`.

### What follows for the design

1. **Home answers "what changed, and what needs me now?"** It isn't a dashboard of everything.
2. **The first-report experience matters most.** It's the first impression and it isn't designed yet: empty Home, then upload, then reading, then the report.
3. **The visit summary is the new feature worth building.** It's one page for the doctor, built from your records, that you can print or share. It belongs to Care's appointment, and test pages can add a question to it.
4. **Cut what most people can't use.**
   - **Biological age:** it needs a date of birth (Alephra stores none) and all 9 tests on the same day. This account never qualifies, and it would push people towards buying tests.
5. **The 3D body is worth keeping, carefully.**
   - **Why keep it:** you chose it, and it makes Alephra feel like a serious product.
   - **The costs:**
     - About 1.1 MB more to download on Home (three.js about 472 KB plus the body data about 639 KB, gzipped). That's a lot on a basic Android phone on mobile data.
     - It needs to ask the person's sex, which Alephra doesn't store.
   - **Recommendation:** show it on desktop and larger phones, load it after the page, and on small phones show the list with the body as an option.
6. **One grouping everywhere.** Home's body systems and the Results page use the same groups. Report pages keep the lab's printed panels and say so ("as printed"). The kidney test's salts (sodium, potassium, chloride) and calcium count under Kidneys and urine, the way Indian labs print the kidney test, so Home's 3 of 20 matches the 24 Nov report.
7. **Ask goes in the main menu** on desktop, and stays as the middle tab on phones.
8. **Care stays small.** Medicines, reminders, appointments with the visit summary, and vitals. Watches and rings come later.

### Decided: patients first

`pitchStrategy.md` describes a different company: a WhatsApp front desk for clinics, built on Gemini and Pinecone. On 16 Dec 2026 you chose patients first. Clinics come later, through the doctor's view.

## 3. What goes on each page

Each page answers one question. "Status" says whether each part exists in the app today.

### Signed in

#### Home: "What changed, what needs me now, and what are all my numbers?"
*Changed 18 Dec 2026:* Results is merged into Home, and the Results tab is gone. Home and Results showed the same numbers. The shape follows SiPhox Health (one page: an overview, then each group's tests), with Lucis's count beside the results and Mito Health's system chips, all YC companies.
- **Arrives from:** signing in, Home in the menu, a new upload, or an old Results link (which opens Home with the same chip picked).
- **Contents, top to bottom:**
  1. **Greeting, and one sentence about the newest lab report,** built from the stored values by code: "Your kidney function test and urine routine report from 24 Nov has 3 results outside range. Creatinine has gone up at every test since January 2023, from 0.92 to 1.41 mg/dL." Then Open the report. *Exists.*
  2. **The 3D body,** on desktop beside everything else and staying in view while you scroll, on phones above the results. It lights the systems with results outside range, each with a tag ("Kidneys and urine, 3 of 20 outside range"). Tapping an organ picks its system. Small or slow phones get the chips, with the body as an option. *New.*
  3. **Your results:** search, then chips: Outside range (picked when Home opens), All tests, and each body system with its number of tests. Picking a chip lights its organ.
     - Outside range lists the latest results outside range, each with a small trend, its value, the word (High or Low) and the change, then one quieter line for results last tested over a year ago: "2 more were outside range when last tested, on 8 Jul 2024: CRP and Widal". *Exists.*
     - All tests lists every group, groups with something outside range first, long groups folded behind "Show all". Then "Entered by you", with Add a result. *Exists, on today's Results page.*
     - A body system lists all its tests. *Exists, on today's Results page.*
  4. **How many tests are in range:** 67 of 73, counting the latest value of each test, beside **Coming up:** the next appointment and reminders, then Open Care. *Exists.*
  5. **Ask box,** in the body's tile. *Exists.*
- **Other states:**
  - **No reports:** one job only, upload your first report. Show what Alephra will do with it, what files it takes, and who can see it.
  - **One report:** no trends yet. "Upload an earlier report to see what changed."
- **Not here:** the report documents (Reports), medicine lists (Care), doctor's notes (their report), answers (Ask), biological age (cut).

#### Upload: "Read my new report."
- **Arrives from:** Upload a report, which is on every page.
- **Contents:**
  1. Choose a file or drop it here: a PDF up to 4 MB, or a photo in JPEG, PNG or WebP.
  2. One line on privacy: only you can open it unless you share a link.
  3. **Reading:** "Reading takes up to a minute. Keep this page open." Results appear as they're read.
  4. **When it's done:** how many results are outside range, and which tests changed since your last report of the same kind. *The change summary is new.* Then Open the report.
- **Status:** exists; to be drawn in the new style.

#### Reports: "Which documents do I have?"
- **Contents:**
  - Upload, and search ("Find a report by name, lab, file name or date").
  - The list by year. Each row has the date, the title and the lab or doctor, plus:
    - **Lab tests:** the in/out bar with "2 of 9 outside range".
    - **Prescriptions:** how many medicines.
    - **Scans and hospital stays:** "Findings".
  - Older reports show "Not read in detail" with Upload again.
  - Filters by kind and year. *New.*
  - Delete all reports, at the bottom.
- **Empty state:** the upload box and nothing else.
- **Status:** exists, apart from the filters.

#### One report: "What did this document say?"
- **Lab report:**
  - The title, lab, date and number of results.
  - Share, Open the original, and Ask about this report.
  - **Summary:** the in-range count and the stored summary, with chips for the results outside range.
  - **Each panel as printed:** test, result, the status in words, a range bar with the earlier result, and the change since the previous result of the same test. Each test name opens its test page.
  - The original file: download the results, and delete.
- **Prescription:**
  - The doctor, clinic and date.
  - The medicines: dose, how often and for how long.
  - The doctor's note as printed.
  - "These medicines are on Care" when this is the latest prescription.
- **Scan or hospital stay:** findings as printed, and the full text read from the report.
- **Share:** when the link stops working, the most views (optional), a password (optional), active links, and Copy link.
- **Status:** exists. "Download the results" replacing "Download as JSON" is new; the format is still to decide.

#### Results
Merged into Home on 18 Dec 2026; see Home. Old links to Results open Home.

#### One test (for example, creatinine): "What's the story of this one test?"
- **Contents, top to bottom:**
  0. A back link to Home. *Changed 18 Dec 2026; it went to Results.*
  1. The name and group, and "13 results from 3 labs, Jan 2023 to Nov 2026". *Exists.*
  2. The latest value against its range, the change since the previous result, and the change since the first. *Exists.*
  3. The chart: the lab's range shaded, and the medicines you were prescribed on the same dates, with "This shows what you were prescribed, not what caused a change." *Exists.*
  4. Every result in a table with date, value, status and lab, each row opening its report. Then "Entered by you", and Add a result. *Exists.*
  5. Related tests from the same group, with small trends. *New.*
  6. What it measures, and what else can change it. Short, with a source for every sentence, and reviewed before it ships. *New, and needs a plan for who writes and checks the text for each test.*
  7. Questions for your doctor, built from rules on the records. For example: eGFR has fallen 30 points since the first test, so ask what it means for your treatment. Each one can be added to the visit summary. *New.*
  8. What your doctors wrote about it: notes that mention this test, quoted, each linking to its report. *New.*
  9. Ask about this test: three questions that open in Ask. *New.*
- **Not here:** answers (Ask).

#### Ask: "Answer my question from my records."
- **Arrives from:** the menu, the Ask box on Home, the mic tab on phones, or Ask about this on a test or report.
- **Contents:**
  - What to ask about: all records, or one report. *Exists.*
  - **Before the first question:** three questions built from the records, and Ask by voice. *Exists.*
  - **The conversation:**
    - Answers say plainly what the records can't tell. *Exists.*
    - "This answer used": the reports and tests behind each answer, each one opening. *New; the answer service would have to return them.*
    - A chart under answers about one test's history, drawn by the app from the stored values, not by the AI. *New.*
  - **Voice:** speak in 10 languages, 7 voices, read answers aloud on or off. *Exists.*
  - Stop answering, Clear conversation, and "Kept in this browser only." *Exists.*

#### Care: "What do I do between visits?"
- **Contents:**
  - **Medicines:** from the latest prescription ("From the prescription of 2 Mar 2026, Dr. Kavitha Reddy"), plus any you add. Each has an At home status and Remind me; ended ones are greyed. *Exists.* Dose history across prescriptions stays on the test page's chart, so Care doesn't need a "Finished" list.
  - **Reminders:** date, time and note; mark done; Add to Google Calendar. *Exists.*
  - **Appointments:** with whom, date, time, place and notes. Make the visit summary. *The visit summary is new.*
  - **Vitals:** Add vitals, the list, and a CSV export. *Exists.*
  - Connect a watch or ring. *Later, labelled "Not built yet".*

#### Account menu
- Theme, Clear this browser's data, Sign out. *Exists.*
- Delete my account and all my data. *Missing. The privacy page says you can delete your account from settings, but there's no such setting.*

### Signed out

#### Landing: "What is this, and can I trust it?"
- The app's own report reading as the first thing you see, using sample records labelled "Sample records, not a real patient".
- Three plain lines: upload a report, see every result against its range and how it changed, ask in your language.
- Who can see your reports. "Not medical advice."
- **Status:** exists from phase 7, in the earlier style. To redraw in the new style.

#### Sign in
- One Google button, Terms and Privacy. *Exists.*

#### The doctor's view: "What should my doctor see?"
- **What the link opens:**
  - The patient's name and the dates covered.
  - Results outside range, with trends.
  - Medicines now, and recent reports.
  - The patient's questions.
- One page, printable, no sign-in needed.
- **Status:** new as a visit summary. Today a shared link shows one report.

## 4. Suggested order

1. Fix the wrong items in section 1 in the drafts.
2. Draw the first-report path: empty Home, Upload with reading, then One report.
3. Draw Results and the doctor's view.
4. Then redraw Home and the test page to this plan.

*Status, 16 Dec 2026:* steps 1 to 3 are done, and the test page is redrawn in the order above. "Add a result" stays in the header, as in the app today, and a result you add yourself appears in the list of results.

*Status, 17 Dec 2026:* every page is redrawn in the Gallery style chosen in `style-study.html` (Superpower and Oura tiles, big light numbers, two-tone headings). The contents and order of each page are unchanged. Two things are new and marked: long lists fold behind "Show all", with results outside range always shown, and filters on Results and Reports are a row of chips instead of a side menu. The doctor's view stays one plain sheet so it reads fast and prints.

*Status, 18 Dec 2026:* Results is merged into Home, with the 3D body as the way into your results. The menu is Home, Reports, Ask, Care.

*Status, 18 Dec 2026, later:* the drafts now follow `page-sections.md`, which re-planned what each page holds, and its three decisions: vitals move into Home's results as "Measured by you", Care adds earlier prescriptions (folded), and "Delete my account and all my data" goes in the account menu. Where section 3 above differs, `page-sections.md` is the newer plan.

## 5. Decisions for you

- ~~Patients first or clinics first?~~ Patients first, decided 16 Dec 2026.
- ~~Keep Results as its own page?~~ No: merged into Home with the 3D body, decided 18 Dec 2026.
- ~~Drop biological age?~~ Dropped, decided 16 Dec 2026.
- ~~The 3D body: desktop only, or on phones too?~~ Desktop and bigger phones, loaded after the page; small or slow phones get the body-system list with the body as an option. Decided 16 Dec 2026.
- ~~Build the visit summary?~~ Yes, plan it: Make the visit summary on Care's appointment, questions added from test pages, and the doctor's view as a new page. Decided 16 Dec 2026.
