import Link from "next/link";
import { seriesOf } from "@/lib/reports/series";
import { cn } from "@/lib/utils";
import { TrendChart } from "@/components/results/trend-chart";
import { ResultsTable } from "@/components/reports/results-table";
import { FlagBadge } from "@/components/ui/flag-badge";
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

const h2 = "font-serif text-[28px] font-normal leading-[1.15] tracking-[-0.015em] sm:text-[34px]";

export default function Landing() {
  const series = seriesOf(sampleCreatinine)!;
  return (
    <>
      <section
        className={cn(
          publicColumn,
          "grid items-center gap-9 pb-12 pt-10 sm:pb-16 sm:pt-14 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-14 lg:pb-20 lg:pt-[72px]",
        )}
      >
        <div>
          <h1 className="max-w-[13ch] font-serif text-[40px] font-normal leading-[1.04] tracking-[-0.025em] sm:text-[52px] lg:text-[58px]">
            Every result from every lab report, in one place.
          </h1>
          <p className="mt-5 max-w-[46ch] text-[16.5px] leading-relaxed text-muted-foreground sm:mt-[22px] sm:text-lg">
            Upload a PDF or a photo of a report. Alephra reads each result, shows it against the lab&apos;s own range, and follows the same
            test across every report you add, whichever lab printed it.
          </p>
          <div className="mt-8 flex flex-col gap-3.5 sm:flex-row sm:items-center sm:gap-6">
            <StartButton />
            <Link
              href="#how"
              className="rounded py-3 text-center text-[15px] font-medium text-primary sm:py-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              See how it works
            </Link>
          </div>
        </div>

        <figure className="min-w-0 rounded-[10px] border border-border bg-card px-4 pb-4 pt-5 sm:px-[22px]">
          <div className="flex items-baseline justify-between gap-3">
            <p className="text-[15px]">
              <span className="font-semibold">Creatinine</span> <span className="text-muted-foreground">mg/dL, 2023 to 2026</span>
            </p>
            <FlagBadge flag="high" />
          </div>
          <TrendChart name="Sample creatinine results" series={series} medicines={[]} today="2026-11-24" />
          <div className="mt-6">
            <ResultsTable tests={sampleKidneyTests} />
          </div>
          <figcaption className="mt-3 text-[12.5px] text-muted-foreground">Sample records, not a real patient.</figcaption>
        </figure>
      </section>

      <section id="how" aria-labelledby="how-h" className={cn(publicColumn, "scroll-mt-4")}>
        <div className="border-t border-border py-11 sm:py-16">
          <h2 id="how-h" className={h2}>
            How it works
          </h2>
          <ol className="mt-8 grid gap-6 sm:grid-cols-2 sm:gap-7 lg:mt-[34px] lg:grid-cols-4">
            {STEPS.map((s, i) => (
              <li key={s.title} className="border-t border-foreground pt-3.5">
                <span aria-hidden className="mb-2.5 block font-serif text-[22px] leading-none">
                  {i + 1}
                </span>
                <h3 className="text-[15px] font-semibold">{s.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className={publicColumn}>
        <div className="grid gap-11 border-t border-border py-11 sm:py-16 lg:grid-cols-2 lg:gap-14">
          <div>
            <h2 className={h2}>What Alephra doesn&apos;t do</h2>
            <p className="mt-3.5 max-w-[52ch] text-base leading-[1.65] text-muted-foreground">
              It doesn&apos;t diagnose, prescribe, or replace your doctor. Answers come only from the reports you upload, and they say so
              when your reports don&apos;t cover a question. In an emergency, call 112.
            </p>
          </div>
          <div>
            <h2 className={h2}>Your records stay yours</h2>
            <ul className="mt-3.5 divide-y divide-border border-y border-border">
              {KEPT.map((k) => (
                <li key={k} className="py-2.5 text-[15px]">
                  {k}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    </>
  );
}
