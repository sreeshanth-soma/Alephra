import { flagWord, isOutOfRange } from "@/lib/reports/format";
import { cn } from "@/lib/utils";

/** "High", "Low" or "Abnormal" for a result outside its range; nothing otherwise. Never colour alone. */
export function FlagBadge({ flag, className }: { flag: string; className?: string }) {
  if (!isOutOfRange(flag)) return null;
  return (
    <span className={cn("inline-block whitespace-nowrap rounded px-[7px] text-xs font-semibold leading-5 bg-flag-tint text-flag", className)}>
      {flagWord(flag)}
    </span>
  );
}
