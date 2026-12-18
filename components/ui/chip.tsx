"use client";

import { Search } from "lucide-react";
import { cn } from "@/lib/utils";

/** A filter pill: dark when chosen. 36px to see, 44px to tap. "quiet" ones have no fill until chosen. */
export function Chip({ on, onClick, children, quiet = false }: { on: boolean; onClick: () => void; children: React.ReactNode; quiet?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        "relative inline-flex h-9 flex-none items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-[13.5px] after:absolute after:inset-x-0 after:-inset-y-1 after:content-[''] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        on ? "bg-pill text-pill-on" : quiet ? "text-muted-foreground hover:bg-surface-2" : "bg-surface-2 hover:bg-line-strong",
      )}
    >
      {children}
    </button>
  );
}

/** A count inside a chip, quieter than its label. */
export const ChipCount = ({ on, children, className }: { on: boolean; children: React.ReactNode; className?: string }) => (
  <span className={cn("tabular-nums", on ? "opacity-60" : "text-faint", className)}>{children}</span>
);

/** The search field in a page title's actions: a white pill with a magnifier. */
export function SearchPill({ value, onChange, placeholder, label }: { value: string; onChange: (v: string) => void; placeholder: string; label: string }) {
  return (
    <label className="flex h-[46px] items-center gap-2.5 rounded-full bg-card bg-[image:var(--tile)] px-[18px] shadow-tile focus-within:ring-2 focus-within:ring-ring sm:w-[340px]">
      <Search className="h-4 w-4 flex-none text-faint" aria-hidden />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={label}
        className="h-full min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-faint"
      />
    </label>
  );
}

/** The row of chips under a page title: scrolls sideways on phones, wraps from sm. */
export function ChipRow({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div
      role="group"
      aria-label={label}
      className={cn("-mx-4 -mt-2 mb-4 flex items-center gap-1.5 overflow-x-auto px-4 py-1 [scrollbar-width:none] sm:mx-0 sm:mb-5 sm:flex-wrap sm:overflow-visible sm:px-0", className)}
    >
      {children}
    </div>
  );
}
