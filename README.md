# Alephra

Every result from every lab report, in one place.

Upload a PDF or a phone photo of a lab report. Alephra reads each result, shows it against the range the lab printed,
and follows the same test across every report you add, whichever lab printed it. You can ask about your own records by
typing, or by speaking in English, Hindi or eight other Indian languages.

Live at [www.alephra.com](https://www.alephra.com).

<img src="screenshots/landing.png" alt="Alephra's landing page: a creatinine trend chart with the reference range shaded, and a results table with High and Low flags, from sample records" width="100%">

<img src="screenshots/landing-phone-dark.png" alt="The same page on a phone, in dark mode" width="260">

Alephra is not medical advice. It doesn't diagnose or prescribe. In an emergency, call 112.

## What it does

- **Reports.** Upload a lab report, prescription, scan report or discharge summary: a PDF up to 4 MB, or a photo
  (JPEG, PNG or WebP, shrunk in the browser before upload). Results appear as they are read. A report's page shows
  every result in a table per panel with the previous value of each test, the medicines, the printed findings and a
  summary. A report can be shared as a read-only link that expires after 1, 7 or 30 days, with an optional password and
  view limit. It can also be downloaded as JSON or deleted.
- **Results.** Every test across all reports. Tests are matched by a standard name (142 of them, in
  `lib/ai/standard-tests.ts`), so "S. Creatinine" from one lab and "Creatinine" from another are one test. Each test has
  a trend chart with the latest range shaded. Values you type in yourself are listed under "Entered by you".
- **Overview.** Results outside the range in your latest reports, your latest reports, current medicines, and upcoming
  reminders and appointments.
- **Ask.** Questions about all your records or one report, typed or spoken. Answers come only from your records and say
  so when your records don't cover a question. Questions about new, worsening or emergency symptoms get a fixed reply
  that points to a doctor or to 112 instead of a model answer (`lib/ai/chat-safety.ts`).
- **Care.** Medicines, reminders, appointments and vitals, saved to your account. Vitals export as CSV.

Each account sees only its own records. Daily limits per account: 200 questions (typed or spoken), 30 report uploads
and 400 speech requests, reset at midnight India time (`lib/api.ts`).

## How it works

- **Reading an upload:** Azure OpenAI `gpt-5.6-sol`, reasoning effort `low`, in one streamed call
  (`lib/ai/extract-report.ts`, `app/api/reports/analyze/route.ts`).
- **Answering questions, typed or spoken:** Azure OpenAI `gpt-6-luna`, effort `none` (`lib/ai/chat.ts`,
  `app/api/chat/route.ts`, `app/api/voice/respond/route.ts`).
- **Matching a question to the tests and reports it is about:** Azure OpenAI `text-embedding-3-large` at 1024
  dimensions (`lib/ai/health-context.ts`, `lib/ai/report-descriptor.ts`).
- **Speech to text and text to speech:** Sarvam, with its `bulbul:v3` voices (`app/api/voice/`).
- **Sign-in:** Google, through NextAuth with JWT sessions (`lib/auth.ts`).
- **Records:** Postgres on Neon, through Prisma (`prisma/schema.prisma`).

**Upload.** The model reads the PDF or photo itself; there is no separate OCR step. It returns each test's value, unit,
range, flag and standard name, plus the medicines, findings and a summary. Rows are streamed to the page as they arrive.
The report is saved with the original file and an embedding of a short description of the report, used later to find
the reports a question is about.

**Ask.** Out-of-range flags are decided at upload, so chat never compares numbers itself. For each question,
`lib/ai/health-context.ts` builds the model's context from the user's records:

- one line per report
- the full history of the tests the question matches
- all medicines
- in full: the most related reports, reports from any month the question names, and the latest report

This was chosen over sending every report, plain vector search and tool calls by a benchmark: see
[docs/benchmarks.md](docs/benchmarks.md).

Stack: Next.js 14 (App Router), TypeScript, Tailwind CSS with Radix UI, the Vercel AI SDK, Prisma. Hosted on Vercel.

## Measured

On a Vercel preview of this code, from one connection in India, with synthetic patients (2026-12-14):

| | Result |
|---|---|
| Ask, time to the first word | 1.28 s median, 1.71 s at the 90th percentile |
| Ask, accuracy | 144 of 144 answers correct: a 48-question set, 3 runs, on a patient with 40 reports. No answer used another account's records |
| Upload, first results on screen | 3.9 to 5.6 s for a PDF, 4.4 to 4.9 s for a photo |
| Upload, report saved | 11.7 to 13.8 s for a PDF, 11.9 to 13.5 s for a photo |

Reading accuracy, from calling the model directly (2026-12-09): 92 results in 5 synthetic reports, 3 runs. Every value,
unit and flag was right (828 of 828), and every standard name (276 of 276).

These are synthetic reports and patients. Real reports vary more, and voice hasn't been timed end to end on the
deployed app. Methods, raw results and the options that were tried and dropped are in
[docs/benchmarks.md](docs/benchmarks.md) and `scripts/bench-results/`.

## Run it locally

You need Node.js 20, a Postgres database, a Google OAuth client, Azure OpenAI deployments of the three models above,
and a Sarvam API key for voice.

```bash
git clone https://github.com/sreeshanth-soma/Alephra.git
cd Alephra
npm install
```

`npm install` also generates the Prisma client. Put the database URL in `.env`, because Prisma's command line reads only
that file:

```bash
DATABASE_URL="postgresql://USER:PASSWORD@HOST/DB?sslmode=require"
```

Put the rest in `.env.local`. Next.js reads both files.

```bash
NEXTAUTH_URL=http://localhost:3000
NEXTAUTH_SECRET=              # any long random string, e.g. from: openssl rand -base64 32
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=

AZURE_REPORT_ENDPOINT=        # gpt-5.6-sol
AZURE_REPORT_API_KEY=
AZURE_CHAT_ENDPOINT=          # gpt-6-luna, for chat and voice
AZURE_CHAT_API_KEY=
AZURE_EMBED_ENDPOINT=         # text-embedding-3-large
AZURE_EMBED_API_KEY=

SARVAM_API_KEY=
```

Optional: `AZURE_DEPLOY_REPORT`, `AZURE_DEPLOY_CHAT`, `AZURE_DEPLOY_VOICE` and `AZURE_DEPLOY_EMBED` if your deployment
names differ from the model names, and `AZURE_EFFORT_REPORT`, `AZURE_EFFORT_CHAT` and `AZURE_EFFORT_VOICE` to change
reasoning effort. Where to find each endpoint and key: [docs/azure-setup.md](docs/azure-setup.md).

In the Google Cloud console, add `http://localhost:3000/api/auth/callback/google` as an authorised redirect URI.

Create the tables by applying the migrations in `prisma/migrations`, then start the app on http://localhost:3000:

```bash
npx prisma migrate deploy
```

```bash
npm run dev
```

Before a change goes in:

```bash
npx tsc --noEmit && npm run lint && npm run build
```

The benchmarks call Azure and need the keys above: `npx tsx scripts/bench-models.ts` (speed and accuracy per model),
`npx tsx scripts/bench-extraction.ts` (report reading), and `scripts/bench-chat/run.ts` (chat; usage at the top of the
file).

## Deploying

The live site runs on Vercel from the `main` branch, with the same variables set in the project's settings and
`NEXTAUTH_URL` set to the site's address. Vercel rejects request bodies over 4.5 MB, which is why uploads stop at 4 MB.

## Project layout

```
app/            pages and API routes
components/     the interface: shell, reports, results, ask, care, public pages
lib/ai/         model setup, report reading, chat context and safety checks
lib/reports/    grouping, units and formatting of results, share links
prisma/         database schema and migrations
scripts/        benchmarks, their synthetic fixtures and results
docs/           Azure setup, benchmark write-up, design mockups
```

## Contact

Bugs and questions: [open an issue](https://github.com/sreeshanth-soma/Alephra/issues) or email
sreeshanthsoma@gmail.com.
