"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ChevronRight } from "lucide-react";
import type { ResultState } from "@/lib/reports/systems";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Chip, ChipCount, ChipRow, SearchPill } from "@/components/ui/chip";
import { cn } from "@/lib/utils";

export type BoardRow = {
  slug: string;
  /** Lower-case words to search: the test's names and its group. */
  search: string;
  state: ResultState;
  /** The row, drawn on the server (ResultRow). */
  row: React.ReactNode;
};

export type BoardGroup = {
  key: string;
  name: string;
  out: number;
  old: number;
  inRange: number;
  ranged: number;
  /** "Jul 2024" when every result outside range over a year ago is from that month. */
  oldWhen: string | null;
  rows: BoardRow[];
};

type Filter = { kind: "all" } | { kind: "out" } | { kind: "system"; key: string };

/** Rows to show before "Show all": a group's results outside range plus a few more, or the first 3 of a quiet group. */
function keep(n: number, attention: number, extra: number) {
  if (attention) return n - (attention + extra) >= 2 ? attention + extra : n;
  return n > 4 ? 3 : n;
}

// The folded rows fade out over the last row and a half.
const FADE_SM = "sm:[mask-image:linear-gradient(180deg,#000_calc(100%_-_110px),transparent)]";
const FADE_PHONE = "max-sm:[mask-image:linear-gradient(180deg,#000_calc(100%_-_110px),transparent)]";
// No hairline above the first row shown.
const ROWS = "[&>li:first-child>a]:before:hidden";

function GroupStatus({ g }: { g: BoardGroup }) {
  if (g.out) return <p className="text-[14.5px] text-out-text">{g.ranged === 1 ? "Outside range" : `${g.out} of ${g.ranged} outside range`}</p>;
  if (g.old)
    return (
      <p className="text-[14.5px] text-muted-foreground">
        {g.old} outside range when last tested{g.oldWhen && `, ${g.oldWhen}`}
      </p>
    );
  if (g.ranged) return <p className="text-[14.5px] text-in-text">{g.ranged === 1 ? "In range" : `All ${g.ranged} in range`}</p>;
  return <p className="text-[14.5px] text-faint">No ranges printed</p>;
}

function GroupCard({
  g,
  rows,
  open,
  onOpen,
  onPick,
  picked,
  className,
  action,
  empty,
}: {
  g: BoardGroup;
  rows: BoardRow[];
  /** Show every row: the group was opened, or the page is filtered. */
  open: boolean;
  onOpen: () => void;
  onPick?: () => void;
  picked: boolean;
  className?: string;
  action?: React.ReactNode;
  /** Said instead of the status when the group has no results. */
  empty?: React.ReactNode;
}) {
  const n = rows.length;
  const attention = g.out + g.old;
  const desk = open ? n : keep(n, attention, 3);
  const phone = open ? n : keep(n, attention, 2);
  const folded = desk < n || phone < n;
  return (
    <section aria-label={g.name} className={cn("tile mb-3 break-inside-avoid px-5 pb-3 pt-5 sm:mb-5 sm:px-[26px] sm:pt-6", folded && "pb-5", className)}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-lg tracking-[-0.02em]">{g.name}</h2>
          {n > 0 || !empty ? <GroupStatus g={g} /> : null}
        </div>
        {action}
        {!action && onPick && !picked && (
          <button
            type="button"
            onClick={onPick}
            aria-label={`Show only ${g.name}`}
            className="-mr-3 -mt-2 grid h-11 w-11 flex-none place-items-center rounded-full text-faint hover:bg-surface-2 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ChevronRight className="h-[18px] w-[18px]" aria-hidden />
          </button>
        )}
      </div>
      {n === 0 && empty && <p className="mt-2 pb-2 text-[14.5px] text-muted-foreground">{empty}</p>}
      {n > 0 && (
        <ul className={cn("mt-1.5", ROWS, desk < n && FADE_SM, phone < n && FADE_PHONE)}>
          {rows.map((r, i) => (
            <li key={r.slug} className={cn(i >= desk && "sm:hidden", i >= phone && "max-sm:hidden")}>
              {r.row}
            </li>
          ))}
        </ul>
      )}
      {folded && (
        <div className={cn("relative -mt-7 flex justify-center", desk === n && "sm:hidden", phone === n && "max-sm:hidden")}>
          <button
            type="button"
            onClick={onOpen}
            aria-expanded={false}
            className="relative inline-flex h-9 items-center rounded-full bg-pill px-4 text-[13.5px] font-medium text-pill-on after:absolute after:inset-x-0 after:-inset-y-1 after:content-[''] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            Show all {n}
          </button>
        </div>
      )}
    </section>
  );
}

/** On phones, a group with every result in range is a small tile; tapping it shows the group. */
function GroupTile({ g, wide, onPick }: { g: BoardGroup; wide: boolean; onPick: () => void }) {
  const n = g.rows.length;
  const count = (
    <span className="whitespace-nowrap">
      <span className={cn("font-light tracking-[-0.05em] tabular-nums", wide ? "text-[40px]" : "text-[42px]", "leading-[0.9]")}>{g.inRange}</span>
      <span className="text-[19px] tracking-[-0.02em] text-dim">/{n}</span>
    </span>
  );
  return (
    <button
      type="button"
      onClick={onPick}
      aria-label={`${g.name}: all ${n} in range. Show the group.`}
      className={cn(
        "tile flex text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        wide ? "col-span-2 items-center justify-between gap-3 px-[18px] py-4" : "min-h-[164px] flex-col p-[18px] pb-4",
      )}
    >
      <span className="flex w-full items-start justify-between gap-2">
        <span className="min-w-0">
          <span className="block text-[15px] font-medium leading-tight">{g.name}</span>
          <span className="mt-0.5 block text-[13.5px] text-in-text">All in range</span>
        </span>
        {!wide && <ChevronRight className="mt-0.5 h-4 w-4 flex-none text-faint" aria-hidden />}
      </span>
      {wide ? (
        <span className="flex items-center gap-2.5">
          {count}
          <ChevronRight className="h-4 w-4 text-faint" aria-hidden />
        </span>
      ) : (
        <span className="mt-auto pt-2.5">{count}</span>
      )}
    </button>
  );
}

const tileable = (g: BoardGroup) => g.out + g.old === 0 && g.rows.length > 0 && g.inRange === g.rows.length;

/**
 * The Results page: every test's latest result in body-system groups, the ones with results outside range first.
 * Chips show one group or only the results outside range; search finds a test by name.
 */
export function ResultsBoard({
  groups,
  entered,
  enteredAction,
  subtitle,
  subtitleShort,
  span,
}: {
  groups: BoardGroup[];
  /** The user's own entries; null when they have none. */
  entered: BoardGroup | null;
  /** The "Add a result" button, drawn on the server. */
  enteredAction: React.ReactNode;
  subtitle: string;
  subtitleShort: string;
  /** "January 2023 to November 2026". */
  span: string;
}) {
  const all = useMemo(() => (entered ? [...groups, entered] : groups), [groups, entered]);
  // The filter lives in the address (?system=kidneys, ?show=outside), so links from Home and going back from a test
  // both open the page as it was.
  const params = useSearchParams();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>(() => {
    const key = params.get("system");
    if (params.get("show") === "outside") return { kind: "out" };
    return key && all.some((g) => g.key === key) ? { kind: "system", key } : { kind: "all" };
  });
  const [opened, setOpened] = useState<string[]>([]);
  const chips = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const url = new URL(window.location.href);
    url.searchParams.delete("system");
    url.searchParams.delete("show");
    if (filter.kind === "system") url.searchParams.set("system", filter.key);
    if (filter.kind === "out") url.searchParams.set("show", "outside");
    if (url.href !== window.location.href) window.history.replaceState(window.history.state, "", url);
  }, [filter]);

  const total = all.reduce((n, g) => n + g.rows.length, 0);
  const outTotal = all.reduce((n, g) => n + g.out, 0);
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const filtering = words.length > 0 || filter.kind !== "all";

  /** The rows a group shows under the current filter and search; null hides the group. */
  const rowsOf = (g: BoardGroup) => {
    if (filter.kind === "system" && filter.key !== g.key) return null;
    let rows = g.rows;
    if (filter.kind === "out") rows = rows.filter((r) => r.state === "out");
    if (words.length) rows = rows.filter((r) => words.every((w) => r.search.includes(w)));
    return rows.length || !filtering ? rows : null;
  };

  const pick = (key: string) => {
    setFilter({ kind: "system", key });
    chips.current?.scrollIntoView({ block: "start" });
  };
  const clear = () => {
    setQuery("");
    setFilter({ kind: "all" });
  };

  const shown = groups.map((g) => ({ g, rows: rowsOf(g) })).filter((x): x is { g: BoardGroup; rows: BoardRow[] } => x.rows !== null);
  const noEntries: BoardGroup = { key: "entered", name: "Entered by you", out: 0, old: 0, inRange: 0, ranged: 0, oldWhen: null, rows: [] };
  // The card for the user's own entries is always last; with none yet, it says how to add one (unless filtered).
  const enteredRows = entered ? rowsOf(entered) : filtering ? null : [];
  const attention = shown.filter(({ g }) => g.out + g.old > 0);
  const quiet = shown.filter(({ g }) => g.out + g.old === 0);
  const tiles = filtering ? [] : quiet.filter(({ g }) => tileable(g));

  const card = ({ g, rows }: { g: BoardGroup; rows: BoardRow[] }, className?: string) => (
    <GroupCard
      key={g.key}
      g={g}
      rows={rows}
      open={filtering || opened.includes(g.key)}
      onOpen={() => setOpened((o) => [...o, g.key])}
      onPick={() => pick(g.key)}
      picked={filter.kind === "system"}
      className={className}
    />
  );

  return (
    <>
      <PageHeader
        title="Results"
        subtitle={
          <>
            <span className="sm:hidden">{subtitleShort}</span>
            <span className="max-sm:hidden">{subtitle}</span>
          </>
        }
        actions={<SearchPill value={query} onChange={setQuery} placeholder="Find a test" label="Find a test by name" />}
      />

      <div ref={chips} className="scroll-mt-4">
        <ChipRow label="Show">
          <Chip on={filter.kind === "all"} onClick={() => setFilter({ kind: "all" })}>
            All tests <ChipCount on={filter.kind === "all"}>{total}</ChipCount>
          </Chip>
          {outTotal > 0 && (
            <Chip on={filter.kind === "out"} onClick={() => setFilter(filter.kind === "out" ? { kind: "all" } : { kind: "out" })}>
              Outside range only <ChipCount on={filter.kind === "out"} className={filter.kind === "out" ? "" : "!text-out-text"}>{outTotal}</ChipCount>
            </Chip>
          )}
          {all.length > 1 &&
            all.map((g) => {
              const on = filter.kind === "system" && filter.key === g.key;
              return (
                <Chip key={g.key} quiet on={on} onClick={() => setFilter(on ? { kind: "all" } : { kind: "system", key: g.key })}>
                  {g.name} <ChipCount on={on}>{g.rows.length}</ChipCount>
                </Chip>
              );
            })}
        </ChipRow>
      </div>

      {!filtering && (
        <p className="-mt-1 mb-5 text-[14px] text-faint">
          The latest result of each test, {span}.{attention.length > 0 && " Groups with a result outside range come first."}
        </p>
      )}

      {filtering && !shown.length && !(entered && enteredRows?.length) && (
        <div className="tile mb-5 flex flex-col items-start gap-3 p-5 sm:flex-row sm:items-center sm:justify-between sm:px-[26px] sm:py-6">
          <p className="text-muted-foreground">No tests match{words.length ? ` “${query.trim()}”` : " this filter"}.</p>
          <Button type="button" variant="outline" onClick={clear}>
            Show all tests
          </Button>
        </div>
      )}

      <div className="lg:columns-2 lg:gap-5">
        {attention.map((x) => card(x))}
        {tiles.length > 0 && (
          <div className="mb-3 grid grid-cols-2 gap-3 sm:hidden">
            {tiles.map(({ g }, i) => (
              <GroupTile key={g.key} g={g} wide={tiles.length % 2 === 1 && i === tiles.length - 1} onPick={() => pick(g.key)} />
            ))}
          </div>
        )}
        {quiet.map((x) => card(x, !filtering && tileable(x.g) ? "max-sm:hidden" : undefined))}
        {enteredRows && (
          <GroupCard
            g={entered ?? noEntries}
            rows={enteredRows}
            open={filtering || opened.includes("entered")}
            onOpen={() => setOpened((o) => [...o, "entered"])}
            picked={false}
            action={enteredAction}
            empty="Results you type in yourself appear here, marked as yours. None yet."
          />
        )}
      </div>
    </>
  );
}
