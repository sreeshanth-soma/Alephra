import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, Upload } from "lucide-react";
import { loadResults, type TestHistory } from "@/lib/reports/results";
import { listReports } from "@/lib/reports/records";
import { loadUpcoming, type Upcoming } from "@/lib/reports/overview";
import { requireUser } from "@/lib/reports/session";
import { formatDate, newerOfSameName, plural } from "@/lib/reports/format";
import { groupBySystem, type SystemGroup } from "@/lib/reports/systems";
import { countLatest, monthYearLong, newestLabReport, plainName, reportInSentence, type Counts, type NewestReport } from "@/lib/reports/home";
import { Page } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { AskBox } from "@/components/ui/ask-box";
import { InWord, OldChip, OutChip } from "@/components/ui/status";
import { changeWords, ResultRow, ROWS } from "@/components/results/result-row";
import { UploadDropBox } from "@/components/reports/drop-box";
import { Greeting, Today, When } from "@/components/home/local-words";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Home | Alephra" };
export const dynamic = "force-dynamic";

/** The most results "Outside range now" lists before "Show all". */
const OUT_SHOWN = 5;

const and = (items: React.ReactNode[]) =>
  items.flatMap((item, i) => (i === 0 ? [item] : [i === items.length - 1 ? " and " : ", ", item]));

/** "24 Nov", or "24 Nov 2025" when it isn't this year. */
const shortDate = (day: string, today: string) => (day.slice(0, 4) === today.slice(0, 4) ? formatDate(day).replace(/ \d{4}$/, "") : formatDate(day));

function Title({ children, subtitle }: { children: React.ReactNode; subtitle: React.ReactNode }) {
  return (
    <h1 className="text-[34px] font-normal leading-[1.04] tracking-[-0.045em] sm:text-[44px] lg:text-[54px] lg:leading-[1.02]">
      {children}
      <span className="block text-dim">{subtitle}</span>
    </h1>
  );
}

function TileHead({ title, aside }: { title: string; aside?: React.ReactNode }) {
  return (
    <div className="flex min-h-7 items-baseline justify-between gap-3">
      <h2 className="text-base font-medium tracking-[-0.012em]">{title}</h2>
      {aside && <span className="text-right text-[13.5px] text-faint">{aside}</span>}
    </div>
  );
}

const quietLink =
  "rounded text-faint underline decoration-line-strong underline-offset-[3px] hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

/** "Your kidney function and urine report from 24 Nov has 3 results outside range. Creatinine has gone up ..." */
function Sentence({ newest, today, noTrends }: { newest: NewestReport; today: string; noTrends: boolean }) {
  const { report, out, trend } = newest;
  return (
    <p className="mt-4 max-w-[660px] text-[17px] leading-[1.5] tracking-[-0.01em] text-muted-foreground sm:text-[19px]">
      Your {reportInSentence(report.title)} from {shortDate(report.date, today)} has{" "}
      {out ? <b className="font-medium text-foreground">{plural(out, "result")} outside range</b> : "no results outside range"}.
      {trend &&
        ` ${plainName(trend.test.name)} has gone ${trend.dir} at every test since ${monthYearLong(trend.since)}, from ${trend.from} to ${trend.to}${trend.unit ? ` ${trend.unit}` : ""}.`}
      {noTrends && " Upload an earlier report to see what changed."}{" "}
      <Link href={`/reports/${report.id}`} className={cn(quietLink, "text-muted-foreground")}>
        Open the report
      </Link>
    </p>
  );
}

/** The latest results outside range from the past year, then one quiet line for those from longer ago. */
function OutsideNow({ groups, counts, className }: { groups: SystemGroup[]; counts: Counts; className?: string }) {
  const all = groups.flatMap((g) => g.tests);
  const latest = (t: TestHistory) => t.points.at(-1)!.date;
  const now = all.filter((s) => s.state === "out").sort((a, b) => latest(b.test).localeCompare(latest(a.test)));
  const old = all.filter((s) => s.state === "old");
  const oldDates = [...new Set(old.map((s) => latest(s.test)))];
  return (
    <section aria-label="Outside range now" className={cn("tile px-5 pb-4 pt-5 sm:px-[26px] sm:pt-6", now.length > 0 && "tile-out", className)}>
      <TileHead title="Outside range now" aside={now.length > 0 && `${now.length} of ${plural(counts.tests, "test")}`} />
      {now.length > 0 ? (
        <ul className={cn("mt-1.5", ROWS)}>
          {now.slice(0, OUT_SHOWN).map(({ test, state }) => (
            <li key={test.slug}>
              <ResultRow test={test} state={state} detail={changeWords(test)} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-[15px] text-muted-foreground">
          {old.length ? "None from the past year." : counts.ranged ? "None of your latest results are outside range." : "None of your results had a range printed."}
        </p>
      )}
      {now.length > OUT_SHOWN && (
        <Link href="/results?show=outside" className={cn(quietLink, "mt-2 inline-flex min-h-11 items-center text-sm text-foreground")}>
          Show all {now.length}
        </Link>
      )}
      {old.length > 0 && (
        <p className="mt-2 border-t border-border pt-3.5 text-[13.5px] text-faint">
          {now.length ? `${old.length} more` : old.length} {old.length === 1 ? "was" : "were"} outside range when last tested,{" "}
          {oldDates.length === 1 ? `on ${formatDate(oldDates[0])}` : "over a year ago"}:{" "}
          {and(
            old.map(({ test }) => (
              <Link key={test.slug} href={`/results/${test.slug}`} className={quietLink}>
                {plainName(test.name)}
                {oldDates.length > 1 && ` (${formatDate(latest(test))})`}
              </Link>
            )),
          )}
          .
        </p>
      )}
    </section>
  );
}

/** "67/73 in range": the latest result of each test that has a range, with a bar and the counts in words. */
function CountTile({ counts, className }: { counts: Counts; className?: string }) {
  const { inRange, ranged, out, old, noRange } = counts;
  return (
    <section aria-label="Latest result of each test" className={cn("tile flex flex-col px-5 pb-5 pt-4 sm:px-[26px] sm:pb-6 sm:pt-5", className)}>
      <Link
        href="/results"
        className="group -mx-2 flex min-h-11 items-center justify-between gap-3 rounded-full px-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <h2 className="text-[15px] text-muted-foreground group-hover:text-foreground">Latest result of each test</h2>
        <ChevronRight className="h-4 w-4 text-faint group-hover:text-foreground" aria-hidden />
      </Link>
      {ranged > 0 ? (
        <>
          <p className="mt-2 sm:mt-3">
            <span className="text-[84px] font-light leading-[0.9] tracking-[-0.05em] tabular-nums sm:text-[96px]">{inRange}</span>
            <span className="text-[30px] tracking-[-0.03em] text-dim">/{ranged} in range</span>
          </p>
          <div className="mt-auto flex gap-[3px] pt-[22px] [&>span]:h-3 [&>span]:rounded-full" aria-hidden>
            {inRange > 0 && <span className="bg-[color-mix(in_srgb,var(--in)_55%,transparent)]" style={{ flex: inRange }} />}
            {out > 0 && <span className="bg-out" style={{ flex: out }} />}
            {old > 0 && <span className="bg-old" style={{ flex: old }} />}
          </div>
          <div className="mt-3.5 flex flex-wrap items-center gap-2">
            {out > 0 && <OutChip>{out} outside range</OutChip>}
            {old > 0 && <OldChip>{old} outside, over a year ago</OldChip>}
            {!out && !old && <InWord className="text-sm">All in range</InWord>}
          </div>
          {noRange > 0 && <p className="mt-2.5 text-[13px] text-faint">{plural(noRange, "test")} with no range printed, not counted.</p>}
        </>
      ) : (
        <p className="mt-2 text-[15px] text-muted-foreground">None of your results had a range printed, so none can be counted.</p>
      )}
    </section>
  );
}

function ComingUp({ items, serverNow, className }: { items: Upcoming[]; serverNow: string; className?: string }) {
  return (
    <section aria-label="Coming up" className={cn("tile px-5 pb-4 pt-5 sm:px-[26px] sm:pt-6", className)}>
      <TileHead
        title="Coming up"
        aside={
          items.length > 0 && (
            <Link href="/care" className="rounded hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              Open Care
            </Link>
          )
        }
      />
      {items.length ? (
        <ul className="mt-1.5">
          {items.map((u, i) => (
            <li key={i} className="grid grid-cols-[96px_minmax(0,1fr)] gap-4 border-t border-border py-3 text-[15px] first:border-t-0">
              <span>
                <When serverNow={serverNow} at={u.at} date={u.date} time={u.time} />
              </span>
              <span className="min-w-0">
                <span className="block font-medium">{u.title}</span>
                <span className="line-clamp-2 text-[13px] text-faint">{[u.kind, u.detail].filter(Boolean).join(", ")}</span>
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <>
          <p className="mt-3 text-[15px] text-muted-foreground">Nothing coming up. Add a reminder for a medicine or a test, or an appointment.</p>
          <Button asChild variant="outline" size="sm" className="mt-4 max-sm:h-11">
            <Link href="/care#reminders">Add a reminder</Link>
          </Button>
        </>
      )}
    </section>
  );
}

/** One body system: how many of its tests are outside range, and how many are in range. Opens Results at it. */
function SystemTile({ g }: { g: SystemGroup }) {
  const oldMonths = [...new Set(g.tests.filter((s) => s.state === "old").map((s) => s.test.points.at(-1)!.date.slice(0, 7)))];
  const status =
    g.out > 0 ? (
      <span className="text-out-text">{g.out} outside range</span>
    ) : g.old > 0 ? (
      <span className="text-muted-foreground">
        {g.old} outside, {oldMonths.length === 1 ? formatDate(`${oldMonths[0]}-01`).replace(/^1 /, "") : "over a year ago"}
      </span>
    ) : g.ranged > 0 ? (
      <span className="text-in-text">All in range</span>
    ) : (
      <span className="text-faint">No ranges printed</span>
    );
  return (
    <Link
      href={`/results?system=${g.system.key}`}
      className="tile group flex h-full min-h-[158px] flex-col p-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-[172px] sm:px-[18px]"
    >
      <span className="flex items-start justify-between gap-2">
        <span className="text-[15px] font-medium leading-[1.25] tracking-[-0.01em]">{g.system.name}</span>
        <ChevronRight className="mt-0.5 h-4 w-4 flex-none text-faint group-hover:text-foreground" aria-hidden />
      </span>
      <span className="mt-1 text-[13px] leading-snug">{status}</span>
      <span className="mt-auto pt-4">
        {g.ranged > 0 ? (
          <>
            <span className="text-[40px] font-light leading-[0.9] tracking-[-0.05em] tabular-nums">{g.inRange}</span>
            <span className="text-[17px] tracking-[-0.02em] text-dim">/{g.ranged}</span>
          </>
        ) : (
          <span className="text-[17px] text-dim">{plural(g.tests.length, "test")}</span>
        )}
      </span>
    </Link>
  );
}

/** No reports yet: one job, upload the first one. What it takes, who can see it, and what Alephra does with it. */
function FirstVisit({ firstName, serverNow }: { firstName: string | null; serverNow: string }) {
  const does = [
    ["Reads every result", "and puts it against the range your lab printed. Reading takes up to a minute."],
    ["Matches the same test across labs and dates", "so each later report shows what changed."],
    ["Answers your questions from your records", "typed or spoken in 10 languages, and says when your records don't cover a question."],
  ];
  return (
    <Page>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,440px)] lg:gap-10">
        <div>
          <Today serverNow={serverNow} className="mb-2 text-[13.5px] text-faint" />
          <Title subtitle="Start with one report.">Welcome{firstName ? `, ${firstName}` : ""}.</Title>
          <p className="mb-7 mt-4 max-w-[560px] text-[17px] leading-[1.5] text-muted-foreground sm:text-[19px]">
            A lab test, a prescription, a scan or a hospital discharge summary all work.
          </p>
          <UploadDropBox />
          <p className="mt-3 text-[13.5px] text-faint">Only you can open your reports, unless you share a link. You can delete any report.</p>
        </div>
        <section aria-label="What Alephra does with it" className="tile px-5 pb-3 pt-5 sm:px-[26px] sm:pt-6 lg:mt-[52px]">
          <h2 className="text-base font-medium tracking-[-0.012em]">What Alephra does with it</h2>
          <ul className="mt-1.5">
            {does.map(([lead, rest]) => (
              <li key={lead} className="border-t border-border py-3.5 text-[15px] leading-[1.5] text-muted-foreground first:border-t-0">
                <b className="font-medium text-foreground">{lead}</b> {rest}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </Page>
  );
}

export default async function Home() {
  const { email, firstName } = await requireUser("/dashboard");
  const [{ tests: allTests }, reports, upcoming] = await Promise.all([loadResults(email), listReports(email), loadUpcoming(email, 3)]);
  const serverNow = new Date().toISOString();
  const today = serverNow.slice(0, 10);
  if (!reports.length) return <FirstVisit firstName={firstName} serverNow={serverNow} />;

  // A test typed in and the same test from a report count once: the newer of the two.
  const tests = newerOfSameName(allTests);
  const groups = groupBySystem(tests, today);
  const counts = countLatest(groups);
  const newest = newestLabReport(reports, allTests);
  // Every test has results from one day only, as after a first report.
  const noTrends = tests.length > 0 && tests.every((t) => t.points.every((p) => p.date === t.points[0].date));

  return (
    <Page>
      <Today serverNow={serverNow} className="mb-2 text-[13.5px] text-faint" />
      <Title
        subtitle={
          !tests.length
            ? "No test results yet."
            : counts.out
              ? `${plural(counts.out, "result")} ${counts.out === 1 ? "needs" : "need"} a look.`
              : "No recent results outside range."
        }
      >
        <Greeting serverNow={serverNow} name={firstName} />
      </Title>
      {newest ? (
        <Sentence newest={newest} today={today} noTrends={noTrends} />
      ) : (
        <p className="mt-4 max-w-[660px] text-[17px] leading-[1.5] text-muted-foreground sm:text-[19px]">
          Your reports so far have no lab results. Upload a lab report to see each result against its range.
        </p>
      )}
      <AskBox placeholder="Ask about your records" className="mt-6 max-w-[660px]" />

      <div className="mt-8 grid items-start gap-4 sm:mt-10 lg:grid-cols-12 lg:gap-5">
        {tests.length > 0 ? (
          <>
            <OutsideNow groups={groups} counts={counts} className="lg:col-span-7 lg:row-span-2" />
            <CountTile counts={counts} className="lg:col-span-5" />
            <ComingUp items={upcoming} serverNow={serverNow} className="lg:col-span-5" />
          </>
        ) : (
          <>
            <section aria-label="Upload a lab report" className="tile p-5 sm:px-[26px] sm:py-6 lg:col-span-7">
              <h2 className="text-base font-medium tracking-[-0.012em]">Results</h2>
              <p className="mt-2 text-[15px] text-muted-foreground">Each result from a lab report shows here, against the range the lab printed.</p>
              <Button asChild className="mt-4 gap-2">
                <Link href="/reports/upload">
                  <Upload className="h-4 w-4" aria-hidden />
                  Upload a report
                </Link>
              </Button>
            </section>
            <ComingUp items={upcoming} serverNow={serverNow} className="lg:col-span-5" />
          </>
        )}
      </div>

      {groups.length > 0 && (
        <section aria-label="By body system" className="mt-8 sm:mt-10">
          <TileHead title="By body system" aside="Each opens its results" />
          <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-[repeat(auto-fit,minmax(128px,1fr))] lg:gap-4">
            {groups.map((g) => (
              <li key={g.system.key}>
                <SystemTile g={g} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </Page>
  );
}
