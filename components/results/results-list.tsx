"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Search } from "lucide-react";
import { flagWord, isOutOfRange } from "@/lib/reports/format";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export type ResultsListItem = {
  slug: string;
  name: string;
  panel: string;
  /** Latest result, as printed. */
  value: string;
  unit: string;
  flag: string;
  /** Rendered on the server: the sparkline, or nothing. */
  spark: React.ReactNode;
};

/** Every test, by panel, with its latest value; the open test is marked. */
export function ResultsList({ tests }: { tests: ResultsListItem[] }) {
  const pathname = usePathname();
  const [query, setQuery] = useState("");
  const shown = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    return words.length ? tests.filter((t) => words.every((w) => `${t.name} ${t.panel}`.toLowerCase().includes(w))) : tests;
  }, [tests, query]);

  const panels: { panel: string; tests: ResultsListItem[] }[] = [];
  for (const t of shown) {
    if (panels.at(-1)?.panel === t.panel) panels.at(-1)!.tests.push(t);
    else panels.push({ panel: t.panel, tests: [t] });
  }

  return (
    <>
      <div className="relative mb-2 px-4 sm:px-8 lg:px-5">
        <Search className="pointer-events-none absolute left-7 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground sm:left-11 lg:left-8" aria-hidden />
        <Input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Find a test"
          aria-label="Find a test by name or panel"
          className="pl-9"
        />
      </div>
      {!shown.length && <p className="px-4 py-3 text-sm text-muted-foreground sm:px-8 lg:px-5">No tests match &ldquo;{query}&rdquo;.</p>}
      {panels.map(({ panel, tests: inPanel }) => (
        <section key={panel} aria-label={panel}>
          <h2 className="px-4 pb-1.5 pt-4 text-[12.5px] font-semibold text-muted-foreground sm:px-8 lg:px-5">{panel}</h2>
          <ul>
            {inPanel.map((t) => {
              const current = pathname === `/results/${t.slug}`;
              return (
                <li key={t.slug}>
                  <Link
                    href={`/results/${t.slug}`}
                    aria-current={current ? "page" : undefined}
                    className={cn(
                      "grid min-h-[44px] grid-cols-[minmax(0,1fr)_72px] items-center gap-2.5 px-4 py-1.5 hover:bg-accent/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:px-8 lg:px-5",
                      current && "bg-accent hover:bg-accent",
                    )}
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium">{t.name}</span>
                      <span className="block truncate text-[12.5px] tabular-nums text-muted-foreground">
                        {t.value}
                        {t.unit && ` ${t.unit}`}
                        {isOutOfRange(t.flag) && <span className="font-semibold text-flag"> {flagWord(t.flag)}</span>}
                      </span>
                    </span>
                    {t.spark ?? <span />}
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </>
  );
}
