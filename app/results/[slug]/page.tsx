import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowUp, ChevronLeft } from "lucide-react";
import { loadResults, type ResultPoint, type TestHistory } from "@/lib/reports/results";
import { requireEmail } from "@/lib/reports/session";
import { flagWord, formatDate, inSentence, isNumeric, isOutOfRange, plural } from "@/lib/reports/format";
import { findSystem, groupBySystem, stateOf, systemOf } from "@/lib/reports/systems";
import { seriesOf, streak } from "@/lib/reports/series";
import { sameUnit } from "@/lib/reports/units";
import { Page, PageHeader } from "@/components/ui/page-header";
import { FoldList } from "@/components/ui/fold-list";
import { InWord, OutChip } from "@/components/ui/status";
import { LatestTile, SinceTile } from "@/components/results/test-tiles";
import { ResultRow, ROWS } from "@/components/results/result-row";
import { TrendChart } from "@/components/results/trend-chart";
import { AddResult, DeleteEntered } from "@/components/results/entered-values";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Results | Alephra" };
export const dynamic = "force-dynamic";

/** What changed since the test's previous result: "up from 1.38", "same as before", "was Negative". */
function change(t: TestHistory) {
  const [prev, last] = [t.points.at(-2), t.points.at(-1)!];
  if (!prev) return undefined;
  if (!sameUnit(prev.unit, last.unit)) return `was ${prev.value}${prev.unit ? ` ${prev.unit}` : ""}`;
  if (prev.value.trim() === last.value.trim()) return "same as before";
  if (isNumeric(prev.value) && isNumeric(last.value)) return `${Number(last.value) > Number(prev.value) ? "up" : "down"} from ${prev.value}`;
  return `was ${prev.value}`;
}

function Tile({ id, title, aside, className, children }: { id?: string; title: string; aside?: React.ReactNode; className?: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-label={title} className={cn("tile scroll-mt-24 px-5 pb-3 pt-5 sm:px-[26px] sm:pt-6", className)}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-base font-medium tracking-[-0.012em]">{title}</h2>
        {aside && <span className="text-right text-[13.5px] text-faint">{aside}</span>}
      </div>
      {children}
    </section>
  );
}

/** One result in the list of every result: the date and where it came from, the value and its status. */
function PointRow({ p, test, only }: { p: ResultPoint; test: TestHistory; only: boolean }) {
  const out = isOutOfRange(p.flag);
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-3 py-[13px] sm:gap-4">
      <div className="min-w-0">
        <p className="font-medium tabular-nums">{formatDate(p.date)}</p>
        {!p.dateIsPrinted && <p className="text-xs text-faint">Day saved; no date printed</p>}
        {p.reportId ? (
          <Link
            href={`/reports/${p.reportId}`}
            className="inline-flex min-h-6 items-center rounded text-[13px] text-muted-foreground underline decoration-line-strong underline-offset-[3px] hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {p.source || p.reportTitle}
          </Link>
        ) : (
          <p className="flex flex-wrap items-center gap-x-3 text-[13px] text-muted-foreground">
            {p.source}
            {p.enteredId && <DeleteEntered id={p.enteredId} isLast={only} description={`${test.name}, ${p.value} ${p.unit} on ${formatDate(p.date)}`} />}
          </p>
        )}
      </div>
      <p className={cn("text-right text-[17px] tracking-[-0.02em] tabular-nums sm:text-[18px]", isNumeric(p.value) ? "whitespace-nowrap" : "max-w-[9rem] break-words")}>
        {p.value}
        {p.unit && <small className="ml-[3px] text-xs tracking-normal text-faint">{p.unit}</small>}
      </p>
      <div className="flex w-[104px] justify-end">
        {out ? <OutChip>{flagWord(p.flag)}</OutChip> : p.flag === "normal" ? <InWord className="pr-1.5">In range</InWord> : null}
      </div>
    </div>
  );
}

/** Questions for Ask, from this test's own numbers. */
function questions(test: TestHistory, related: TestHistory[], dir: "up" | "down" | null) {
  const n = inSentence(test.name);
  const last = test.points.at(-1)!;
  const q: string[] = [];
  q.push(dir ? `Why does my ${n} keep going ${dir}?` : `What does my latest ${n} result mean?`);
  const relatedOut = related.find((t) => isOutOfRange(t.points.at(-1)!.flag) && t.points.at(-1)!.date === last.date);
  if (relatedOut) q.push(`How does my ${n} compare with my ${inSentence(relatedOut.name)}?`);
  else if (test.points.length > 1) q.push(`How has my ${n} changed over time?`);
  if (last.reportId) q.push(`What else changed in my report from ${formatDate(last.date)}?`);
  return q;
}

export default async function TestPage({ params }: { params: { slug: string } }) {
  const email = await requireEmail(`/results/${params.slug}`);
  const { tests, medicines } = await loadResults(email);
  const test = tests.find((t) => t.slug === params.slug);
  if (!test) notFound();

  const today = new Date().toISOString().slice(0, 10);
  const P = test.points, last = P.at(-1)!;
  const system = test.entered ? findSystem("entered")! : systemOf(test.panel);
  const series = seriesOf(P);
  // A chart needs results on at least two days.
  const charted = !!series && new Set(series.points.map((p) => p.date)).size >= 2;
  // "Since" compares like with like: every result is a number in the chart's unit, or converted to it.
  const since = charted && series.left === 0 && series.points.length === P.length ? series : null;
  const run = since ? streak(since) : null;
  const dir = run && run.count >= 2 && run.dir !== "same" ? run.dir : null;
  const ranges = new Set(P.map((p) => p.refRange.trim()).filter(Boolean));

  const group = groupBySystem(tests, today).find((g) => g.system.key === system.key);
  const others = (group?.tests ?? []).filter(({ test: t }) => t.slug !== test.slug);
  const shownOthers = others.slice(0, 5);
  const sameReport = shownOthers.length > 0 && !!last.reportId && shownOthers.every(({ test: t }) => t.points.at(-1)!.reportId === last.reportId);

  const labs = new Set(P.filter((p) => p.reportId).map((p) => p.source)).size;
  const fromYear = P[0].date.slice(0, 4);
  const subtitle =
    P.length === 1
      ? { long: `1 result, ${formatDate(last.date)}`, short: `1 result, ${formatDate(last.date)}` }
      : test.entered
        ? { long: `${P.length} results you entered since ${fromYear}`, short: `${P.length} results since ${fromYear}` }
        : { long: `${P.length} results${labs > 1 ? ` from ${labs} labs` : ""} since ${fromYear}`, short: `${P.length} results since ${fromYear}` };
  const ask = questions(
    test,
    others.map((o) => o.test),
    dir,
  );
  const name = inSentence(test.name);
  const names = [...new Set(tests.map((t) => t.name))].sort();

  const jumps = [
    { href: "#latest", label: "Latest" },
    ...(charted ? [{ href: "#over-time", label: "Over time" }] : []),
    { href: "#all", label: P.length === 1 ? "Result" : `All ${P.length} results` },
    ...(shownOthers.length ? [{ href: "#related", label: system.others }] : []),
    { href: "#ask", label: "Ask about it" },
  ];
  const chartNotes = [
    ranges.size > 1 && "The labs printed different ranges; the chart shades the latest one.",
    !!series?.converted && `${plural(series.converted, "result")} printed in another unit ${series.converted === 1 ? "is" : "are"} converted to ${series.unit}.`,
    !!series?.left && `${plural(series.left, "result")} in a unit that can't be converted ${series.left === 1 ? "isn't" : "aren't"} in the chart.`,
  ].filter(Boolean);

  return (
    <Page>
      <nav aria-label="Breadcrumb" className="mb-1 text-sm text-faint sm:mb-2.5">
        <Link
          href={`/results?system=${system.key}`}
          className="-ml-1 inline-flex min-h-11 items-center gap-1 rounded-full pr-2 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:hidden"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden />
          {system.name}
        </Link>
        <span className="max-sm:hidden">
          <Link href="/results" className="rounded hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            Results
          </Link>
          {" / "}
          <Link href={`/results?system=${system.key}`} className="rounded hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            {system.name}
          </Link>
        </span>
      </nav>
      <PageHeader
        title={test.name}
        subtitle={
          <>
            <span className="sm:hidden">{subtitle.short}</span>
            <span className="max-sm:hidden">{subtitle.long}</span>
          </>
        }
        actions={
          <div className="max-sm:hidden">
            <AddResult testNames={names} />
          </div>
        }
      />

      {jumps.length > 3 && (
        <nav aria-label="On this page" className="-mt-2 mb-6 hidden flex-wrap gap-1.5 sm:flex">
          {jumps.map((j) => (
            <a
              key={j.href}
              href={j.href}
              className="inline-flex h-9 items-center rounded-full px-3.5 text-[13.5px] text-muted-foreground hover:bg-surface-2 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {j.label}
            </a>
          ))}
        </nav>
      )}

      <div className="grid gap-3 sm:gap-5 lg:grid-cols-12">
        <LatestTile points={P} old={stateOf(last, today) === "old"} className={since ? "lg:col-span-8" : "lg:col-span-12"} />
        {since && <SinceTile series={since} id={test.slug} className="lg:col-span-4" />}

        {charted && (
          <Tile
            id="over-time"
            title="Over time"
            aside={
              <>
                <span className="sm:hidden">Tap a point</span>
                <span className="max-sm:hidden">Hover for each value</span>
              </>
            }
            className="pb-5 lg:col-span-12"
          >
            <TrendChart name={test.name} series={series} medicines={medicines} today={today} />
            {chartNotes.length > 0 && <p className="mt-2 text-[13px] text-faint">{chartNotes.join(" ")}</p>}
          </Tile>
        )}

        <Tile
          id="all"
          title={P.length === 1 ? "Result" : `All ${P.length} results`}
          aside={P.length > 1 ? "Newest first" : undefined}
          className={cn("pb-4", shownOthers.length ? "lg:col-span-6" : "lg:col-span-12")}
        >
          <FoldList
            keep={6}
            className="mt-1 [&>li+li]:border-t [&>li+li]:border-border"
            items={[...P].reverse().map((p, i) => (
              <PointRow key={i} p={p} test={test} only={P.length === 1} />
            ))}
          />
          {P.some((p) => p.reportId) && <p className="mt-2 text-[13.5px] text-faint">Each lab name opens its report.</p>}
        </Tile>

        {shownOthers.length > 0 && (
          <Tile id="related" title={system.others} aside={sameReport ? `${formatDate(last.date)}, same report` : undefined} className="lg:col-span-6">
            <ul className={cn("mt-1.5", ROWS)}>
              {shownOthers.map(({ test: t, state }) => (
                <li key={t.slug}>
                  <ResultRow test={t} state={state} detail={state === "out" || state === "old" ? change(t) : undefined} />
                </li>
              ))}
            </ul>
            {others.length > shownOthers.length && (
              <Link
                href={`/results?system=${system.key}`}
                className="mb-2 mt-1 inline-flex min-h-11 items-center rounded text-[13.5px] font-medium underline decoration-line-strong underline-offset-[3px] hover:decoration-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Show all {others.length + 1} in {system.name}
              </Link>
            )}
          </Tile>
        )}

        <section id="ask" aria-label={`Ask about ${name}`} className="tile scroll-mt-24 p-5 sm:px-[26px] sm:py-6 lg:col-span-12">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-base font-medium tracking-[-0.012em]">Ask about {name}</h2>
            <span className="text-[13.5px] text-faint">Answers open in Ask</span>
          </div>
          <ul className={cn("mb-4 mt-3.5 grid gap-2", ask.length === 3 ? "lg:grid-cols-3" : ask.length === 2 && "lg:grid-cols-2")}>
            {ask.map((q) => (
              <li key={q}>
                <Link
                  href={`/ask?q=${encodeURIComponent(q)}`}
                  className="flex h-full min-h-[52px] items-center justify-between gap-3 rounded-[18px] bg-surface-2 py-3 pl-[18px] pr-3 text-[15px] hover:bg-line-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span>{q}</span>
                  <ArrowUp className="h-[18px] w-[18px] flex-none text-faint" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
          <form action="/ask" method="get" className="glass flex h-[54px] items-center gap-2.5 rounded-full pl-[22px] pr-1.5 focus-within:ring-2 focus-within:ring-ring">
            <input
              name="q"
              required
              maxLength={500}
              autoComplete="off"
              placeholder={`Ask anything about ${name}`}
              aria-label={`Ask anything about ${name}`}
              className="h-full min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-faint"
            />
            <button
              type="submit"
              aria-label="Ask"
              className="grid h-[42px] w-[42px] flex-none place-items-center rounded-full bg-pill text-pill-on focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              <ArrowUp className="h-[18px] w-[18px]" aria-hidden />
            </button>
          </form>
        </section>

        <AddResult testNames={names} className="w-full sm:hidden" />
      </div>
    </Page>
  );
}
