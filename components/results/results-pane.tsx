"use client";

import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

/**
 * The list column of the Results pages. Beside the open test from the lg breakpoint; on smaller screens it is the
 * /results page itself and hides while a test is open. Its title is the page's h1 only on /results.
 */
export function ResultsPane({ description, actions, children }: { description: string; actions: React.ReactNode; children: React.ReactNode }) {
  const isIndex = usePathname() === "/results";
  const Title = isIndex ? "h1" : "p";
  return (
    <div
      className={cn(
        "pb-16 pt-5 sm:pt-8 lg:sticky lg:top-0 lg:h-screen lg:overflow-y-auto lg:border-r lg:border-border lg:pb-10 lg:pt-9",
        !isIndex && "max-lg:hidden",
      )}
    >
      <div className="mb-4 flex items-end justify-between gap-3 px-4 sm:px-8 lg:block lg:px-5">
        <div>
          <Title className="font-serif text-[28px] font-normal leading-[1.12] tracking-[-0.015em] sm:text-4xl lg:text-[30px]">Results</Title>
          <p className="mt-1.5 text-sm text-muted-foreground">{description}</p>
        </div>
        <div className="flex-none lg:mt-3">{actions}</div>
      </div>
      {children}
    </div>
  );
}
