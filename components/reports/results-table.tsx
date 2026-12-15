import Link from "next/link";
import type { ReportExtraction } from "@/lib/ai/report-schema";
import { testKey } from "@/lib/ai/standard-tests";
import { formatDate, isNumeric, isOutOfRange, resultSlug, sectionHeading } from "@/lib/reports/format";
import { FlagBadge } from "@/components/ui/flag-badge";
import { cn } from "@/lib/utils";
import { RangeRuler } from "./range-ruler";

type Test = ReportExtraction["tests"][number] & { previous?: { value: string; unit: string; date: string } };

/**
 * A report's results, one table per panel as printed: value, unit, the lab's range, and the flag in words.
 * On phones each row becomes a two-line block. `showPrevious` adds the same test from the latest earlier report.
 * `linkTests` links each test name to its history on the Results pages.
 */
export function ResultsTable({ tests, showPrevious = false, linkTests = false }: { tests: Test[]; showPrevious?: boolean; linkTests?: boolean }) {
  const sections: { name: string; tests: Test[] }[] = [];
  for (const t of tests) {
    const name = sectionHeading(t.section);
    const last = sections.at(-1);
    if (last?.name === name) last.tests.push(t);
    else sections.push({ name, tests: [t] });
  }
  return (
    <div className="space-y-8 sm:space-y-9">
      {sections.map((s, i) => (
        <table key={`${s.name}-${i}`} className="w-full border-collapse text-sm max-sm:block">
          <caption className="pb-2.5 text-left text-[15px] font-semibold max-sm:block">{s.name}</caption>
          <thead className="max-sm:hidden">
            <tr className="text-left text-[12.5px] text-muted-foreground">
              <th scope="col" className="border-b border-line-strong px-3 py-2 font-medium">Test</th>
              <th scope="col" className="border-b border-line-strong px-3 py-2 font-medium">Result</th>
              <th scope="col" className="border-b border-line-strong px-3 py-2 font-medium">Range</th>
              {showPrevious && <th scope="col" className="border-b border-line-strong px-3 py-2 font-medium">Previous</th>}
            </tr>
          </thead>
          <tbody className="max-sm:block max-sm:border-t max-sm:border-line-strong">
            {s.tests.map((t, j) => {
              const out = isOutOfRange(t.flag);
              const prevUnit = t.previous && t.previous.unit !== t.unit && t.previous.unit ? ` ${t.previous.unit}` : "";
              return (
                <tr
                  key={j}
                  className={cn(
                    "max-sm:grid max-sm:grid-cols-[minmax(0,1fr)_auto] max-sm:gap-x-3 max-sm:gap-y-0.5 max-sm:border-b max-sm:border-border max-sm:px-2.5 max-sm:py-[11px]",
                    out && "bg-flag-tint/40",
                  )}
                >
                  <th scope="row" className="border-b border-border px-3 py-[11px] text-left font-medium max-sm:block max-sm:border-0 max-sm:p-0">
                    {linkTests ? (
                      <Link
                        href={`/results/${resultSlug(testKey(t))}`}
                        className="rounded hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        {t.name}
                      </Link>
                    ) : (
                      t.name
                    )}
                  </th>
                  <td
                    className={cn(
                      "border-b border-border px-3 py-[11px] tabular-nums max-sm:block max-sm:border-0 max-sm:p-0 max-sm:text-right",
                      isNumeric(t.value) && "whitespace-nowrap",
                    )}
                  >
                    {out ? <b className="font-semibold">{t.value}</b> : t.value}
                    {t.unit && <span className="ml-1 text-[13px] text-muted-foreground">{t.unit}</span>}
                    <FlagBadge flag={t.flag} className="ml-1.5" />
                  </td>
                  <td className="border-b border-border px-3 py-[11px] tabular-nums text-muted-foreground max-sm:col-span-2 max-sm:block max-sm:border-0 max-sm:p-0 max-sm:text-[13px]">
                    <span className="mr-1 inline-block min-w-[92px] max-w-[14rem] align-middle">{t.refRange}</span>
                    <RangeRuler value={t.value} range={t.refRange} flag={t.flag} />
                  </td>
                  {showPrevious && (
                    <td className="whitespace-nowrap border-b border-border px-3 py-[11px] text-[13px] tabular-nums text-muted-foreground max-sm:col-span-2 max-sm:block max-sm:border-0 max-sm:p-0 max-sm:empty:hidden">
                      {t.previous && (
                        <>
                          <span className="sm:hidden">Previous </span>
                          {t.previous.value}
                          {prevUnit} on {formatDate(t.previous.date)}
                        </>
                      )}
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      ))}
    </div>
  );
}
