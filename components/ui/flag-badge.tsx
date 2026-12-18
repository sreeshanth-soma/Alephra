import { flagWord, isOutOfRange } from "@/lib/reports/format";
import { cn } from "@/lib/utils";

/** "High", "Low" or "Abnormal" for a result outside its range, as a red chip with a dot; nothing otherwise.
 *  Never colour alone. */
export function FlagBadge({ flag, className }: { flag: string; className?: string }) {
  if (!isOutOfRange(flag)) return null;
  return (
    <span
      className={cn(
        "inline-flex h-7 items-center gap-1.5 whitespace-nowrap rounded-full bg-out-chip px-[11px] text-[13px] font-medium text-out-text",
        className,
      )}
    >
      <i className="h-1.5 w-1.5 rounded-full bg-out" aria-hidden />
      {flagWord(flag)}
    </span>
  );
}
