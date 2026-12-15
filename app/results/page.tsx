import type { Metadata } from "next";

export const metadata: Metadata = { title: "Results | Alephra" };

/** Beside the list on wide screens; on phones the list itself is the page. */
export default function ResultsIndex() {
  return (
    <div className="hidden max-w-[720px] px-11 pt-[88px] lg:block">
      <h2 className="text-[15px] font-semibold">Choose a test</h2>
      <p className="mt-1.5 text-sm text-muted-foreground">
        Each test shows every result from your reports, against the range the lab printed. Panels with a result outside
        the range are listed first.
      </p>
    </div>
  );
}
