import { ArrowUp } from "lucide-react";
import { cn } from "@/lib/utils";

/** The glass ask pill. It opens Ask with the question, which Ask then asks (`/ask?q=`). */
export function AskBox({ placeholder, className }: { placeholder: string; className?: string }) {
  return (
    <form action="/ask" method="get" className={cn("glass flex h-[54px] items-center gap-2.5 rounded-full pl-[22px] pr-1.5 focus-within:ring-2 focus-within:ring-ring", className)}>
      <input
        name="q"
        required
        maxLength={500}
        autoComplete="off"
        placeholder={placeholder}
        aria-label={placeholder}
        className="h-full min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-faint"
      />
      <button
        type="submit"
        aria-label="Ask"
        className="grid h-[42px] w-[42px] flex-none place-items-center rounded-full bg-pill text-pill-on focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
      >
        <ArrowUp className="h-[18px] w-[18px]" aria-hidden />
      </button>
    </form>
  );
}
