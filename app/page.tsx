import Link from "next/link";
import { sectionHeading } from "@/lib/reports/format";
import { seriesOf } from "@/lib/reports/series";
import { cn } from "@/lib/utils";
import { TrendChart } from "@/components/results/trend-chart";
import { PanelTile } from "@/components/reports/lab-rows";
import { OutChip } from "@/components/ui/status";
import { StartButton } from "@/components/public/google-sign-in";
import { publicColumn } from "@/components/public/column";
import { sampleCreatinine, sampleKidneyTests } from "@/components/public/sample-records";

// Every claim here is checked against the code: the report types the reader accepts, matching by standard test
// name, the voice languages, share links that expire, and per-report delete.
const STEPS = [
  { title: "Upload a report", text: "A PDF or a phone photo of a lab report, prescription, scan report or discharge summary." },
  {
    title: "See each result against its range",
    text: "Every value, unit and reference range as the lab printed it, with results outside the range marked.",
  },
  {
    title: "Follow a test over time",
    text: "The same test is matched across labs, even when one prints S. Creatinine and another Creatinine.",
  },
  { title: "Ask about your records", text: "Type a question, or speak it in English, Hindi or eight other Indian languages." },
];

const KEPT = [
  "Your reports are tied to your Google account. No other account can open them.",
  "Share one report with a doctor through a link that expires.",
  "Delete any report at any time.",
];

const h2 = "text-[30px] font-normal leading-[1.06] tracking-[-0.04em] [text-wrap:balance] sm:text-[40px]";
const SAMPLE = "Sample records, not a real patient.";

export default function Landing() {
  const series = seriesOf(sampleCreatinine)!;
  const P = sampleCreatinine, first = P[0], last = P.at(-1)!;
  const labs = new Set(P.map((p) => p.source)).size;
  return (
    <div className={cn(publicColumn, "pb-14 sm:pb-20")}>
      <section className="grid items-center gap-9 pt-8 sm:pt-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-14 lg:pt-8">
        <div>
          <h1 className="text-[44px] font-normal leading-[1.02] tracking-[-0.05em] [text-wrap:balance] sm:text-[60px] lg:text-[66px] lg:leading-[1]">
            Every result from every lab report, <span className="block text-dim">in one place.</span>
          </h1>
          <p className="mt-5 max-w-[46ch] text-[16.5px] leading-relaxed text-muted-foreground sm:mt-7 sm:text-lg">
            Upload a PDF or a photo of a report. Alephra reads each result, shows it against the lab&apos;s own range, and follows the same
            test across every report you add, whichever lab printed it.
          </p>
          <div className="mt-8 flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-6">
            <StartButton />
            <Link
              href="#how"
              className="inline-flex min-h-11 items-center justify-center rounded-full text-[15px] font-medium underline decoration-line-strong underline-offset-4 hover:decoration-current focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              See how it works
            </Link>
          </div>
        </div>

        <figure className="tile min-w-0 px-5 pb-5 pt-5 sm:px-8 sm:pb-6 sm:pt-7">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-lg tracking-[-0.02em]">Creatinine</p>
              <p className="text-[13.5px] text-faint">
                {P.length} results from {labs} labs since {first.date.slice(0, 4)}
              </p>
            </div>
            <OutChip>High</OutChip>
          </div>
          <p className="mt-4 flex items-baseline gap-1.5">
            <span className="text-[72px] font-light leading-[0.9] tracking-[-0.05em] tabular-nums sm:text-[96px]">{last.value}</span>
            <span className="text-lg tracking-[-0.01em] text-muted-foreground">{last.unit}</span>
          </p>
          <TrendChart name="Sample creatinine results" series={series} medicines={[]} today={last.date} />
          <figcaption className="mt-3 text-[13px] text-faint">{SAMPLE}</figcaption>
        </figure>
      </section>

      <figure className="mt-3 sm:mt-5 lg:mt-10">
        <PanelTile name={sectionHeading(sampleKidneyTests[0].section)} tests={sampleKidneyTests} />
        <figcaption className="mt-3 px-5 text-[13px] text-faint sm:px-[26px]">{SAMPLE}</figcaption>
      </figure>

      <section
        id="how"
        aria-labelledby="how-h"
        className="grid scroll-mt-4 gap-6 pt-16 sm:pt-24 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] lg:gap-10"
      >
        <h2 id="how-h" className={h2}>
          How it works
        </h2>
        <ol>
          {STEPS.map((s, i) => (
            <li
              key={s.title}
              className={cn("grid grid-cols-[32px_minmax(0,1fr)] gap-x-3 py-5 sm:grid-cols-[48px_minmax(0,5fr)_minmax(0,6fr)] sm:gap-x-4 sm:py-7", i ? "border-t border-border" : "pt-0 sm:pt-2")}
            >
              <span aria-hidden className="text-[21px] leading-tight text-dim tabular-nums">
                {i + 1}
              </span>
              <h3 className="text-[21px] font-normal leading-tight tracking-[-0.025em]">{s.title}</h3>
              <p className="text-[15.5px] leading-relaxed text-muted-foreground max-sm:col-start-2 max-sm:mt-1.5">{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <div className="mt-14 grid gap-3 sm:mt-20 sm:gap-5 lg:grid-cols-2">
        <section aria-labelledby="not-h" className="tile px-5 pb-6 pt-6 sm:px-8 sm:pb-8 sm:pt-8">
          <h2 id="not-h" className={h2}>
            What Alephra doesn&apos;t do
          </h2>
          <p className="mt-4 max-w-[52ch] text-base leading-[1.6] text-muted-foreground sm:mt-5 sm:text-lg">
            It doesn&apos;t diagnose, prescribe, or replace your doctor. Answers come only from the reports you upload, and they say so when
            your reports don&apos;t cover a question. In an emergency, call 112.
          </p>
        </section>
        <section aria-labelledby="kept-h" className="tile px-5 pb-4 pt-6 sm:px-8 sm:pb-6 sm:pt-8">
          <h2 id="kept-h" className={h2}>
            Your records stay yours
          </h2>
          <ul className="mt-3 divide-y divide-border sm:mt-4">
            {KEPT.map((k) => (
              <li key={k} className="py-3.5 text-base leading-snug sm:text-[17px]">
                {k}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
