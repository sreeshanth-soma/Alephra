import { flagWord, isOutOfRange } from "@/lib/reports/format";
import { OutChip } from "./status";

/** "High", "Low" or "Outside range" for a result outside its range, as a red chip; nothing otherwise. */
export function FlagBadge({ flag, className }: { flag: string; className?: string }) {
  if (!isOutOfRange(flag)) return null;
  return <OutChip className={className}>{flagWord(flag)}</OutChip>;
}
