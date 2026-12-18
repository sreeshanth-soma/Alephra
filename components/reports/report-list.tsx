"use client";

import { Fragment, useMemo, useState } from "react";
import { ChevronDown } from "lucide-react";
import type { ReportListItem } from "@/lib/reports/records";
import { formatDate, plural, type ReportKind } from "@/lib/reports/format";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Chip, ChipCount, ChipRow, SearchPill } from "@/components/ui/chip";
import { cn } from "@/lib/utils";
import { UploadDropBox } from "./drop-box";
import { KINDS, ReportRows } from "./report-rows";
import { DeleteAllReports } from "./delete-all-reports";

function YearTile({ year, reports, className }: { year: string; reports: ReportListItem[]; className?: string }) {
  return (
    <section aria-label={year} className={cn("tile mb-3 break-inside-avoid px-5 pb-3 pt-5 sm:mb-5 sm:px-[26px] sm:pt-6", className)}>
      <div className="mb-2 flex items-baseline justify-between">
        <h2 className="text-[38px] font-light leading-[0.9] tracking-[-0.05em] tabular-nums sm:text-[44px]">{year}</h2>
        <span className="text-[13.5px] text-faint">{plural(reports.length, "report")}</span>
      </div>
      <ReportRows reports={reports} />
    </section>
  );
}

/** Phones: years after the latest fold to one line each, with what they hold; a tap opens one. */
function FoldedYears({ years, onOpen }: { years: { year: string; reports: ReportListItem[] }[]; onOpen: (year: string) => void }) {
  return (
    <div className="tile mb-3 px-5 py-1.5 sm:hidden">
      {years.map(({ year, reports }, i) => {
        const flagged = reports.filter((r) => r.outOfRange > 0).length;
        const labs = reports.some((r) => r.inRange + r.outOfRange > 0);
        return (
          <button
            key={year}
            type="button"
            aria-expanded={false}
            onClick={() => onOpen(year)}
            className={cn(
              "flex w-full items-center gap-4 py-3.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              i > 0 && "border-t border-border",
            )}
          >
            <span className="text-[38px] font-light leading-[0.9] tracking-[-0.05em] tabular-nums">{year}</span>
            <span className="min-w-0 flex-1">
              <span className="block font-medium">{plural(reports.length, "report")}</span>
              {flagged > 0 ? (
                <span className="block text-[13.5px] text-out-text">{plural(flagged, "lab report")} with results outside range</span>
              ) : (
                labs && <span className="block text-[13.5px] text-in-text">All lab results in range</span>
              )}
            </span>
            <ChevronDown className="h-5 w-5 flex-none text-faint" aria-hidden />
          </button>
        );
      })}
    </div>
  );
}

/** The Reports page: title, search and filters, the drop box, then every report in year tiles, newest first. */
export function ReportList({ reports }: { reports: ReportListItem[] }) {
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<ReportKind | null>(null);
  const [year, setYear] = useState<string | null>(null);
  const [opened, setOpened] = useState<string[]>([]);

  const kinds = KINDS.map((k) => ({ ...k, count: reports.filter((r) => r.kind === k.kind).length })).filter((k) => k.count > 0);
  const allYears = [...new Set(reports.map((r) => r.date.slice(0, 4)))];
  const facilities = [...new Set(reports.map((r) => r.facility.trim().toLowerCase()).filter(Boolean))];
  const named = reports.find((r) => r.facility.trim())?.facility.trim() ?? "";

  const shown = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    return reports.filter((r) => {
      if (kind && r.kind !== kind) return false;
      if (year && !r.date.startsWith(year)) return false;
      const text = `${r.title} ${r.facility} ${r.fileName} ${formatDate(r.date)}`.toLowerCase();
      return words.every((w) => text.includes(w));
    });
  }, [reports, query, kind, year]);
  const filtering = !!(query.trim() || kind || year);

  const years: { year: string; reports: ReportListItem[] }[] = [];
  for (const r of shown) {
    const y = r.date.slice(0, 4);
    if (years.at(-1)?.year === y) years.at(-1)!.reports.push(r);
    else years.push({ year: y, reports: [r] });
  }
  // On phones only the latest year is open unless the list is filtered; folded years in a row share one tile.
  const isOpen = (y: string, i: number) => filtering || i === 0 || opened.includes(y);
  type Year = (typeof years)[number];
  const blocks: ({ open: true; year: Year } | { open: false; years: Year[] })[] = [];
  years.forEach((y, i) => {
    const last = blocks.at(-1);
    if (isOpen(y.year, i)) blocks.push({ open: true, year: y });
    else if (last && !last.open) last.years.push(y);
    else blocks.push({ open: false, years: [y] });
  });

  const sources = facilities.length === 1 ? named : `${facilities.length} labs, clinics and hospitals`;
  const sourcesShort = facilities.length === 1 ? named : `${facilities.length} sources`;

  return (
    <>
      <PageHeader
        title="Reports"
        subtitle={
          facilities.length ? (
            <>
              <span className="sm:hidden">
                {reports.length} from {sourcesShort}
              </span>
              <span className="max-sm:hidden">
                {reports.length} from {sources}
              </span>
            </>
          ) : (
            plural(reports.length, "report")
          )
        }
        actions={<SearchPill value={query} onChange={setQuery} placeholder="Find a report by name, lab or date" label="Find a report by name, lab, file name or date" />}
      />

      {(kinds.length > 1 || allYears.length > 1) && (
        <ChipRow label="Show">
          {kinds.length > 1 && (
            <>
              <Chip on={!kind} onClick={() => setKind(null)}>
                All <ChipCount on={!kind}>{reports.length}</ChipCount>
              </Chip>
              {kinds.map((k) => (
                <Chip key={k.kind} on={kind === k.kind} onClick={() => setKind(kind === k.kind ? null : k.kind)}>
                  {k.label} <ChipCount on={kind === k.kind}>{k.count}</ChipCount>
                </Chip>
              ))}
            </>
          )}
          {kinds.length > 1 && allYears.length > 1 && <span className="mx-2 h-[22px] w-px flex-none bg-line-strong" aria-hidden />}
          {allYears.length > 1 &&
            allYears.map((y) => (
              <Chip key={y} quiet on={year === y} onClick={() => setYear(year === y ? null : y)}>
                <span className="tabular-nums">{y}</span>
              </Chip>
            ))}
        </ChipRow>
      )}

      <UploadDropBox className="mb-5 max-sm:hidden" />

      {!shown.length && (
        <div className="tile mb-5 flex flex-col items-start gap-3 p-5 sm:flex-row sm:items-center sm:justify-between sm:px-[26px] sm:py-6">
          <p className="text-muted-foreground">No reports match{query.trim() ? ` “${query.trim()}”` : " these filters"}.</p>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setQuery("");
              setKind(null);
              setYear(null);
            }}
          >
            Show all reports
          </Button>
        </div>
      )}

      <div className="lg:columns-2 lg:gap-5">
        {blocks.map((b) =>
          b.open ? (
            <YearTile key={b.year.year} year={b.year.year} reports={b.year.reports} />
          ) : (
            <Fragment key={`fold-${b.years[0].year}`}>
              {b.years.map((y) => (
                <YearTile key={y.year} year={y.year} reports={y.reports} className="max-sm:hidden" />
              ))}
              <FoldedYears years={b.years} onOpen={(y) => setOpened((o) => [...o, y])} />
            </Fragment>
          ),
        )}
      </div>

      <div className="mt-1 flex flex-col gap-1 px-1 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-[13.5px] text-faint">Deleting a report also stops its share links.</p>
        <DeleteAllReports ids={reports.map((r) => r.id)} />
      </div>
    </>
  );
}
