"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ChevronRight, Search } from "lucide-react";
import type { ResultState, SystemKey } from "@/lib/reports/systems";
import { NO_TESTS, ORGAN_OF, ORGANS, SYSTEMS_OF_ORGAN, type OrganState, type Tone } from "@/lib/body/model";
import { plural } from "@/lib/reports/format";
import { Button } from "@/components/ui/button";
import { Chip, ChipCount, SearchPill } from "@/components/ui/chip";
import { BodyFigure, type LooseSystem } from "./body-figure";
import { cn } from "@/lib/utils";

export type BoardRow = {
  slug: string;
  /** Lower-case words to search: the test's names and its group. */
  search: string;
  state: ResultState;
  /** YYYY-MM-DD of the latest result. */
  date: string;
  /** The row, drawn on the server (ResultRow). */
  row: React.ReactNode;
  /** The row as Outside range shows it, with the change since last time instead of the range. */
  outRow?: React.ReactNode;
};

export type BoardGroup = {
  key: SystemKey;
  name: string;
  out: number;
  old: number;
  inRange: number;
  ranged: number;
  /** "Jul 2024" when every result outside range over a year ago is from that month. */
  oldWhen: string | null;
  rows: BoardRow[];
};

/** Which results the list shows: outside range (when Home opens), every test, one body system, or yours. */
type Filter = "out" | "all" | "you" | SystemKey;

/** The most results Outside range lists before "Show all". */
const OUT_SHOWN = 5;

/** Rows to show before "Show all": a group's results outside range plus a few more, or the first 3 of a quiet group. */
function keep(n: number, attention: number, extra: number) {
  if (attention) return n - (attention + extra) >= 2 ? attention + extra : n;
  return n > 4 ? 3 : n;
}

// The folded rows fade out over the last row and a half.
const FADE_SM = "sm:[mask-image:linear-gradient(180deg,#000_calc(100%_-_110px),transparent)]";
const FADE_PHONE = "max-sm:[mask-image:linear-gradient(180deg,#000_calc(100%_-_110px),transparent)]";
// No hairline above the first row shown.
const ROWS = "[&>li:first-child>*]:before:hidden";

function statusWords(g: BoardGroup) {
  if (g.out) return g.ranged === 1 ? "Outside range" : `${g.out} of ${g.ranged} outside range`;
  if (g.old) return `${g.old} outside range when last tested${g.oldWhen ? `, ${g.oldWhen}` : ""}`;
  if (g.ranged) return g.ranged === 1 ? "In range" : `All ${g.ranged} in range`;
  return "No ranges printed";
}

function GroupStatus({ g }: { g: BoardGroup }) {
  return <p className={cn("text-[14.5px]", g.out ? "text-out-text" : g.old ? "text-muted-foreground" : g.ranged ? "text-in-text" : "text-faint")}>{statusWords(g)}</p>;
}

/** What a system's label on the body says. */
function bodyWords(g: BoardGroup) {
  if (g.out) return g.ranged === 1 ? "Outside range" : `${g.out} of ${g.ranged} outside range`;
  if (g.old) return `${g.old} outside range, over a year ago`;
  if (g.ranged) return g.ranged === 1 ? "In range" : `All ${g.ranged} in range`;
  return plural(g.rows.length, "test");
}

const toneOf = (g: BoardGroup): Tone => (g.out ? "out" : g.old ? "old" : g.ranged ? "in" : "plain");

function Folded({ rows, open, onOpen, attention }: { rows: BoardRow[]; open: boolean; onOpen: () => void; attention: number }) {
  const n = rows.length;
  const desk = open ? n : keep(n, attention, 3);
  const phone = open ? n : keep(n, attention, 2);
  return (
    <>
      <ul className={cn("mt-1.5", ROWS, desk < n && FADE_SM, phone < n && FADE_PHONE)}>
        {rows.map((r, i) => (
          <li key={r.slug} className={cn(i >= desk && "sm:hidden", i >= phone && "max-sm:hidden")}>
            {r.row}
          </li>
        ))}
      </ul>
      {(desk < n || phone < n) && (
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
    </>
  );
}

function GroupCard({ g, rows, open, onOpen, onPick }: { g: BoardGroup; rows: BoardRow[]; open: boolean; onOpen: () => void; onPick?: () => void }) {
  const folded = !open && (keep(rows.length, g.out + g.old, 3) < rows.length || keep(rows.length, g.out + g.old, 2) < rows.length);
  return (
    <section aria-label={g.name} className={cn("tile px-5 pb-3 pt-5 sm:px-[26px] sm:pt-6", folded && "pb-5")}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-lg tracking-[-0.02em]">{g.name}</h3>
          <GroupStatus g={g} />
        </div>
        {onPick && (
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
      <Folded rows={rows} open={open} onOpen={onOpen} attention={g.out + g.old} />
    </section>
  );
}

export type Measured = {
  rows: BoardRow[];
  /** Add vitals and Add a result, drawn on the server. */
  actions: React.ReactNode;
  /** Every vitals entry, with Delete and Download, folded. Null when there are none. */
  entries: React.ReactNode;
};

function MeasuredCard({ m, rows, searching }: { m: Measured; rows: BoardRow[]; searching: boolean }) {
  return (
    <section aria-label="Measured by you" className="tile px-5 pb-4 pt-5 sm:px-[26px] sm:pt-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h3 className="text-lg tracking-[-0.02em]">Measured by you</h3>
        <div className="flex flex-wrap gap-2">{m.actions}</div>
      </div>
      {!searching && (
        <p className="mt-1 max-w-[560px] text-[14.5px] text-muted-foreground">
          What you measure at home, and results you type in yourself, marked as yours.{m.rows.length ? "" : " None yet."}
        </p>
      )}
      {rows.length > 0 && (
        <ul className={cn("mt-2", ROWS)}>
          {rows.map((r) => (
            <li key={r.slug}>{r.row}</li>
          ))}
        </ul>
      )}
      {!searching && m.entries}
    </section>
  );
}

/**
 * Home below the greeting: your results, and the 3D body beside them (above them on phones). Every organ on the body
 * shows its latest results; tapping one, or its chip, shows that system's tests. Outside range is shown when Home
 * opens.
 */
export function HomeBoard({
  intro,
  groups,
  measured,
  oldLine,
  inRangeLine,
  noneOutside,
}: {
  /** The greeting, the sentence about the newest report, the ask box and Due soon, drawn on the server. */
  intro: React.ReactNode;
  /** Body systems, groups with results outside range first. The user's own entries are in `measured`. */
  groups: BoardGroup[];
  measured: Measured;
  /** "2 more were outside range when last tested, on 8 Jul 2024: CRP and Widal." */
  oldLine: React.ReactNode;
  /** "67 of 73 in range". */
  inRangeLine: string | null;
  /** What Outside range says when it has nothing. */
  noneOutside: string;
}) {
  // The chip lives in the address (?system=kidneys, ?show=all), so going back from a test opens Home as it was.
  const params = useSearchParams();
  const [filter, setFilter] = useState<Filter>(() => {
    const key = params.get("system"), show = params.get("show");
    if (key && groups.some((g) => g.key === key)) return key as SystemKey;
    return show === "all" || show === "you" ? show : "out";
  });
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [opened, setOpened] = useState<string[]>([]);
  const [allOut, setAllOut] = useState(false);

  useEffect(() => {
    const url = new URL(window.location.href);
    url.searchParams.delete("system");
    url.searchParams.delete("show");
    if (filter === "all" || filter === "you") url.searchParams.set("show", filter);
    else if (filter !== "out") url.searchParams.set("system", filter);
    if (url.href !== window.location.href) window.history.replaceState(window.history.state, "", url);
  }, [filter]);

  const outRows = useMemo(
    () => groups.flatMap((g) => g.rows.filter((r) => r.state === "out")).sort((a, b) => b.date.localeCompare(a.date)),
    [groups],
  );
  const total = groups.reduce((n, g) => n + g.rows.length, 0) + measured.rows.length;
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const match = (r: BoardRow) => words.every((w) => r.search.includes(w));
  const searching = words.length > 0;

  const search = (v: string) => {
    setQuery(v);
    // A search looks through every test, whichever chip was picked.
    if (v.trim() && filter !== "all") setFilter("all");
  };

  // Every organ on the body shows its latest results; systems that aren't one organ are chips under it.
  // Most results outside range first: the body names only the first few (two on phones).
  const organs: OrganState[] = useMemo(
    () =>
      ORGANS.map((organ) => {
        const mine = SYSTEMS_OF_ORGAN(organ).flatMap((k) => groups.filter((g) => g.key === k));
        const g = mine.find((x) => x.out) ?? mine.find((x) => x.old) ?? mine[0];
        const state: OrganState = g ? { organ, key: g.key, tone: toneOf(g), name: g.name, words: bodyWords(g) } : { organ, key: null, tone: null, name: "", words: NO_TESTS[organ] };
        return { state, out: g?.out ?? 0 };
      })
        .sort((a, b) => b.out - a.out)
        .map((o) => o.state),
    [groups],
  );
  const loose: LooseSystem[] = useMemo(
    () => groups.filter((g) => ORGAN_OF[g.key] === "body").map((g) => ({ key: g.key, name: g.name, tone: toneOf(g), words: bodyWords(g) })),
    [groups],
  );

  // A system picked on the body or by its chip; clearing it goes back to the list shown before.
  const selected = filter === "out" || filter === "all" || filter === "you" ? null : filter;
  const before = useRef<Filter>("out");
  const select = (key: SystemKey | null) => {
    if (!key) return setFilter(before.current);
    if (!selected) before.current = filter;
    setFilter(key);
  };

  const chip = (f: Filter, label: string, n: number, out = false) => (
    <Chip key={f} on={filter === f} onClick={() => (f === "out" || f === "all" || f === "you" ? setFilter(f) : select(f))}>
      {label} <ChipCount on={filter === f} className={out && filter !== f ? "!text-out-text" : ""}>{n}</ChipCount>
    </Chip>
  );

  let list: React.ReactNode;
  const shownGroups = groups
    .filter((g) => filter === "all" || filter === g.key)
    .map((g) => ({ g, rows: searching ? g.rows.filter(match) : g.rows }))
    .filter((x) => x.rows.length > 0);
  const measuredRows = searching ? measured.rows.filter(match) : measured.rows;
  const showMeasured = filter === "you" || (filter === "all" && (!searching || measuredRows.length > 0));

  if (filter === "out") {
    const shown = allOut ? outRows : outRows.slice(0, OUT_SHOWN);
    list = (
      <section aria-label="Outside range now" className={cn("tile px-5 pb-4 pt-5 sm:px-[26px] sm:pt-6", outRows.length > 0 && "tile-out")}>
        <div className="flex min-h-7 items-baseline justify-between gap-3">
          <h3 className="text-base font-medium tracking-[-0.012em]">Outside range now</h3>
          {outRows.length > 0 && <span className="text-right text-[13.5px] text-faint">{plural(outRows.length, "result")}</span>}
        </div>
        {outRows.length > 0 ? (
          <ul className={cn("mt-1.5", ROWS)}>
            {shown.map((r) => (
              <li key={r.slug}>{r.outRow ?? r.row}</li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-[15px] text-muted-foreground">{noneOutside}</p>
        )}
        {!allOut && outRows.length > OUT_SHOWN && (
          <button
            type="button"
            onClick={() => setAllOut(true)}
            className="mt-2 inline-flex min-h-11 items-center rounded text-sm underline decoration-line-strong underline-offset-[3px] hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Show all {outRows.length}
          </button>
        )}
        {oldLine}
      </section>
    );
  } else {
    list = (
      <div className="flex flex-col gap-3 sm:gap-5">
        {searching && !shownGroups.length && !(showMeasured && measuredRows.length) && (
          <div className="tile flex flex-col items-start gap-3 p-5 sm:flex-row sm:items-center sm:justify-between sm:px-[26px] sm:py-6">
            <p className="text-muted-foreground">No tests match “{query.trim()}”.</p>
            <Button type="button" variant="outline" onClick={() => setQuery("")}>
              Clear the search
            </Button>
          </div>
        )}
        {shownGroups.map(({ g, rows }) => (
          <GroupCard
            key={g.key}
            g={g}
            rows={rows}
            open={searching || filter !== "all" || opened.includes(g.key)}
            onOpen={() => setOpened((o) => [...o, g.key])}
            onPick={filter === "all" ? () => select(g.key) : undefined}
          />
        ))}
        {showMeasured && <MeasuredCard m={measured} rows={measuredRows} searching={searching} />}
      </div>
    );
  }

  return (
    <div className="home-grid">
      <div className="[grid-area:intro]">{intro}</div>

      <div className="mt-8 flex items-center justify-between gap-4 [grid-area:head] sm:mt-10">
        <h2 className="text-[22px] tracking-[-0.03em] sm:text-2xl">
          Your results
          {inRangeLine && <span className="ml-3 text-sm tracking-normal text-faint">{inRangeLine}</span>}
        </h2>
        <div className="max-lg:hidden">
          <SearchPill value={query} onChange={search} placeholder="Find a test" label="Find a test by name" />
        </div>
      </div>

      <div className="mt-3 [grid-area:body] lg:sticky lg:top-[calc(var(--bar)+16px)] lg:mt-0 lg:self-start">
        <BodyFigure organs={organs} loose={loose} selected={selected} onSelect={select} />
      </div>

      <div className="[grid-area:chips]">
        {searchOpen && (
          <div className="mt-3 lg:hidden [&>label]:w-full">
            <SearchPill value={query} onChange={search} placeholder="Find a test" label="Find a test by name" />
          </div>
        )}
        <div
          role="group"
          aria-label="Show"
          className="-mx-4 flex items-center gap-1.5 overflow-x-auto px-4 py-3 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 lg:pb-4 lg:pt-3"
        >
          <button
            type="button"
            aria-label="Find a test"
            aria-expanded={searchOpen}
            onClick={() => setSearchOpen((o) => !o)}
            className={cn(
              "relative grid h-9 w-11 flex-none place-items-center rounded-full after:absolute after:inset-x-0 after:-inset-y-1 after:content-[''] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:hidden",
              searchOpen ? "bg-pill text-pill-on" : "bg-surface-2",
            )}
          >
            <Search className="h-4 w-4" aria-hidden />
          </button>
          {chip("out", "Outside range", outRows.length, outRows.length > 0)}
          {chip("all", "All tests", total)}
          {groups.length > 1 && groups.map((g) => chip(g.key, g.name, g.rows.length))}
          {chip("you", "Measured by you", measured.rows.length)}
        </div>
      </div>

      <div className="[grid-area:list]">{list}</div>
    </div>
  );
}
