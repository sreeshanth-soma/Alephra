"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

/**
 * A list that shows its first `keep` items, the last of them fading out, and a "Show all N" button. Lists only a
 * little longer than `keep` show in full.
 */
export function FoldList({ items, keep, className }: { items: React.ReactNode[]; keep: number; className?: string }) {
  const [open, setOpen] = useState(false);
  const folded = !open && items.length - keep >= 2;
  return (
    <>
      <ul className={cn(className, folded && "[mask-image:linear-gradient(180deg,#000_calc(100%_-_110px),transparent)]")}>
        {(folded ? items.slice(0, keep) : items).map((item, i) => (
          <li key={i}>{item}</li>
        ))}
      </ul>
      {folded && (
        <div className="relative -mt-7 mb-1 flex justify-center">
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-expanded={false}
            className="relative inline-flex h-9 items-center rounded-full bg-pill px-4 text-[13.5px] font-medium text-pill-on after:absolute after:inset-x-0 after:-inset-y-1 after:content-[''] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            Show all {items.length}
          </button>
        </div>
      )}
    </>
  );
}
