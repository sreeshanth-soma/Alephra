import Link from "next/link";
import type { TestHistory } from "@/lib/reports/results";
import type { ResultState } from "@/lib/reports/systems";
import { flagWord, formatDate, isNumeric } from "@/lib/reports/format";
import { seriesOf } from "@/lib/reports/series";
import { InWord, OldChip, OutChip } from "@/components/ui/status";
import { cn } from "@/lib/utils";
import { sameUnit } from "@/lib/reports/units";
import { canSpark, Sparkline } from "./sparkline";

/**
 * What changed since the test's previous result from an earlier day: "up from 1.38", "same as before", "was
 * Negative". A second copy of the same report, or a second result the same day, isn't "before".
 */
export function changeWords(t: TestHistory) {
  const last = t.points.at(-1)!;
  const prev = t.points.findLast((p) => p.date < last.date);
  if (!prev) return undefined;
  if (!sameUnit(prev.unit, last.unit)) return `was ${prev.value}${prev.unit ? ` ${prev.unit}` : ""}`;
  if (prev.value.trim() === last.value.trim()) return "same as before";
  if (isNumeric(prev.value) && isNumeric(last.value)) return `${Number(last.value) > Number(prev.value) ? "up" : "down"} from ${prev.value}`;
  return `was ${prev.value}`;
}

/** A test's latest result in words and colour: a red chip, a grey chip when that was over a year ago, or green words. */
export function StateStatus({ state, flag }: { state: ResultState; flag: string }) {
  if (state === "out") return <OutChip>{flagWord(flag)}</OutChip>;
  if (state === "old") return <OldChip>{flagWord(flag)}</OldChip>;
  if (state === "in") return <InWord className="pr-1.5">In range</InWord>;
  return <span className="whitespace-nowrap pr-1.5 text-[13px] text-faint">No range printed</span>;
}

/** Put on the list around ResultRows: no hairline above the first row shown. */
export const ROWS = "[&>li:first-child>a]:before:hidden";

/**
 * One test in a list: its name, when it was last tested and the range, a sparkline, the latest value and its status.
 * The whole row opens the test. Phones drop the sparkline. `detail` replaces the range in the second line.
 */
export function ResultRow({ test, state, detail }: { test: TestHistory; state: ResultState; detail?: string }) {
  const last = test.points.at(-1)!;
  const range = last.refRange.trim();
  const meta = [formatDate(last.date), state === "old" && "over a year ago", detail ?? (range && `range ${range}`)].filter(Boolean).join(", ");
  const series = seriesOf(test.points);
  return (
    <Link
      href={`/results/${test.slug}`}
      className={cn(
        "relative -mx-3 grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-3 rounded-2xl px-3 py-[13px] hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:grid-cols-[minmax(0,1fr)_84px_auto_128px] sm:gap-4",
        // A hairline between rows, hidden behind a hovered row (and above the first: see ROWS).
        "before:absolute before:inset-x-3 before:top-0 before:h-px before:bg-border hover:before:opacity-0",
      )}
    >
      <span className="min-w-0">
        <span className="block font-medium">{test.name}</span>
        <span className="block text-[13px] text-faint">{meta}</span>
      </span>
      <span className="hidden justify-self-center sm:block">
        {canSpark(series) ? <Sparkline series={series} /> : <span className="text-[12.5px] text-faint">{test.points.length > 1 ? "no trend" : "1 result"}</span>}
      </span>
      <span className={cn("text-right text-[17px] tracking-[-0.02em] tabular-nums sm:text-[18px]", isNumeric(last.value) ? "whitespace-nowrap" : "max-w-[9rem] break-words")}>
        {last.value}
        {last.unit && <small className="ml-[3px] text-xs tracking-normal text-faint">{last.unit}</small>}
      </span>
      <span className="justify-self-end">
        <StateStatus state={state} flag={last.flag} />
      </span>
    </Link>
  );
}
