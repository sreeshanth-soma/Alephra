"use client";

import { useEffect, useRef, useState } from "react";
import { formatDate, isOutOfRange, plainText, plural } from "@/lib/reports/format";
import { readShared, type SharedReport } from "@/lib/reports/shared";
import { publicColumn } from "@/components/public/column";
import { PublicCard } from "@/components/public/public-card";
import { bySection, LabRow } from "@/components/reports/lab-rows";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LocalTime } from "@/components/ui/local-time";
import { Bone } from "@/components/ui/skeleton";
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
      <Sheet>
        <div role="status">
          <span className="sr-only">Opening the report</span>
          <div aria-hidden>
            <Bone className="h-[34px] w-56 sm:h-[52px] sm:w-96" />
            <Bone className="mt-3 h-4 w-48" />
            <Bone className="mt-10 h-5 w-32" />
            {["w-44", "w-36", "w-52", "w-32", "w-40"].map((w) => (
              <div key={w} className="mt-6 flex justify-between gap-4">
                <Bone className={cn("h-4", w)} />
                <Bone className="h-4 w-20" />
              </div>
            ))}
          </div>
        </div>
      </Sheet>
    );
  }

  if (state.kind === "error") {
    return (
      <PublicCard title="This report can't be shown">
        <p className="mt-4 text-[15px] leading-relaxed text-muted-foreground">{state.message}</p>
      </PublicCard>
    );
  }

  if (state.kind === "password") {
    return (
      <PublicCard title="Enter the password">
        <form onSubmit={unlock} noValidate>
          <p className="mt-4 text-[15px] leading-relaxed text-muted-foreground">
            The person who shared this report set a password. They can tell you what it is.
          </p>
          <div className="mt-6 grid gap-2">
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
            <p id="share-password-error" role="alert" className="mt-2 text-sm text-out-text">
              {state.error}
            </p>
          )}
          <Button type="submit" size="lg" className="mt-5 w-full" disabled={state.busy}>
            {state.busy ? "Checking" : "Open the report"}
          </Button>
        </form>
      </PublicCard>
    );
  }

  const { link } = state;
  const report = readShared(link.reportData ?? "");
  return (
    <Sheet>
      <p className="text-[13.5px] text-faint">A read-only copy shared from Alephra</p>
      <h1 className="mt-1 text-[34px] font-normal leading-[1.02] tracking-[-0.045em] [text-wrap:balance] sm:text-[52px]">{report?.title || link.fileName}</h1>
      <p className="mt-2 text-[15px] text-muted-foreground sm:text-base">
        {report ? describe(report) : `Saved ${formatDate(link.uploadedAt.slice(0, 10))}.`}
      </p>

      {link.summary && (
        <Section title="Summary">
          <p className="max-w-[62ch] text-[17px] leading-[1.5] tracking-[-0.01em] sm:text-lg">{link.summary}</p>
          <p className="mt-2 text-[13px] text-faint">Written by Alephra from this report, not by a clinician.</p>
        </Section>
      )}

      {report &&
        bySection(report.tests).map((s, i) => (
          <Section key={i} title={s.name} aside={counts(s.tests)}>
            <ul className="border-t border-border">
              {s.tests.map((t, j) => (
                <LabRow key={j} test={t} first={j === 0} compare={false} />
              ))}
            </ul>
          </Section>
        ))}

      {report && report.medicines.length > 0 && (
        <Section title="Medicines">
          <ul className="border-t border-border">
            {report.medicines.map((m, i) => (
              <li key={i} className={cn("py-[13px]", i && "border-t border-border")}>
                <p className="font-medium">{[m.name, m.dosage].filter(Boolean).join(" ")}</p>
                <p className="text-[13.5px] text-muted-foreground">{[m.frequency, m.duration, m.instructions].filter(Boolean).join(", ")}</p>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {report?.notes && (
        <Section title="Findings, as printed">
          <p className="max-w-[70ch] whitespace-pre-line leading-relaxed">{report.notes}</p>
        </Section>
      )}

      {!report && link.reportData && (
        <Section title="Text read from the report">
          <p className="max-w-[70ch] whitespace-pre-line text-sm leading-relaxed">{plainText(link.reportData)}</p>
        </Section>
      )}

      <footer className="mt-9 break-words border-t border-border pt-4 text-[13px] text-faint">
        Read by Alephra from {link.fileName}, saved {formatDate(link.uploadedAt.slice(0, 10))}. Shared on{" "}
        {formatDate(link.createdAt.slice(0, 10))}. This link stops working on <LocalTime iso={link.expiresAt} />.
      </footer>
    </Sheet>
  );
}

/** The report as one plain sheet, so a doctor can read it fast and print it. */
function Sheet({ children }: { children: React.ReactNode }) {
  return (
    <div className={cn(publicColumn, "flex justify-center pb-12 pt-2")}>
      <article className="tile h-fit w-full max-w-[900px] px-5 pb-6 pt-6 sm:px-[52px] sm:pb-9 sm:pt-11 print:p-0">{children}</article>
    </div>
  );
}

function describe(r: SharedReport) {
  const when = !r.date ? "" : r.dateIsPrinted ? `dated ${formatDate(r.date)}` : `saved ${formatDate(r.date)}; no date is printed on it`;
  const head = [r.facility, when].filter(Boolean).join(", ");
  const lead = head ? `${head.charAt(0).toUpperCase()}${head.slice(1)}.` : "";
  if (!r.tests.length) return lead;
  const out = r.tests.filter((t) => isOutOfRange(t.flag)).length;
  // Results printed without a range are neither: "all in range" only when every one of them is.
  const status = out ? `, ${out} outside the range` : r.tests.every((t) => t.flag === "normal") ? ", all in range" : "";
  return `${lead} ${plural(r.tests.length, "result")}${status}.`.trim();
}

/** "2 of 9 outside range", counting the results printed with a range. */
function counts(tests: SharedReport["tests"]) {
  const out = tests.filter((t) => isOutOfRange(t.flag)).length;
  const ranged = out + tests.filter((t) => t.flag === "normal").length;
  if (!ranged) return null;
  return out ? `${out} of ${ranged} outside range` : ranged === 1 ? "In range" : `All ${ranged} in range`;
}

function Section({ title, aside, children }: { title: string; aside?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="mt-8 sm:mt-9">
      <div className="mb-2.5 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 break-after-avoid">
        <h2 className="text-[21px] font-normal tracking-[-0.025em] sm:text-[22px]">{title}</h2>
        {aside && <p className="text-[13.5px] text-faint">{aside}</p>}
      </div>
      {children}
    </section>
  );
}
