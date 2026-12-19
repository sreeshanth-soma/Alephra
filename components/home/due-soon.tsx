import Link from "next/link";
import type { DueItem } from "@/lib/reports/overview";
import { OutChip } from "@/components/ui/status";
import { When } from "./local-words";

const STOCK_WORDS = { "Low Stock": "Running low", "Out of Stock": "Run out" } as const;

/** Medicines running low, reminders in the next 7 days and appointments in the next 14. Not drawn when none is due. */
export function DueSoon({ items, serverNow }: { items: DueItem[]; serverNow: string }) {
  if (!items.length) return null;
  return (
    <section aria-label="Due soon" className="tile mt-6 px-5 pb-2 pt-5 sm:px-[26px] sm:pt-6">
      <div className="flex min-h-7 items-baseline justify-between gap-3">
        <h2 className="text-base font-medium tracking-[-0.012em]">Due soon</h2>
        <Link href="/care" className="rounded text-[13.5px] text-faint hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          Open Care
        </Link>
      </div>
      <ul className="mt-1.5">
        {items.map((u, i) => (
          <li key={i} className="grid grid-cols-[112px_minmax(0,1fr)] items-start gap-4 border-t border-border py-3 text-[15px] first:border-t-0 sm:grid-cols-[150px_minmax(0,1fr)]">
            <span>{u.stock ? <OutChip>{STOCK_WORDS[u.stock]}</OutChip> : <When serverNow={serverNow} at={u.at} date={u.date} time={u.time} />}</span>
            <span className="min-w-0">
              <span className="block font-medium">{u.title}</span>
              <span className="line-clamp-2 text-[13px] text-faint">{[u.kind === "Medicine" ? "" : u.kind, u.detail].filter(Boolean).join(", ")}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
