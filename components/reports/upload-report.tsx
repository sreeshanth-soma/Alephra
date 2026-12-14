"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { FileUp, Loader2 } from "lucide-react";
import type { ReportExtraction } from "@/lib/ai/report-schema";
import { analyzeReport, compressImage, uploadProblem, UPLOAD_TYPES } from "@/lib/reports/analyze-client";
import { formatBytes, isOutOfRange, plural } from "@/lib/reports/format";
import { prescriptionStorage } from "@/lib/prescription-storage";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { ResultsTable } from "./results-table";

type State =
  | { step: "choose"; problem?: string }
  | { step: "reading" }
  | { step: "saved"; id: string }
  | { step: "rejected"; reason: string }
  | { step: "failed"; message: string };

/** Choose a file, read it with the upload model, show results as they are read, then open the saved report. */
export function UploadReport() {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [rows, setRows] = useState<ReportExtraction["tests"]>([]);
  const [state, setState] = useState<State>({ step: "choose" });
  const [dragging, setDragging] = useState(false);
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

  return (
    <div className="max-w-[760px]">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!busy) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          choose(e.dataTransfer.files[0]);
        }}
        className={cn(
          "flex flex-col items-start gap-4 rounded-[10px] border border-dashed border-line-strong bg-card p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6",
          dragging && "border-primary bg-accent",
        )}
      >
        <div className="min-w-0">
          {file ? (
            <>
              <p className="truncate font-medium">{file.name}</p>
              <p className="mt-1 text-sm text-muted-foreground">
                {file.type === "application/pdf" ? "PDF" : "Photo"}, {formatBytes(file.size)}
              </p>
            </>
          ) : (
            <>
              <p className="font-medium">Choose a report, or drop it here</p>
              <p className="mt-1 text-sm text-muted-foreground">PDF, or a photo in JPEG, PNG or WebP. PDFs up to 4 MB.</p>
            </>
          )}
        </div>
        <input
          ref={input}
          type="file"
          accept={UPLOAD_TYPES.join(",")}
          className="sr-only"
          tabIndex={-1}
          aria-hidden
          onChange={(e) => {
            choose(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        <Button type="button" variant="outline" disabled={busy} onClick={() => input.current?.click()} className="gap-2 max-sm:w-full">
          <FileUp className="h-4 w-4" aria-hidden />
          {file ? "Choose another" : "Choose file"}
        </Button>
      </div>

      {state.step === "choose" && state.problem && (
        <p role="alert" className="mt-3 text-sm text-flag">
          {state.problem}
        </p>
      )}

      <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
        <Button type="button" onClick={read} disabled={!file || busy} className="gap-2 max-sm:w-full">
          {busy && <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden />}
          {state.step === "saved" ? "Opening the report" : busy ? "Reading the report" : "Read report"}
        </Button>
        <p className="text-sm text-muted-foreground">Reading takes up to a minute. Keep this page open until it finishes.</p>
      </div>

      <div aria-live="polite" className="mt-8">
        {(state.step === "rejected" || state.step === "failed") && (
          <div role="alert" className="rounded-[10px] border border-flag/30 bg-flag-tint px-4 py-3 text-sm text-foreground">
            {state.step === "rejected" ? (
              <>
                <b className="font-semibold">This doesn&apos;t look like a medical report.</b> {state.reason} Nothing was saved.
              </>
            ) : (
              <>
                <b className="font-semibold">The report wasn&apos;t saved.</b> {state.message}
              </>
            )}
          </div>
        )}
        {busy && rows.length > 0 && (
          <section className="mt-2">
            <p className="mb-4 text-sm text-muted-foreground">
              {plural(rows.length, "result")} read so far{outCount ? `, ${outCount} outside the range` : ""}.
            </p>
            <ResultsTable tests={rows} />
          </section>
        )}
      </div>
    </div>
  );
}
