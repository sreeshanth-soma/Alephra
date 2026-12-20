import Link from "next/link";
import type { ReportListItem } from "@/lib/reports/records";
import { formatDate, plural, type ReportKind } from "@/lib/reports/format";
import { InWord, OutChip } from "@/components/ui/status";
import { cn } from "@/lib/utils";

export const KINDS: { kind: ReportKind; label: string; word: string }[] = [
  { kind: "lab", label: "Lab tests", word: "" },
  { kind: "prescription", label: "Prescriptions", word: "" },
  { kind: "scan", label: "Scans", word: "scan" },
  { kind: "stay", label: "Hospital stays", word: "hospital stay" },
  { kind: "other", label: "Other", word: "" },
];

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const dayMonth = (day: string) => `${Number(day.slice(8, 10))} ${MONTHS[Number(day.slice(5, 7)) - 1]}`;
const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** What the report holds: "3 of 20 outside range", "All 19 in range", "4 medicines, doctor's note". */
function Status({ r }: { r: ReportListItem }) {
  if (!r.read) return <span className="text-[13.5px] text-faint">Not read in detail</span>;
  const ranged = r.inRange + r.outOfRange;
  if (r.outOfRange) return <OutChip>{ranged === 1 ? "Outside range" : `${r.outOfRange} of ${ranged} outside range`}</OutChip>;
  if (ranged) return <InWord className="sm:pr-1">{ranged === 1 ? "In range" : `All ${ranged} in range`}</InWord>;
  const bits = [
    r.medicines ? plural(r.medicines, "medicine") : "",
    r.hasFindings ? (r.kind === "prescription" ? "doctor's note" : "findings") : "",
    !r.medicines && !r.hasFindings && r.testCount ? plural(r.testCount, "result") : "",
  ].filter(Boolean);
  return bits.length ? <span className="text-[13.5px] text-faint sm:pr-1">{capitalize(bits.join(", "))}</span> : null;
}

/** Report rows: the day, name and lab, and what the report holds. */
export function ReportRows({ reports, withYear = false }: { reports: ReportListItem[]; withYear?: boolean }) {
  return (
    <ul>
      {reports.map((r, i) => {
        const word = KINDS.find((k) => k.kind === r.kind)?.word ?? "";
        const where = [r.facility, word].filter(Boolean).join(", ");
        return (
          <li key={r.id}>
            <Link
              href={`/reports/${r.id}`}
              className={cn(
                "relative -mx-3 grid items-center gap-x-3.5 gap-y-2 rounded-2xl px-3 py-[13px] hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                // From lg the lab gets its own column, so a row reads across: day, report, lab, what it holds.
                withYear
                  ? "grid-cols-[92px_minmax(0,1fr)] sm:grid-cols-[104px_minmax(0,1fr)_auto] lg:grid-cols-[104px_minmax(0,1.3fr)_minmax(0,1fr)_auto]"
                  : "grid-cols-[64px_minmax(0,1fr)] sm:grid-cols-[64px_minmax(0,1fr)_auto] lg:grid-cols-[64px_minmax(0,1.3fr)_minmax(0,1fr)_auto]",
                // A hairline between rows, hidden behind a hovered row.
                i > 0 && "before:absolute before:inset-x-3 before:top-0 before:h-px before:bg-border hover:before:opacity-0",
              )}
            >
              <span className="text-[13.5px] tabular-nums text-faint max-sm:row-span-2 max-sm:self-start max-sm:pt-0.5">
                {withYear ? formatDate(r.date) : dayMonth(r.date)}
              </span>
              <span className="min-w-0">
                <span className="block font-medium">{r.title}</span>
                {where && <span className="block text-[13px] text-faint lg:hidden">{capitalize(where)}</span>}
              </span>
              <span className="min-w-0 truncate text-[13.5px] text-faint max-lg:hidden">{capitalize(where)}</span>
              <span className="max-sm:col-start-2 sm:justify-self-end">
                <Status r={r} />
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
