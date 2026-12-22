import Link from "next/link";
import type { ReportExtraction } from "@/lib/ai/report-schema";
import { testKey } from "@/lib/ai/standard-tests";
import { flagWord, formatDate, isNumeric, isOutOfRange, resultSlug, sectionHeading } from "@/lib/reports/format";
import { sameUnit } from "@/lib/reports/units";
import { InWord, OutChip } from "@/components/ui/status";
import { cn } from "@/lib/utils";
import { canRule, RangeRuler } from "./range-ruler";

export type LabTest = ReportExtraction["tests"][number] & { previous?: { value: string; unit: string; date: string } };

/** Results grouped by panel heading, in the order printed. */
export function bySection<T extends { section: string }>(tests: T[]) {
  const sections: { name: string; tests: T[] }[] = [];
  for (const t of tests) {
    const name = sectionHeading(t.section);
    const last = sections.at(-1);
    if (last?.name === name) last.tests.push(t);
    else sections.push({ name, tests: [t] });
  }
  return sections;
}

/** What changed since the same test in the previous report: "up from 1.38", "was Negative". */
function change(t: LabTest, withDate: boolean) {
  const p = t.previous;
  if (!p) return "no earlier result";
  const on = withDate ? ` on ${formatDate(p.date)}` : "";
  if (!sameUnit(p.unit, t.unit)) return `was ${p.value}${p.unit ? ` ${p.unit}` : ""}${on}`;
  if (p.value.trim() === t.value.trim()) return `same as before${on}`;
  if (isNumeric(p.value) && isNumeric(t.value)) return `${Number(t.value) > Number(p.value) ? "up" : "down"} from ${p.value}${on}`;
  return `was ${p.value}${on}`;
}

function Status({ test }: { test: LabTest }) {
  if (isOutOfRange(test.flag)) return <OutChip>{flagWord(test.flag)}</OutChip>;
  if (test.flag === "normal") return <InWord className="pr-1.5">In range</InWord>;
  return test.refRange.trim() ? null : <span className="pr-1.5 text-[13px] text-faint">No range printed</span>;
}

/**
 * One result: name and what changed, the range ruler, the value and its status. Phones and narrow windows drop the
 * ruler and put the range under the name.
 */
export function LabRow({
  test: t,
  first,
  withDate = false,
  link = false,
  compare = true,
}: {
  test: LabTest;
  first?: boolean;
  /** Say the previous result's date on the row (when the panel's results come from different dates). */
  withDate?: boolean;
  link?: boolean;
  /** Say what changed since the previous report. Off while a report is being read: earlier results aren't known yet. */
  compare?: boolean;
}) {
  const numeric = isNumeric(t.value);
  const range = t.refRange.trim();
  const previous = t.previous && sameUnit(t.previous.unit, t.unit) ? t.previous.value : undefined;
  const name = link ? (
    <Link href={`/results/${resultSlug(testKey(t))}`} className="rounded hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      {t.name}
    </Link>
  ) : (
    t.name
  );
  const value = (
    <span className={cn("text-[17px] tracking-[-0.02em] tabular-nums lg:text-[18px]", numeric ? "whitespace-nowrap" : "break-words")}>
      {t.value}
      {t.unit && <small className="ml-[3px] text-xs tracking-normal text-faint">{t.unit}</small>}
    </span>
  );
  return (
    <li
      className={cn(
        "grid break-inside-avoid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 py-[13px] print:py-2 lg:grid-cols-[minmax(0,1fr)_190px_120px_128px]",
        !first && "border-t border-border",
      )}
    >
      <div className="min-w-0">
        <p className="font-medium">{name}</p>
        {compare && <p className={cn("text-[13px]", t.previous ? "text-muted-foreground" : "text-faint")}>{change(t, withDate)}</p>}
        {range && (
          <p className="text-[12.5px] tabular-nums text-faint lg:hidden">
            {canRule(t.value, range) ? "Range" : "Expected:"} {range}
          </p>
        )}
      </div>
      <div className="hidden lg:block">
        {canRule(t.value, range) ? (
          <>
            <RangeRuler value={t.value} range={range} flag={t.flag} previous={previous} width={170} />
            <p className="text-xs tabular-nums text-faint">range {range}</p>
          </>
        ) : (
          range && <p className="text-[13px] text-faint">Expected: {range}</p>
        )}
      </div>
      <div className="flex flex-col items-end gap-1 text-right lg:contents print:flex-row print:items-center print:gap-4">
        <div className="lg:text-right">{value}</div>
        <div className="lg:justify-self-end">
          <Status test={t} />
        </div>
      </div>
    </li>
  );
}

/** A panel's results in a tile, headed by its name and how many are outside range. */
export function PanelTile({ name, tests, id, link = false }: { name: string; tests: LabTest[]; id?: string; link?: boolean }) {
  const out = tests.filter((t) => isOutOfRange(t.flag)).length;
  const ranged = out + tests.filter((t) => t.flag === "normal").length;
  const dates = new Set(tests.flatMap((t) => (t.previous ? [t.previous.date] : [])));
  const since = dates.size === 1 ? [...dates][0] : null;
  return (
    <section id={id} aria-label={name} className="tile scroll-mt-24 px-5 pb-3 pt-5 sm:px-[26px] sm:pt-6">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg tracking-[-0.02em]">{name}</h2>
        {out > 0 ? (
          <OutChip>{ranged === 1 ? "Outside range" : `${out} of ${ranged} outside range`}</OutChip>
        ) : (
          ranged > 0 && <InWord className="text-sm">{ranged === 1 ? "In range" : `All ${ranged} in range`}</InWord>
        )}
      </div>
      {since && <p className="mt-0.5 text-[13px] text-faint">Changes are since {formatDate(since)}.</p>}
      <ul className="mt-1">
        {tests.map((t, i) => (
          <LabRow key={i} test={t} first={i === 0} withDate={!since} link={link} />
        ))}
      </ul>
    </section>
  );
}
