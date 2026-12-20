import type { Metadata } from "next";
import Link from "next/link";
import { loadResults, type TestHistory } from "@/lib/reports/results";
import { listReports } from "@/lib/reports/records";
import { loadDueSoon, loadVitals } from "@/lib/reports/overview";
import { requireUser } from "@/lib/reports/session";
import { formatDate, newerOfSameName, plural } from "@/lib/reports/format";
import { groupBySystem, stateOf, type SystemGroup } from "@/lib/reports/systems";
import {
  countLatest,
  medicineWords,
  monthYearLong,
  newestLabReport,
  newestPrescription,
  plainName,
  reportInSentence,
  type NewestReport,
  type PrescriptionNews,
} from "@/lib/reports/home";
import { Page } from "@/components/ui/page-header";
import { AskBox } from "@/components/ui/ask-box";
import { changeWords, ResultRow } from "@/components/results/result-row";
import { AddResult } from "@/components/results/entered-values";
import { UploadDropBox } from "@/components/reports/drop-box";
import { Greeting, Today } from "@/components/home/local-words";
import { DueSoon } from "@/components/home/due-soon";
import { HomeBoard, type BoardGroup, type BoardRow } from "@/components/home/home-board";
import { vitalRows } from "@/components/home/measured";
import { AddVitals, VitalsEntries } from "@/components/home/vitals";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Home | Alephra" };
export const dynamic = "force-dynamic";

const and = (items: React.ReactNode[]) =>
  items.flatMap((item, i) => (i === 0 ? [item] : [i === items.length - 1 ? " and " : ", ", item]));

/** "24 Nov", or "24 Nov 2025" when it isn't this year. */
const shortDate = (day: string, today: string) => (day.slice(0, 4) === today.slice(0, 4) ? formatDate(day).replace(/ \d{4}$/, "") : formatDate(day));

const quietLink =
  "rounded text-faint underline decoration-line-strong underline-offset-[3px] hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

const LEAD = "mt-4 max-w-[660px] text-[17px] leading-[1.5] tracking-[-0.01em] text-muted-foreground sm:text-[19px]";

function Title({ children, subtitle }: { children: React.ReactNode; subtitle: React.ReactNode }) {
  return (
    <h1 className="text-[34px] font-normal leading-[1.04] tracking-[-0.045em] sm:text-[44px] lg:text-[54px] lg:leading-[1.02]">
      {children}
      <span className="block text-dim">{subtitle}</span>
    </h1>
  );
}

/** "Your kidney function and urine report from 24 Nov has 3 results outside range. Creatinine has gone up ..." */
function Sentence({ newest, today, noTrends }: { newest: NewestReport; today: string; noTrends: boolean }) {
  const { report, out, trend } = newest;
  return (
    <p className={LEAD}>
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

/** "Your prescription from Dr. Kavitha Reddy on 2 Mar adds Vitamin D3 60000 IU, once weekly for 8 weeks." */
function PrescriptionSentence({ news, today }: { news: PrescriptionNews; today: string }) {
  const { report, added, changed, count, first } = news;
  const from = `${report.facility ? `from ${report.facility} ` : ""}on ${shortDate(report.date, today)}`;
  const adds = added.length === 1 ? `adds ${medicineWords(added[0])}` : added.length ? `adds ${and(added.map((m) => m.name.trim())).join("")}` : "";
  const changes = changed.length ? `changes ${and(changed.map((c) => `${c.name} from ${c.from} to ${c.to}`)).join("")}` : "";
  const change = [adds, changes].filter(Boolean).join(" and ");
  return (
    <p className={LEAD}>
      Your prescription {from}{" "}
      {first ? (
        `lists ${plural(count, "medicine")}.`
      ) : change ? (
        <>
          <b className="font-medium text-foreground">{change}</b>.
        </>
      ) : (
        `lists ${plural(count, "medicine")}, none new and no dose changed.`
      )}{" "}
      <Link href={`/reports/${report.id}`} className={cn(quietLink, "text-muted-foreground")}>
        Open the report
      </Link>
    </p>
  );
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function boardGroup(g: SystemGroup): BoardGroup {
  const oldMonths = [...new Set(g.tests.filter((t) => t.state === "old").map(({ test }) => test.points.at(-1)!.date.slice(0, 7)))];
  return {
    key: g.system.key,
    name: g.system.name,
    out: g.out,
    old: g.old,
    inRange: g.inRange,
    ranged: g.ranged,
    oldWhen: oldMonths.length === 1 ? `${MONTHS[Number(oldMonths[0].slice(5, 7)) - 1]} ${oldMonths[0].slice(0, 4)}` : null,
    rows: g.tests.map(({ test, state }) => ({
      slug: test.slug,
      search: [test.name, ...test.points.map((p) => p.printedName), g.system.name].join(" ").toLowerCase(),
      state,
      date: test.points.at(-1)!.date,
      row: <ResultRow test={test} state={state} />,
      outRow: state === "out" ? <ResultRow test={test} state={state} detail={changeWords(test)} /> : undefined,
    })),
  };
}

/** "2 more were outside range when last tested, on 8 Jul 2024: CRP and Widal." */
function OldLine({ groups, outNow }: { groups: SystemGroup[]; outNow: number }) {
  const latest = (t: TestHistory) => t.points.at(-1)!.date;
  const old = groups.flatMap((g) => g.tests).filter((s) => s.state === "old");
  if (!old.length) return null;
  const dates = [...new Set(old.map((s) => latest(s.test)))];
  return (
    <p className="mt-2 border-t border-border pt-3.5 text-[13.5px] text-faint">
      {outNow ? `${old.length} more` : old.length} {old.length === 1 ? "was" : "were"} outside range when last tested,{" "}
      {dates.length === 1 ? `on ${formatDate(dates[0])}` : "over a year ago"}:{" "}
      {and(
        old.map(({ test }) => (
          <Link key={test.slug} href={`/results/${test.slug}`} className={quietLink}>
            {plainName(test.name)}
            {dates.length > 1 && ` (${formatDate(latest(test))})`}
          </Link>
        )),
      )}
      .
    </p>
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
  // Everything Home shows, read in one round trip.
  const [{ tests: allTests, latestPrescription, prescriptions }, reports, vitals, dueFor] = await Promise.all([
    loadResults(email),
    listReports(email),
    loadVitals(email),
    loadDueSoon(email),
  ]);
  const serverNow = new Date().toISOString();
  const today = serverNow.slice(0, 10);
  if (!reports.length && !vitals.length && !allTests.length) return <FirstVisit firstName={firstName} serverNow={serverNow} />;
  const due = dueFor(latestPrescription);

  // A test typed in and the same test from a report count once: the newer of the two.
  const tests = newerOfSameName(allTests);
  const groups = groupBySystem(tests, today);
  const counts = countLatest(groups);
  const rx = newestPrescription(reports, prescriptions);
  const newest = rx ? null : newestLabReport(reports, allTests);
  // Every test has results from one day only, as after a first report.
  const noTrends = tests.length > 0 && tests.every((t) => t.points.every((p) => p.date === t.points[0].date));
  const names = [...new Set(allTests.map((t) => t.name))].sort();

  const entered: BoardRow[] = allTests
    .filter((t) => t.entered)
    .map((test) => {
      const state = stateOf(test.points.at(-1)!, today);
      return {
        slug: test.slug,
        search: [test.name, ...test.points.map((p) => p.printedName), "measured by you entered"].join(" ").toLowerCase(),
        state,
        date: test.points.at(-1)!.date,
        row: <ResultRow test={test} state={state} />,
      };
    });

  const intro = (
    <>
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
      {rx ? (
        <PrescriptionSentence news={rx} today={today} />
      ) : newest ? (
        <Sentence newest={newest} today={today} noTrends={noTrends} />
      ) : (
        <p className={LEAD}>Your reports so far have no lab results. Upload a lab report to see each result against its range.</p>
      )}
      <AskBox placeholder="Ask about your records" className="mt-6 max-w-[660px]" />
      <DueSoon items={due} serverNow={serverNow} />
    </>
  );

  return (
    <Page>
      <HomeBoard
        intro={intro}
        groups={groups.filter((g) => g.system.key !== "entered").map(boardGroup)}
        measured={{
          rows: [...vitalRows(vitals), ...entered],
          actions: (
            <>
              <AddVitals className="max-sm:h-11" />
              <AddResult testNames={names} size="sm" className="max-sm:h-11" />
            </>
          ),
          entries: vitals.length ? <VitalsEntries vitals={vitals} /> : null,
        }}
        oldLine={<OldLine groups={groups} outNow={counts.out} />}
        inRangeLine={counts.ranged ? `${counts.inRange} of ${counts.ranged} in range` : null}
        noneOutside={
          counts.old
            ? "None from the past year."
            : counts.ranged
              ? "None of your latest results are outside range."
              : tests.length
                ? "None of your results had a range printed."
                : "No lab results yet. Upload a lab report to see each result against its range."
        }
      />
      <p className="mt-10 max-w-[760px] text-[13px] leading-[1.5] text-faint">
        3D anatomy: Kristen Browne and Heidi Schlehlein,{" "}
        <a href="https://humanatlas.io/3d-reference-library" className={quietLink} target="_blank" rel="noopener noreferrer">
          Human Reference Atlas (HuBMAP)
        </a>
        ,{" "}
        <a href="https://creativecommons.org/licenses/by/4.0/" className={quietLink} target="_blank" rel="noopener noreferrer">
          CC BY 4.0
        </a>
        . Simplified for the web.
      </p>
    </Page>
  );
}
