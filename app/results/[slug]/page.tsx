import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { loadResults, type ResultPoint } from "@/lib/reports/results";
import { requireEmail } from "@/lib/reports/session";
import { formatDate, isOutOfRange, plural } from "@/lib/reports/format";
import { seriesOf, type Series } from "@/lib/reports/series";
import { FlagBadge } from "@/components/ui/flag-badge";
import { RangeRuler } from "@/components/reports/range-ruler";
import { TrendChart } from "@/components/results/trend-chart";
import { DeleteEntered } from "@/components/results/entered-values";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Results | Alephra" };
export const dynamic = "force-dynamic";

const status = (p: ResultPoint) => (p.flag === "unknown" ? null : isOutOfRange(p.flag) ? "Outside" : "Within");

/** What the numbers show, counted by code: the latest run in or out of range, the ranges, the units. */
function facts(points: ResultPoint[], series: Series | null, charted: boolean) {
  const out: string[] = [];
  const n = points.length, last = points.at(-1)!;
  const s = status(last);
  if (n > 1 && s) {
    let run = 0;
    for (let i = n - 1; i >= 0 && status(points[i]) === s; i--) run++;
    out.push(
      run === n
        ? `${s} the range in all ${n} results.`
        : run === 1
          ? `${s} the range in the latest result.`
          : `${s} the range in the last ${run} results, since ${formatDate(points[n - run].date)}.`,
    );
  }
  const ranges = new Set(points.map((p) => p.refRange.trim()).filter(Boolean));
  const sources = new Set(points.map((p) => p.source));
  if (ranges.size === 1 && sources.size > 1) out.push(`Every lab printed the same range, ${[...ranges][0]}${last.unit ? ` ${last.unit}` : ""}.`);
  if (ranges.size > 1 && charted) out.push("The labs printed different ranges; the chart shades the latest one.");
  if (series?.converted && charted)
    out.push(`${plural(series.converted, "result")} printed in another unit ${series.converted === 1 ? "is" : "are"} converted to ${series.unit} for the chart.`);
  if (series?.left && charted)
    out.push(`${plural(series.left, "result")} in a unit that can't be converted ${series.left === 1 ? "isn't" : "aren't"} in the chart.`);
  return out.join(" ");
}

export default async function TestPage({ params }: { params: { slug: string } }) {
  const email = await requireEmail(`/results/${params.slug}`);
  const { tests, medicines } = await loadResults(email);
  const test = tests.find((t) => t.slug === params.slug);
  if (!test) notFound();

  const P = test.points, last = P.at(-1)!;
  const series = seriesOf(P);
  // A chart needs results on at least two days.
  const charted = !!series && new Set(series.points.map((p) => p.date)).size >= 2;
  const today = new Date().toISOString().slice(0, 10);
  const span = P.length === 1 ? `1 result, on ${formatDate(last.date)}` : `${P.length} results from ${formatDate(P[0].date)} to ${formatDate(last.date)}`;

  return (
    <div className="max-w-[880px] px-4 pb-16 pt-5 sm:px-8 sm:pt-8 lg:px-11 lg:pt-9">
      <Link
        href="/results"
        className="-ml-1 mb-3 inline-flex items-center gap-1 rounded-md text-sm text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:hidden"
      >
        <ChevronLeft className="h-4 w-4" aria-hidden />
        All results
      </Link>
      <h1 className="font-serif text-[28px] font-normal leading-[1.12] tracking-[-0.015em] sm:text-4xl">{test.name}</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        {test.panel}. {span}.
      </p>

      <div className="mt-6 flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <b className="text-[34px] font-semibold leading-none tracking-[-0.02em] tabular-nums">{last.value}</b>
        <span className="text-[15px] text-muted-foreground">
          {last.unit && `${last.unit} `}on {formatDate(last.date)}
        </span>
        <FlagBadge flag={last.flag} />
        {!charted && <RangeRuler value={last.value} range={last.refRange} flag={last.flag} />}
      </div>
      {facts(P, series, charted) && <p className="mt-2 max-w-[62ch] text-[15px]">{facts(P, series, charted)}</p>}

      {charted && <TrendChart name={test.name} series={series} medicines={medicines} today={today} />}

      <section className="mt-10" aria-labelledby="all-h">
        <h2 id="all-h" className="mb-3 text-[15px] font-semibold">
          {P.length === 1 ? "Result" : `All ${P.length} results`}
        </h2>
        <table className="w-full border-collapse text-sm max-sm:block">
          <thead className="max-sm:hidden">
            <tr className="text-left text-[12.5px] text-muted-foreground">
              <th scope="col" className="border-b border-line-strong px-3 py-2 font-medium">Date</th>
              <th scope="col" className="border-b border-line-strong px-3 py-2 font-medium">Result</th>
              <th scope="col" className="border-b border-line-strong px-3 py-2 font-medium">Range</th>
              <th scope="col" className="border-b border-line-strong px-3 py-2 font-medium">From</th>
            </tr>
          </thead>
          <tbody className="max-sm:block max-sm:border-t max-sm:border-line-strong">
            {[...P].reverse().map((p, i) => {
              const out = isOutOfRange(p.flag);
              return (
                <tr
                  key={i}
                  className={cn(
                    "max-sm:grid max-sm:grid-cols-[minmax(0,1fr)_auto] max-sm:gap-x-3 max-sm:gap-y-0.5 max-sm:border-b max-sm:border-border max-sm:px-2.5 max-sm:py-[11px]",
                    out && "bg-flag-tint/40",
                  )}
                >
                  <th scope="row" className="whitespace-nowrap border-b border-border px-3 py-[11px] text-left font-medium tabular-nums max-sm:block max-sm:border-0 max-sm:p-0">
                    {formatDate(p.date)}
                    {!p.dateIsPrinted && <span className="block text-xs font-normal text-muted-foreground">Day saved; no date printed</span>}
                  </th>
                  <td className="whitespace-nowrap border-b border-border px-3 py-[11px] tabular-nums max-sm:block max-sm:border-0 max-sm:p-0 max-sm:text-right">
                    {out ? <b className="font-semibold">{p.value}</b> : p.value}
                    {p.unit && <span className="ml-1 text-[13px] text-muted-foreground">{p.unit}</span>}
                    <FlagBadge flag={p.flag} className="ml-1.5" />
                  </td>
                  <td className="border-b border-border px-3 py-[11px] tabular-nums text-muted-foreground max-sm:block max-sm:border-0 max-sm:p-0 max-sm:text-[13px]">
                    {p.refRange || <span className="sm:hidden">No range printed</span>}
                  </td>
                  <td className="border-b border-border px-3 py-[11px] text-[13px] text-muted-foreground max-sm:block max-sm:border-0 max-sm:p-0 max-sm:text-right">
                    {p.reportId ? (
                      <Link href={`/reports/${p.reportId}`} className="rounded hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                        {p.source || p.reportTitle}
                      </Link>
                    ) : (
                      <>
                        {p.source}
                        {p.enteredId && (
                          <span className="ml-3">
                            <DeleteEntered
                              id={p.enteredId}
                              isLast={P.length === 1}
                              description={`${test.name}, ${p.value} ${p.unit} on ${formatDate(p.date)}`}
                            />
                          </span>
                        )}
                      </>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
    </div>
  );
}
