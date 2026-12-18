import { cn } from "@/lib/utils";

/** A red chip with a dot and its words ("High", "3 of 20 outside range"). The words carry the meaning; the colour
 *  only repeats it. */
export function OutChip({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-7 items-center gap-1.5 whitespace-nowrap rounded-full bg-out-chip px-[11px] text-[13px] font-medium text-out-text",
        className,
      )}
    >
      <i className="h-1.5 w-1.5 flex-none rounded-full bg-out" aria-hidden />
      {children}
    </span>
  );
}

/** Green words for results inside their range ("In range", "All 19 in range"). */
export function InWord({ children, className }: { children: React.ReactNode; className?: string }) {
  return <span className={cn("whitespace-nowrap text-[13.5px] text-in-text", className)}>{children}</span>;
}

/** A grey chip for a result that was outside its range when last tested, over a year ago: still worth knowing, no
 *  longer current. */
export function OldChip({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-7 items-center gap-1.5 whitespace-nowrap rounded-full bg-surface-2 px-[11px] text-[13px] font-medium text-muted-foreground",
        className,
      )}
    >
      <i className="h-1.5 w-1.5 flex-none rounded-full bg-old" aria-hidden />
      {children}
    </span>
  );
}
