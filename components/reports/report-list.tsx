"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import type { ReportListItem } from "@/lib/reports/records";
import { formatDate, plural } from "@/lib/reports/format";
import { Input } from "@/components/ui/input";

function status(r: ReportListItem) {
  if (!r.read) return <span className="text-muted-foreground">Not read in detail</span>;
  if (r.testCount) {
    return r.outOfRange ? (
      <span className="inline-block rounded bg-flag-tint px-[7px] text-xs font-semibold leading-5 text-flag">{r.outOfRange} outside range</span>
    ) : (
      <span className="text-muted-foreground">{plural(r.testCount, "result")}, all in range</span>
    );
  }
  if (r.medicines) return <span className="text-muted-foreground">{plural(r.medicines, "medicine")}</span>;
  return <span className="text-muted-foreground">{r.hasFindings ? "Findings" : ""}</span>;
}

/** Every report, newest first, grouped by year, with a search over names, labs and file names. */
export function ReportList({ reports }: { reports: ReportListItem[] }) {
  const [query, setQuery] = useState("");
  const shown = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return reports;
    return reports.filter((r) => {
      const text = `${r.title} ${r.facility} ${r.fileName} ${formatDate(r.date)}`.toLowerCase();
      return words.every((w) => text.includes(w));
    });
  }, [reports, query]);

  const years: { year: string; reports: ReportListItem[] }[] = [];
  for (const r of shown) {
    const year = r.date.slice(0, 4);
    if (years.at(-1)?.year === year) years.at(-1)!.reports.push(r);
    else years.push({ year, reports: [r] });
  }

  return (
    <>
      <div className="relative mb-6 max-w-sm">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Find a report"
          aria-label="Find a report by name, lab, file name or date"
          className="pl-9"
        />
      </div>
      {!shown.length && <p className="text-sm text-muted-foreground">No reports match &ldquo;{query}&rdquo;.</p>}
      <div className="space-y-9">
        {years.map(({ year, reports: inYear }) => (
          <section key={year} aria-labelledby={`y-${year}`}>
            <h2 id={`y-${year}`} className="mb-2 text-[15px] font-semibold">
              {year}
            </h2>
            <ReportRows reports={inYear} />
          </section>
        ))}
      </div>
    </>
  );
}

/** Report rows: date, name and lab, and what the report holds. */
export function ReportRows({ reports }: { reports: ReportListItem[] }) {
  return (
    <ul className="border-b border-border">
      {reports.map((r) => (
        <li key={r.id}>
          <Link
            href={`/reports/${r.id}`}
            className="group grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-0.5 border-t border-border px-0.5 py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:grid-cols-[108px_minmax(0,1fr)_auto] sm:items-baseline sm:gap-x-4"
          >
            <span className="row-start-2 text-[13px] tabular-nums text-muted-foreground sm:row-start-1">{formatDate(r.date)}</span>
            <span className="col-start-1 row-start-1 min-w-0 text-sm font-medium sm:col-start-2">
              <span className="group-hover:underline">{r.title}</span>
              {r.facility && <span className="block font-normal text-muted-foreground sm:ml-1.5 sm:inline">{r.facility}</span>}
            </span>
            <span className="col-start-2 row-span-2 row-start-1 self-start whitespace-nowrap text-right text-[13px] sm:col-start-3 sm:row-span-1 sm:self-auto">
              {status(r)}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
