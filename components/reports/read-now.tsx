"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { analyzeReport } from "@/lib/reports/analyze-client";
import { plural } from "@/lib/reports/format";
import { prescriptionStorage } from "@/lib/prescription-storage";
import { Button } from "@/components/ui/button";

type State = { step: "idle" } | { step: "reading"; count: number } | { step: "saved" } | { step: "stopped"; message: string };

const Spinner = () => (
  <span className="inline-block h-3.5 w-3.5 flex-none animate-spin rounded-full border-2 border-current border-r-transparent motion-reduce:animate-none" aria-hidden />
);

/** Reads the file saved with a report from before Alephra read reports into results, and fills in the same report. */
export function ReadNow({ reportId }: { reportId: string }) {
  const router = useRouter();
  const [state, setState] = useState<State>({ step: "idle" });
  const busy = state.step === "reading" || state.step === "saved";

  async function read() {
    setState({ step: "reading", count: 0 });
    try {
      let ended = false;
      const refused = await analyzeReport({ reportId }, async (event) => {
        if (event.type === "tests") setState((s) => ({ step: "reading", count: (s.step === "reading" ? s.count : 0) + event.rows.length }));
        else if (event.type === "done") {
          ended = true;
          setState({ step: "saved" });
          // Chat keeps its own list of reports in this browser.
          await prescriptionStorage.addSavedReport(event.report);
          router.refresh();
        } else if (event.type === "rejected") {
          ended = true;
          setState({ step: "stopped", message: `${event.reason} Nothing was changed.` });
        } else if (event.type === "error") {
          ended = true;
          setState({ step: "stopped", message: event.message });
        }
      });
      if (refused) setState({ step: "stopped", message: refused.message });
      else if (!ended) setState({ step: "stopped", message: "The connection closed before the report was saved. Please try again." });
    } catch {
      setState({ step: "stopped", message: "Couldn't reach Alephra. Check your connection and try again." });
    }
  }

  return (
    <div className="flex flex-none flex-col gap-2 sm:items-end">
      <Button type="button" onClick={read} disabled={busy} className="disabled:opacity-100 max-sm:w-full">
        {busy && <Spinner />}
        {state.step === "saved" ? "Opening the results" : state.step === "reading" ? "Reading" : state.step === "stopped" ? "Try again" : "Read it now"}
      </Button>
      <p aria-live="polite" className="text-[13px] text-faint sm:text-right">
        {state.step === "reading" && (state.count ? `${plural(state.count, "result")} so far. Keep this page open.` : "Up to a minute. Keep this page open.")}
        {state.step === "stopped" && <span className="text-out-text">{state.message}</span>}
      </p>
    </div>
  );
}
