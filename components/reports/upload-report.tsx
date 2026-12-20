"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FileText } from "lucide-react";
import type { ReportExtraction } from "@/lib/ai/report-schema";
import { analyzeReport, compressImage, uploadProblem } from "@/lib/reports/analyze-client";
import { isOutOfRange, plural } from "@/lib/reports/format";
import { takePendingUpload } from "@/lib/reports/pending-upload";
import { prescriptionStorage } from "@/lib/prescription-storage";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { bySection, LabRow } from "./lab-rows";
import { DropBox } from "./drop-box";

type State =
  | { step: "choose"; problem?: string }
  | { step: "reading" }
  | { step: "saved"; id: string }
  | { step: "duplicate"; id: string; savedAt: string }
  | { step: "rejected"; reason: string }
  | { step: "failed"; message: string };

const Spinner = () => (
  <span className="inline-block h-3.5 w-3.5 flex-none animate-spin rounded-full border-2 border-current border-r-transparent motion-reduce:animate-none" aria-hidden />
);

/** Choose a file, read it with the upload model, show results as they are read, then open the saved report. */
export function UploadReport() {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [rows, setRows] = useState<ReportExtraction["tests"]>([]);
  const [state, setState] = useState<State>({ step: "choose" });
  const busy = state.step === "reading" || state.step === "saved";

  async function choose(chosen: File | undefined) {
    if (!chosen || busy) return;
    const problem = uploadProblem(chosen);
    if (problem) {
      setFile(null);
      setState({ step: "choose", problem });
      return;
    }
    setRows([]);
    setState({ step: "choose" });
    setFile(chosen.type.startsWith("image/") ? await compressImage(chosen) : chosen);
  }

  // A file chosen or dropped on the Reports page.
  useEffect(() => {
    const handed = takePendingUpload();
    if (handed) choose(handed);
    // Runs once, on arrival.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function read() {
    if (!file) return;
    setRows([]);
    setState({ step: "reading" });
    try {
      let ended = false;
      const refused = await analyzeReport(file, async (event) => {
        if (event.type === "tests") setRows((prev) => [...prev, ...event.rows]);
        else if (event.type === "done") {
          ended = true;
          setState({ step: "saved", id: event.report.id });
          // Chat keeps its own list of reports in this browser.
          await prescriptionStorage.addSavedReport(event.report);
          router.push(`/reports/${event.report.id}`);
          router.refresh();
        } else if (event.type === "duplicate") {
          ended = true;
          setState({ step: "duplicate", id: event.id, savedAt: event.savedAt });
        } else if (event.type === "rejected") {
          ended = true;
          setState({ step: "rejected", reason: event.reason });
        } else {
          ended = true;
          setState({ step: "failed", message: event.message });
        }
      });
      if (refused) setState({ step: "failed", message: refused.message });
      else if (!ended) setState({ step: "failed", message: "The connection closed before the report was saved. Please try again." });
    } catch {
      setState({ step: "failed", message: "Couldn't reach Alephra. Check your connection and try again." });
    }
  }

  const outCount = rows.filter((r) => isOutOfRange(r.flag)).length;

  if (busy && file) {
    return (
      <div className="max-w-[1040px]">
        <PageHeader
          back={{ href: "/reports", label: "Reports" }}
          title={state.step === "saved" ? "Opening your report" : "Reading your report"}
          subtitle={
            rows.length ? `${plural(rows.length, "result")} so far, ${outCount} outside range` : "This takes up to a minute"
          }
        />
        <div aria-live="polite" className="space-y-3 sm:space-y-5">
          <div className="tile flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:gap-[18px] sm:px-[26px] sm:py-6">
            <span className="grid h-12 w-12 flex-none place-items-center rounded-2xl bg-card bg-[image:var(--tile)] text-muted-foreground shadow-tile max-sm:hidden">
              <FileText className="h-5 w-5" aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <p className="break-words font-medium">{file.name}</p>
              <p className="text-[13.5px] text-faint">
                {file.type === "application/pdf" ? "PDF" : "Photo"}. Reading takes up to a minute. Keep this page open until it finishes.
              </p>
            </div>
            <Button type="button" size="sm" disabled className="disabled:opacity-100 max-sm:hidden">
              <Spinner />
              {state.step === "saved" ? "Opening" : "Reading"}
            </Button>
          </div>

          {rows.length > 0 && (
            <div className="tile px-5 pb-2 pt-3 sm:px-[26px] sm:pt-4">
              {bySection(rows).map((s, i) => (
                <section key={i} aria-label={s.name}>
                  <h2 className="pb-0.5 pt-4 text-[13px] text-faint first:pt-2">{s.name}</h2>
                  <ul>
                    {s.tests.map((t, j) => (
                      <LabRow key={j} test={t} first={j === 0} compare={false} />
                    ))}
                  </ul>
                </section>
              ))}
              <p className="flex items-center gap-2.5 border-t border-border py-3.5 text-[13.5px] text-faint">
                <Spinner />
                {state.step === "saved" ? "Saved. Opening the report" : "Reading the rest"}
              </p>
            </div>
          )}
          <p className="px-1 text-[13.5px] text-faint">When it&apos;s done, the report opens.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[860px]">
      <PageHeader
        back={{ href: "/reports", label: "Reports" }}
        title="Upload a report"
        description="A lab report, prescription, scan report or discharge summary. Each result is read with its unit and the range your lab printed."
      />
      <DropBox chosen={file} onFile={choose} />
      {state.step === "choose" && state.problem && (
        <p role="alert" className="mt-3 px-1 text-sm text-out-text">
          {state.problem}
        </p>
      )}

      {state.step === "duplicate" && (
        <div role="alert" className="mt-4 flex flex-col gap-3 rounded-[20px] bg-surface-2 px-5 py-4 text-sm sm:flex-row sm:items-center sm:justify-between">
          <p>
            <b className="font-medium">
              You saved this report on {new Date(state.savedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}.
            </b>{" "}
            Nothing new was saved.
          </p>
          <Button asChild variant="outline" size="sm" className="flex-none">
            <Link href={`/reports/${state.id}`}>Open it</Link>
          </Button>
        </div>
      )}

      {(state.step === "rejected" || state.step === "failed") && (
        <div role="alert" className="mt-4 rounded-[20px] bg-out-chip px-5 py-4 text-sm">
          {state.step === "rejected" ? (
            <>
              <b className="font-medium text-out-text">This doesn&apos;t look like a medical report.</b> {state.reason} Nothing was saved.
            </>
          ) : (
            <>
              <b className="font-medium text-out-text">The report wasn&apos;t saved.</b> {state.message}
            </>
          )}
        </div>
      )}

      <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
        <Button type="button" onClick={read} disabled={!file} className="max-sm:w-full">
          {state.step === "failed" ? "Try again" : "Read report"}
        </Button>
        <p className="text-sm text-muted-foreground">Reading takes up to a minute. Keep this page open until it finishes.</p>
      </div>
      <p className="mt-6 text-[13.5px] text-faint">Only you can open your reports, unless you share a link. You can delete any report.</p>
    </div>
  );
}
