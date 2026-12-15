"use client";

import { useEffect, useRef, useState } from "react";
import { formatDate, isOutOfRange, plural } from "@/lib/reports/format";
import { readShared, type SharedReport } from "@/lib/reports/shared";
import { publicColumn } from "@/components/public/column";
import { PageHeader } from "@/components/ui/page-header";
import { ResultsTable } from "@/components/reports/results-table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LocalTime } from "@/components/ui/local-time";
import { cn } from "@/lib/utils";

type ShareCopy = {
  fileName: string;
  summary: string | null;
  reportData: string | null;
  uploadedAt: string;
  expiresAt: string;
  createdAt: string;
};

type State =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "password"; error: string; busy: boolean }
  | { kind: "report"; link: ShareCopy };

const ASK_AGAIN = "Ask the person who shared it for a new link.";

/** What to tell the viewer for each refusal from /api/share-links/[shareId]. */
async function refusal(res: Response) {
  if (res.status === 404) return `This link doesn't work. It may have been stopped, or the address may be incomplete. ${ASK_AGAIN}`;
  if (res.status === 410) {
    const message = String((await res.json().catch(() => ({})))?.error ?? "");
    return message.includes("view limit")
      ? `This link has been opened as many times as it allows. ${ASK_AGAIN}`
      : `This link has expired. ${ASK_AGAIN}`;
  }
  return "Couldn't open this report. Check your connection and try again.";
}

/**
 * A report someone shared: read-only, from the copy the link holds. Opening it counts as one view, so the report is only
 * fetched once; a password-protected link asks for the password first.
 */
export function SharedReportView({ shareId }: { shareId: string }) {
  const [state, setState] = useState<State>({ kind: "loading" });
  const [password, setPassword] = useState("");
  const opened = useRef(false);

  useEffect(() => {
    if (opened.current) return;
    opened.current = true;
    (async () => {
      if (!shareId.startsWith("share-")) {
        setState({ kind: "error", message: `This link can't be opened. ${ASK_AGAIN}` });
        return;
      }
      try {
        // The first request only checks the link; it doesn't count as a view.
        const check = await fetch(`/api/share-links/${encodeURIComponent(shareId)}?prefetch=true`);
        if (!check.ok) return setState({ kind: "error", message: await refusal(check) });
        if ((await check.json()).shareLink?.hasPassword) return setState({ kind: "password", error: "", busy: false });
        const res = await fetch(`/api/share-links/${encodeURIComponent(shareId)}`);
        if (!res.ok) return setState({ kind: "error", message: await refusal(res) });
        setState({ kind: "report", link: (await res.json()).shareLink });
      } catch {
        setState({ kind: "error", message: "Couldn't open this report. Check your connection and try again." });
      }
    })();
  }, [shareId]);

  async function unlock(e: React.FormEvent) {
    e.preventDefault();
    if (!password) return setState({ kind: "password", error: "Enter the password.", busy: false });
    setState({ kind: "password", error: "", busy: true });
    try {
      const res = await fetch(`/api/share-links/${encodeURIComponent(shareId)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      if (res.status === 401) return setState({ kind: "password", error: "That password isn't right.", busy: false });
      if (!res.ok) return setState({ kind: "error", message: await refusal(res) });
      setState({ kind: "report", link: (await res.json()).shareLink });
    } catch {
      setState({ kind: "password", error: "Couldn't check the password. Check your connection and try again.", busy: false });
    }
  }

  if (state.kind === "loading") {
    return (
      <div className={cn(publicColumn, "pt-10 sm:pt-14")}>
        <p role="status" className="text-sm text-muted-foreground">
          Opening the report
        </p>
      </div>
    );
  }

  if (state.kind === "error") {
    return (
      <div className={cn(publicColumn, "pb-20 pt-10 sm:pt-14")}>
        <h1 className="font-serif text-[28px] font-normal leading-[1.12] tracking-[-0.015em] sm:text-4xl">
          This report can&apos;t be shown
        </h1>
        <p className="mt-3 max-w-[60ch] text-[15px] leading-relaxed text-muted-foreground">{state.message}</p>
      </div>
    );
  }

  if (state.kind === "password") {
    return (
      <div className={cn(publicColumn, "pb-20 pt-10 sm:pt-14")}>
        <form onSubmit={unlock} className="max-w-[400px]" noValidate>
          <h1 className="font-serif text-[28px] font-normal leading-[1.12] tracking-[-0.015em] sm:text-4xl">Enter the password</h1>
          <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
            The person who shared this report set a password. They can tell you what it is.
          </p>
          <div className="mt-7 grid gap-2">
            <Label htmlFor="share-password">Password</Label>
            <Input
              id="share-password"
              type="password"
              autoComplete="off"
              autoFocus
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-invalid={!!state.error}
              aria-describedby={state.error ? "share-password-error" : undefined}
            />
          </div>
          {state.error && (
            <p id="share-password-error" role="alert" className="mt-2 text-sm text-flag">
              {state.error}
            </p>
          )}
          <Button type="submit" className="mt-5 w-full" disabled={state.busy}>
            {state.busy ? "Checking" : "Open the report"}
          </Button>
        </form>
      </div>
    );
  }

  const { link } = state;
  const report = readShared(link.reportData ?? "");
  return (
    <div className={cn(publicColumn, "pb-16 pt-8 sm:pt-11")}>
      <p className="mb-3 text-[13px] text-muted-foreground">
        A read-only copy shared from Alephra. The link stops working on <LocalTime iso={link.expiresAt} />.
      </p>
      <PageHeader
        title={report?.title || link.fileName}
        description={report ? describe(report) : `Saved ${formatDate(link.uploadedAt.slice(0, 10))}.`}
      />

      {link.summary && (
        <section className="mb-9 max-w-3xl rounded-[10px] border border-border bg-card px-4 py-3.5 sm:px-5 sm:py-[18px]">
          <h2 className="mb-1.5 text-[13px] font-semibold">Summary</h2>
          <p className="max-w-[68ch] font-serif text-[17px] leading-[1.55] sm:text-lg">{link.summary}</p>
          <p className="mt-2.5 text-[13px] leading-normal text-muted-foreground">
            Written by Alephra from this report, not by a clinician.
          </p>
        </section>
      )}

      {report && report.tests.length > 0 && <ResultsTable tests={report.tests} />}

      {report && report.medicines.length > 0 && (
        <Section title="Medicines">
          <ul className="max-w-3xl divide-y divide-border border-y border-border">
            {report.medicines.map((m, i) => (
              <li key={i} className="py-3 text-sm">
                <p className="font-medium">{[m.name, m.dosage].filter(Boolean).join(" ")}</p>
                <p className="mt-0.5 text-muted-foreground">{[m.frequency, m.duration, m.instructions].filter(Boolean).join(", ")}</p>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {report?.notes && (
        <Section title="Findings, as printed">
          <p className="max-w-3xl whitespace-pre-line rounded-[10px] border border-border bg-card px-4 py-3.5 text-sm leading-relaxed sm:px-5">
            {report.notes}
          </p>
        </Section>
      )}

      {!report && link.reportData && (
        <Section title="Text read from the report">
          <p className="max-w-3xl whitespace-pre-line rounded-[10px] border border-border bg-card px-4 py-3.5 text-sm leading-relaxed sm:px-5">
            {plainText(link.reportData)}
          </p>
        </Section>
      )}

      <footer className="mt-12 max-w-3xl border-t border-border pt-4 text-[13px] text-muted-foreground">
        Read from {link.fileName}, saved {formatDate(link.uploadedAt.slice(0, 10))}. Shared on {formatDate(link.createdAt.slice(0, 10))}.
      </footer>
    </div>
  );
}

function describe(r: SharedReport) {
  const when = !r.date ? "" : r.dateIsPrinted ? `dated ${formatDate(r.date)}` : `saved ${formatDate(r.date)}; no date is printed on it`;
  const head = [r.facility, when].filter(Boolean).join(", ");
  const lead = head ? `${head.charAt(0).toUpperCase()}${head.slice(1)}.` : "";
  if (!r.tests.length) return lead;
  const out = r.tests.filter((t) => isOutOfRange(t.flag)).length;
  return `${lead} ${plural(r.tests.length, "result")}, ${out ? `${out} outside the range` : "all in range"}.`.trim();
}

/** Old links hold the report's text, written as Markdown; shown without the markup characters. */
const plainText = (text: string) =>
  text
    .replace(/\*\*|__/g, "")
    .replace(/^#{1,6}\s*/gm, "")
    .trim();

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-10">
      <h2 className="mb-3 text-[15px] font-semibold">{title}</h2>
      {children}
    </section>
  );
}
